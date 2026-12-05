<?php
// server/api/reviewer/get_team_marketplace.php
// Returns all marketplace submissions for the logged-in Team Leader's assigned team members.

require_once __DIR__ . '/../../config/cors.php';
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/team_lead_guard.php';

$rawInput = @file_get_contents('php://input');
$parsedBody = $rawInput ? @json_decode($rawInput) : null;

$database = new Database();
$db = $database->getConnection();
date_default_timezone_set('Asia/Dhaka');

$leader = requireTeamLeadAuth($db, $parsedBody);
$leaderId = (int)$leader['id'];
if ($leader['is_admin_or_dev'] && !empty($_GET['reviewer_user_id'])) {
    $leaderId = (int)$_GET['reviewer_user_id'];
}

try {
    // Ensure marketplace tables exist cleanly before querying
    try {
        $db->exec("
            CREATE TABLE IF NOT EXISTS task_marketplace_submissions (
                id INT AUTO_INCREMENT PRIMARY KEY,
                task_id INT NOT NULL,
                user_id INT NOT NULL,
                added_by INT NOT NULL,
                added_by_role VARCHAR(50) DEFAULT 'admin',
                marketplace VARCHAR(100) NOT NULL,
                custom_market VARCHAR(100) NULL,
                status VARCHAR(50) DEFAULT 'pending',
                approval_url VARCHAR(500) NULL,
                reject_reason TEXT NULL,
                submitted_date DATE NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                INDEX idx_task_id (task_id),
                INDEX idx_user_id (user_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        ");
    } catch (Throwable $e) {}

    // Fetch team members for filter bar
    $teamStmt = $db->prepare(
        "SELECT u.id AS user_id, u.name, u.profile_picture, e.designation
         FROM employees e
         INNER JOIN users u ON e.user_id = u.id
         WHERE e.reporting_manager_id = :leader_id AND u.status = 'active'
         ORDER BY u.name ASC"
    );
    $teamStmt->execute([':leader_id' => $leaderId]);
    $teamMembers = $teamStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    // Query marketplace entries belonging to tasks of this team OR users of this team (no duplicate rows)
    $sql = "
        SELECT
            tms.*,
            t.title AS task_title,
            t.status AS task_status,
            t.deadline AS task_deadline,
            COALESCE(tc_child.name, tc_sub.name, tc_main.name, '') AS category,
            COALESCE(u_task.id, u_sub.id) AS staff_user_id,
            COALESCE(u_task.name, u_sub.name, 'Unknown Staff') AS staff_name,
            COALESCE(u_task.profile_picture, u_sub.profile_picture) AS staff_avatar,
            u_added.name AS added_by_name
        FROM task_marketplace_submissions tms
        LEFT JOIN tasks t ON tms.task_id = t.id
        LEFT JOIN employees e_task ON t.assigned_to = e_task.id
        LEFT JOIN users u_task ON e_task.user_id = u_task.id
        LEFT JOIN employees e_sub ON tms.user_id = e_sub.user_id
        LEFT JOIN users u_sub ON e_sub.user_id = u_sub.id
        LEFT JOIN users u_added ON tms.added_by = u_added.id
        LEFT JOIN task_categories tc_main ON t.category_id = tc_main.id
        LEFT JOIN task_categories tc_sub ON t.subcategory_id = tc_sub.id
        LEFT JOIN task_categories tc_child ON t.child_category_id = tc_child.id
        WHERE e_task.reporting_manager_id = :leader_id_1
           OR (e_task.id IS NULL AND e_sub.reporting_manager_id = :leader_id_2)
        ORDER BY COALESCE(tms.submitted_date, DATE(tms.created_at)) DESC, tms.id DESC
    ";
    $stmt = $db->prepare($sql);
    $stmt->execute([
        ':leader_id_1' => $leaderId,
        ':leader_id_2' => $leaderId
    ]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $summary = [
        'total' => 0,
        'pending' => 0,
        'approved' => 0,
        'rejected' => 0,
        'resubmitted' => 0,
        'uploaded' => 0
    ];
    $marketplacesSet = [];

    foreach ($rows as &$r) {
        $st = strtolower((string)($r['status'] ?? 'pending'));
        $r['status_normalized'] = $st;
        $marketLabel = ($r['marketplace'] === 'Custom' && !empty($r['custom_market']))
            ? $r['custom_market']
            : $r['marketplace'];
        $r['market_display'] = $marketLabel;
        if (!empty($marketLabel)) {
            $marketplacesSet[$marketLabel] = true;
        }
        $summary['total']++;
        if (isset($summary[$st])) {
            $summary[$st]++;
        }
    }
    unset($r);

    $marketplaces = array_keys($marketplacesSet);
    sort($marketplaces);

    echo json_encode([
        'status' => 'success',
        'leader_id' => $leaderId,
        'summary' => $summary,
        'marketplaces' => $marketplaces,
        'team' => $teamMembers,
        'submissions' => $rows
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Failed to load team marketplace data: ' . $e->getMessage()]);
}
?>

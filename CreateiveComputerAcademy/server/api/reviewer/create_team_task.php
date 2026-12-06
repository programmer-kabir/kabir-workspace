<?php
// server/api/reviewer/create_team_task.php
// Creates and assigns a To-Do task strictly to an active member of the logged-in Team Leader's team.

require_once __DIR__ . '/../../config/cors.php';
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/team_lead_guard.php';

$rawInput = @file_get_contents('php://input');
$data = $rawInput ? @json_decode($rawInput) : null;

$database = new Database();
$db = $database->getConnection();
date_default_timezone_set('Asia/Dhaka');

$leader = requireTeamLeadAuth($db, $data);

if (!$data || empty(trim((string)($data->title ?? '')))) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Task title is required.']);
    exit;
}

$targetUserId = isset($data->assigned_to) ? (int)$data->assigned_to : 0;
if ($targetUserId <= 0) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Please select a team member to assign this task.']);
    exit;
}

$member = resolveTeamMemberEmployee($db, $leader['id'], $targetUserId, $leader['is_admin_or_dev']);
if ($member === null) {
    http_response_code(404);
    echo json_encode(['status' => 'error', 'message' => 'Selected staff member does not have an active employee profile.']);
    exit;
}
if ($member === false) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Forbidden: You can only assign tasks to members of your own team.']);
    exit;
}

try {
    if (file_exists(__DIR__ . '/../categories/category_helper.php')) {
        require_once __DIR__ . '/../categories/category_helper.php';
        ensureCategoryTableExists($db);
    }

    $employeeId = (int)$member['employee_id'];
    $staffUserId = (int)$member['user_id'];
    $departmentId = !empty($member['department_id']) ? (int)$member['department_id'] : null;

    $categoryId    = !empty($data->category_id) ? (int)$data->category_id : null;
    $subcategoryId = !empty($data->subcategory_id) ? (int)$data->subcategory_id : null;
    $childCatId    = !empty($data->child_category_id) ? (int)$data->child_category_id : null;
    $customCredit  = (isset($data->custom_credit) && trim((string)$data->custom_credit) !== '' && (int)$data->custom_credit > 0)
        ? (int)$data->custom_credit
        : null;

    if (!$departmentId && $categoryId) {
        try {
            $cStmt = $db->prepare("SELECT department_id FROM task_categories WHERE id = :cid LIMIT 1");
            $cStmt->execute([':cid' => $categoryId]);
            $cDept = $cStmt->fetchColumn();
            if ($cDept) $departmentId = (int)$cDept;
        } catch (Throwable $e) {}
    }

    $title       = trim((string)$data->title);
    $description = isset($data->description) ? $data->description : null;
    $priority    = !empty($data->priority) ? trim((string)$data->priority) : 'Medium';
    $assignDate  = !empty($data->assign_date) ? trim((string)$data->assign_date) : date('Y-m-d');
    $deadline    = (!empty($data->deadline) && $data->deadline !== '') ? trim((string)$data->deadline) : null;
    $deadlineTime = (!empty($data->deadline_time) && $data->deadline_time !== '') ? trim((string)$data->deadline_time) : null;
    $categoryNameLog = !empty($data->category) ? trim((string)$data->category) : 'General';

    // Checklists as normalized JSON array (compatible with both title/is_completed and text/completed)
    $checklistsArr = [];
    if (isset($data->checklists)) {
        $decoded = is_string($data->checklists) ? json_decode($data->checklists, true) : json_decode(json_encode($data->checklists), true);
        if (is_array($decoded)) {
            foreach ($decoded as $idx => $item) {
                $itemId = (is_array($item) && !empty($item['id'])) ? (string)$item['id'] : ('chk_' . ($idx + 1));
                $itemText = is_string($item)
                    ? trim($item)
                    : trim((string)($item['title'] ?? $item['text'] ?? $item['label'] ?? ''));
                if ($itemText === '') {
                    continue;
                }
                $isDone = is_array($item) && (
                    !empty($item['is_completed']) ||
                    !empty($item['completed']) ||
                    !empty($item['done']) ||
                    !empty($item['checked'])
                );
                $checklistsArr[] = [
                    'id' => $itemId,
                    'title' => $itemText,
                    'text' => $itemText,
                    'is_completed' => $isDone,
                    'completed' => $isDone
                ];
            }
        }
    }
    $checklistsVal = json_encode($checklistsArr, JSON_UNESCAPED_UNICODE);

    // ref_links
    $rawLinks = $data->ref_links ?? [];
    if (is_string($rawLinks)) {
        $decodedLinks = json_decode($rawLinks, true);
        $rawLinks = is_array($decodedLinks) ? $decodedLinks : (trim($rawLinks) !== '' ? [trim($rawLinks)] : []);
    }
    $refLinksVal = json_encode(array_values(array_filter(is_array($rawLinks) ? $rawLinks : [], fn($l) => is_string($l) && trim($l) !== '')));

    // ref_image & visual_image
    $rawImages = $data->ref_image ?? [];
    if (is_string($rawImages)) {
        $decodedImgs = json_decode($rawImages, true);
        $rawImages = is_array($decodedImgs) ? $decodedImgs : (trim($rawImages) !== '' ? [trim($rawImages)] : []);
    }
    $refImageVal = json_encode(array_values(array_filter(is_array($rawImages) ? $rawImages : [], fn($i) => is_string($i) && trim($i) !== '')));

    $rawVisual = $data->visual_image ?? [];
    if (is_string($rawVisual)) {
        $decodedVis = json_decode($rawVisual, true);
        $rawVisual = is_array($decodedVis) ? $decodedVis : (trim($rawVisual) !== '' ? [trim($rawVisual)] : []);
    }
    $visualImageVal = json_encode(array_values(array_filter(is_array($rawVisual) ? $rawVisual : [], fn($i) => is_string($i) && trim($i) !== '')));

    $stmt = $db->prepare(
        "INSERT INTO tasks (
            title, description, priority, checklists, ref_links, ref_image, visual_image,
            creation_mode, created_by, assigned_to, category_id, subcategory_id, child_category_id,
            custom_credit, department_id, status, assign_date, deadline, deadline_time,
            created_at, updated_at
        ) VALUES (
            :title, :description, :priority, :checklists, :ref_links, :ref_image, :visual_image,
            'manual', :created_by, :assigned_to, :category_id, :subcategory_id, :child_category_id,
            :custom_credit, :department_id, 'To-Do', :assign_date, :deadline, :deadline_time,
            NOW(), NOW()
        )"
    );
    $stmt->execute([
        ':title'             => $title,
        ':description'       => $description,
        ':priority'          => $priority,
        ':checklists'        => $checklistsVal,
        ':ref_links'         => $refLinksVal,
        ':ref_image'         => $refImageVal,
        ':visual_image'      => $visualImageVal,
        ':created_by'        => (int)$leader['id'],
        ':assigned_to'       => $employeeId,
        ':category_id'       => $categoryId,
        ':subcategory_id'    => $subcategoryId,
        ':child_category_id' => $childCatId,
        ':custom_credit'     => $customCredit,
        ':department_id'     => $departmentId,
        ':assign_date'       => $assignDate,
        ':deadline'          => $deadline,
        ':deadline_time'     => $deadlineTime
    ]);

    $taskId = (int)$db->lastInsertId();

    // Task history + task_logs (best effort)
    try {
        if (file_exists(__DIR__ . '/../tasks/task_history_helper.php')) {
            require_once __DIR__ . '/../tasks/task_history_helper.php';
            $logger = new TaskHistoryLogger($db);
            $logger->logHistory($taskId, "Task Assigned by Team Leader (" . $leader['name'] . ")", $leader['name']);
        }
    } catch (Throwable $e) {}

    try {
        $lStmt = $db->prepare(
            "INSERT INTO task_logs (task_id, status_from, status_to, changed_by)
             VALUES (:tid, 'Unassigned', 'To-Do', :uid)"
        );
        $lStmt->execute([
            ':tid' => $taskId,
            ':uid' => (int)$leader['id']
        ]);
    } catch (Throwable $e) {}

    // Realtime Pusher + Staff Notification
    try {
        if (file_exists(__DIR__ . '/../notifications/notification_helper.php')) {
            require_once __DIR__ . '/../notifications/notification_helper.php';
            $prio = in_array($priority, ['High', 'Urgent', 'Critical'], true) ? 'high' : 'normal';
            NotificationHelper::sendToUser(
                $db,
                $staffUserId,
                (int)$leader['id'],
                "New Task Assigned: " . $title,
                "Team Leader {$leader['name']} assigned you a new task: {$title}",
                "task_assigned",
                "staff",
                "/tasks?taskId=" . $taskId,
                $prio,
                ["task_id" => $taskId]
            );
        }
    } catch (Throwable $e) {}

    // Optional Email Notification (best effort)
    try {
        if (file_exists(__DIR__ . '/../emails/EmailHelper.php') && !empty($member['email'])) {
            require_once __DIR__ . '/../emails/EmailHelper.php';
            $tplStmt = $db->prepare("SELECT subject, body FROM email_templates WHERE event_name = 'task_assigned' LIMIT 1");
            $tplStmt->execute();
            if ($tpl = $tplStmt->fetch(PDO::FETCH_ASSOC)) {
                $subject = str_replace('{{task_title}}', $title, $tpl['subject']);
                $body = str_replace(
                    ['{{staff_name}}', '{{task_title}}', '{{task_category}}'],
                    [$member['name'], $title, $categoryNameLog],
                    $tpl['body']
                );
                $actionUrl = 'https://staff.creativecomputeracademy.com/tasks?taskId=' . $taskId;
                $htmlBody = EmailHelper::getHtmlTemplate($subject, $body, $actionUrl, 'View Task');
                EmailHelper::sendEmail($member['email'], $member['name'], $subject, $htmlBody);
            }
        }
    } catch (Throwable $e) {}

    echo json_encode([
        'status' => 'success',
        'message' => 'Task assigned to ' . $member['name'] . ' successfully.',
        'task_id' => $taskId
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Failed to create team task: ' . $e->getMessage()]);
}
?>

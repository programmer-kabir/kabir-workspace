<?php
// server/api/reviewer/get_team_tasks.php
// Fetches all tasks across every status strictly scoped to the logged-in Team Leader's members,
// plus member live availability (attendance / break / leave) and active task counts.

require_once __DIR__ . '/../../config/cors.php';
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../../config/storage.php';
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

$completedLimit = isset($_GET['completed_limit']) ? max(0, (int)$_GET['completed_limit']) : 60;

$today = date('Y-m-d');
$nowTime = date('H:i:s');

try {
    // 1. Fetch active team members managed by this Team Leader
    $teamStmt = $db->prepare(
        "SELECT
            u.id AS user_id,
            u.name,
            u.email,
            u.profile_picture,
            e.id AS employee_id,
            e.employee_code,
            e.designation,
            e.employment_type,
            e.employment_status,
            e.shift_start,
            e.shift_end,
            d.id AS department_id,
            d.name AS department_name
         FROM employees e
         INNER JOIN users u ON e.user_id = u.id
         LEFT JOIN departments d ON e.department_id = d.id
         WHERE e.reporting_manager_id = :leader_id
           AND u.status = 'active'
         ORDER BY u.name ASC"
    );
    $teamStmt->execute([':leader_id' => $leaderId]);
    $teamMembers = $teamStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $memberUserIds = array_map(fn($m) => (int)$m['user_id'], $teamMembers);

    // Fetch today's attendance, active break, and approved leave per team member (read-only)
    $todayAttendanceMap = [];
    $activeBreakMap = [];
    $todayLeaveMap = [];
    $holidayToday = false;

    try {
        $hStmt = $db->prepare("SELECT title FROM holidays WHERE date = :today LIMIT 1");
        $hStmt->execute([':today' => $today]);
        if ($hStmt->fetchColumn() || (int)date('N') === 5) {
            $holidayToday = true;
        }
    } catch (Throwable $e) {
        if ((int)date('N') === 5) $holidayToday = true;
    }

    if (!empty($memberUserIds)) {
        $inPlaceholders = implode(',', array_fill(0, count($memberUserIds), '?'));

        try {
            $attStmt = $db->prepare(
                "SELECT user_id, check_in, check_out, status
                 FROM attendance
                 WHERE date = ? AND user_id IN ($inPlaceholders)"
            );
            $attStmt->execute(array_merge([$today], $memberUserIds));
            foreach ($attStmt->fetchAll(PDO::FETCH_ASSOC) as $a) {
                $todayAttendanceMap[(int)$a['user_id']] = $a;
            }
        } catch (Throwable $e) {}

        try {
            $brkStmt = $db->prepare(
                "SELECT user_id, break_type, start_time, estimated_minutes
                 FROM user_breaks
                 WHERE date = ? AND LOWER(status) = 'active' AND user_id IN ($inPlaceholders)
                 ORDER BY id DESC"
            );
            $brkStmt->execute(array_merge([$today], $memberUserIds));
            foreach ($brkStmt->fetchAll(PDO::FETCH_ASSOC) as $b) {
                if (!isset($activeBreakMap[(int)$b['user_id']])) {
                    $activeBreakMap[(int)$b['user_id']] = $b;
                }
            }
        } catch (Throwable $e) {}

        try {
            $lvStmt = $db->prepare(
                "SELECT user_id, type, reason
                 FROM leave_requests
                 WHERE status = 'Approved' AND start_date <= ? AND end_date >= ? AND user_id IN ($inPlaceholders)"
            );
            $lvStmt->execute(array_merge([$today, $today], $memberUserIds));
            foreach ($lvStmt->fetchAll(PDO::FETCH_ASSOC) as $lv) {
                $todayLeaveMap[(int)$lv['user_id']] = $lv;
            }
        } catch (Throwable $e) {}
    }

    // 2. Fetch all tasks belonging to this team (across all statuses)
    $taskStmt = $db->prepare(
        "SELECT
            t.id AS task_id,
            t.title,
            t.description,
            t.priority,
            t.status,
            t.assign_date,
            t.deadline,
            t.deadline_time,
            t.checklists,
            t.ref_links,
            t.ref_image,
            t.visual_image,
            t.submission_link,
            t.submitted_at,
            t.reviewed_by,
            t.reviewed_at,
            t.rejected_by,
            t.rejected_at,
            t.rejection_reason,
            t.rejection_image,
            t.total_time_spent,
            t.timer_status,
            t.created_by,
            t.assigned_to AS employee_id,
            t.category_id,
            t.subcategory_id,
            t.child_category_id,
            t.custom_credit,
            t.creation_mode,
            t.is_self_created,
            t.department_id,
            t.created_at,
            t.updated_at,
            COALESCE(tc_child.name, tc_sub.name, tc_main.name, '') AS category,
            tc_main.name AS main_category_name,
            tc_sub.name AS sub_category_name,
            tc_child.name AS child_category_name,
            tc_child.credit AS child_credit,
            tc_sub.credit AS sub_credit,
            tc_main.credit AS main_credit,
            u.id AS user_id,
            u.name AS staff_name,
            u.profile_picture AS staff_avatar,
            e.designation AS staff_designation,
            d.name AS department_name,
            creator.name AS created_by_name,
            (SELECT name FROM users WHERE id = t.reviewed_by LIMIT 1) AS reviewed_by_name,
            (SELECT name FROM users WHERE id = t.rejected_by LIMIT 1) AS rejected_by_name
         FROM tasks t
         INNER JOIN employees e ON t.assigned_to = e.id
         INNER JOIN users u ON e.user_id = u.id
         LEFT JOIN departments d ON e.department_id = d.id
         LEFT JOIN users creator ON t.created_by = creator.id
         LEFT JOIN task_categories tc_main ON t.category_id = tc_main.id
         LEFT JOIN task_categories tc_sub ON t.subcategory_id = tc_sub.id
         LEFT JOIN task_categories tc_child ON t.child_category_id = tc_child.id
         WHERE e.reporting_manager_id = :leader_id
         ORDER BY
            FIELD(t.status, 'In Review', 'In Progress', 'To-Do', 'Rejected', 'Unassigned', 'Completed'),
            t.updated_at DESC,
            t.id DESC"
    );
    $taskStmt->execute([':leader_id' => $leaderId]);
    $rawTasks = $taskStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $taskIds = array_map(fn($r) => (int)$r['task_id'], $rawTasks);

    // Batch fetch submissions, reviews, final deliveries & marketplace summaries safely
    $submissionsByTask = [];
    $reviewsByTask = [];
    $deliveriesByTask = [];
    $marketplaceByTask = [];
    $commentCountByTask = [];
    $blueprintsByTask = [];

    if (!empty($taskIds)) {
        $tPlaceholders = implode(',', array_fill(0, count($taskIds), '?'));

        try {
            $revStmt = $db->prepare(
                "SELECT task_id, rating, feedback_notes, tags
                 FROM task_reviews
                 WHERE task_id IN ($tPlaceholders)"
            );
            $revStmt->execute($taskIds);
            foreach ($revStmt->fetchAll(PDO::FETCH_ASSOC) as $rv) {
                $reviewsByTask[(int)$rv['task_id']] = $rv;
            }
        } catch (Throwable $e) {}

        try {
            $delStmt = $db->prepare(
                "SELECT task_id, final_file_url, final_image_url, storage_provider, fix_notes
                 FROM task_final_deliveries
                 WHERE task_id IN ($tPlaceholders)"
            );
            $delStmt->execute($taskIds);
            foreach ($delStmt->fetchAll(PDO::FETCH_ASSOC) as $dl) {
                $deliveriesByTask[(int)$dl['task_id']] = function_exists('formatFinalDelivery')
                    ? formatFinalDelivery($dl)
                    : $dl;
            }
        } catch (Throwable $e) {}

        try {
            $subStmt = $db->prepare(
                "SELECT id, task_id, file_type, file_name, file_url, file_key, storage_provider,
                        file_size, file_ext, mime_type,
                        (file_type = 'preview') AS is_image,
                        (file_type = 'video') AS is_video,
                        created_at
                 FROM task_submissions
                 WHERE task_id IN ($tPlaceholders)
                 ORDER BY id ASC"
            );
            $subStmt->execute($taskIds);
            foreach ($subStmt->fetchAll(PDO::FETCH_ASSOC) as $s) {
                $submissionsByTask[(int)$s['task_id']][] = function_exists('formatSubmissionItem')
                    ? formatSubmissionItem($s)
                    : $s;
            }
        } catch (Throwable $e) {}

        try {
            $mkStmt = $db->prepare(
                "SELECT task_id, status, COUNT(*) AS cnt
                 FROM task_marketplace_submissions
                 WHERE task_id IN ($tPlaceholders)
                 GROUP BY task_id, status"
            );
            $mkStmt->execute($taskIds);
            foreach ($mkStmt->fetchAll(PDO::FETCH_ASSOC) as $mk) {
                $tid = (int)$mk['task_id'];
                if (!isset($marketplaceByTask[$tid])) {
                    $marketplaceByTask[$tid] = ['total' => 0, 'approved' => 0, 'pending' => 0, 'rejected' => 0];
                }
                $cnt = (int)$mk['cnt'];
                $st = strtolower((string)$mk['status']);
                $marketplaceByTask[$tid]['total'] += $cnt;
                if (isset($marketplaceByTask[$tid][$st])) {
                    $marketplaceByTask[$tid][$st] += $cnt;
                }
            }
        } catch (Throwable $e) {}

        try {
            $cmtStmt = $db->prepare(
                "SELECT task_id, COUNT(*) AS cnt
                 FROM task_comments
                 WHERE task_id IN ($tPlaceholders)
                 GROUP BY task_id"
            );
            $cmtStmt->execute($taskIds);
            foreach ($cmtStmt->fetchAll(PDO::FETCH_ASSOC) as $cm) {
                $commentCountByTask[(int)$cm['task_id']] = (int)$cm['cnt'];
            }
        } catch (Throwable $e) {}

        try {
            $bvStmt = $db->prepare(
                "SELECT id, task_id, variant_name, ai_model_used, is_active, blueprint_json, created_at
                 FROM task_blueprint_variants
                 WHERE task_id IN ($tPlaceholders)
                 ORDER BY is_active DESC, id ASC"
            );
            $bvStmt->execute($taskIds);
            foreach ($bvStmt->fetchAll(PDO::FETCH_ASSOC) as $bv) {
                $tidBv = (int)$bv['task_id'];
                $bv['blueprint_data'] = !empty($bv['blueprint_json']) ? json_decode($bv['blueprint_json'], true) : null;
                $bv['is_active'] = (int)$bv['is_active'] === 1;
                $blueprintsByTask[$tidBv][] = $bv;
            }
        } catch (Throwable $e) {}
    }

    $parseMediaList = function ($val) {
        if (is_array($val)) {
            return array_values(array_filter($val, fn($x) => is_string($x) && trim($x) !== ''));
        }
        if (!is_string($val) || trim($val) === '') {
            return [];
        }
        $decoded = json_decode($val, true);
        if (is_array($decoded)) {
            return array_values(array_filter($decoded, fn($x) => is_string($x) && trim($x) !== ''));
        }
        return [trim($val)];
    };

    $counts = [
        'all' => 0,
        'todo' => 0,
        'in_progress' => 0,
        'in_review' => 0,
        'completed' => 0,
        'rejected' => 0,
        'unassigned' => 0,
    ];
    $activeLoadByUser = [];
    $completedIncluded = 0;
    $hasMoreCompleted = false;

    $tasks = [];
    foreach ($rawTasks as $row) {
        $tid = (int)$row['task_id'];
        $uid = (int)$row['user_id'];

        $counts['all']++;
        switch ($row['status']) {
            case 'To-Do':
                $counts['todo']++;
                $activeLoadByUser[$uid] = ($activeLoadByUser[$uid] ?? 0) + 1;
                break;
            case 'In Progress':
                $counts['in_progress']++;
                $activeLoadByUser[$uid] = ($activeLoadByUser[$uid] ?? 0) + 1;
                break;
            case 'Rejected':
                $counts['rejected']++;
                $activeLoadByUser[$uid] = ($activeLoadByUser[$uid] ?? 0) + 1;
                break;
            case 'In Review':
                $counts['in_review']++;
                break;
            case 'Completed':
                $counts['completed']++;
                break;
            case 'Unassigned':
                $counts['unassigned']++;
                break;
        }

        if ($row['status'] === 'Completed' && $completedLimit > 0 && $completedIncluded >= $completedLimit) {
            $hasMoreCompleted = true;
            continue;
        }
        if ($row['status'] === 'Completed') {
            $completedIncluded++;
        }

        if (isset($row['custom_credit']) && $row['custom_credit'] !== null && (int)$row['custom_credit'] > 0) {
            $row['credit'] = (int)$row['custom_credit'];
            $row['is_custom_credit'] = true;
        } elseif (!empty($row['child_credit']) && (int)$row['child_credit'] > 0) {
            $row['credit'] = (int)$row['child_credit'];
            $row['is_custom_credit'] = false;
        } elseif (!empty($row['sub_credit']) && (int)$row['sub_credit'] > 0) {
            $row['credit'] = (int)$row['sub_credit'];
            $row['is_custom_credit'] = false;
        } elseif (!empty($row['main_credit']) && (int)$row['main_credit'] > 0) {
            $row['credit'] = (int)$row['main_credit'];
            $row['is_custom_credit'] = false;
        } else {
            $row['credit'] = 5;
            $row['is_custom_credit'] = false;
        }

        $row['category_credit'] = $row['credit'];

        $row['checklists'] = (!empty($row['checklists']) && is_string($row['checklists']))
            ? (json_decode($row['checklists'], true) ?: [])
            : [];
        $row['ref_links'] = $parseMediaList($row['ref_links'] ?? null);
        $row['ref_image'] = $parseMediaList($row['ref_image'] ?? null);
        $row['visual_image'] = $parseMediaList($row['visual_image'] ?? null);
        $row['blueprint_variants'] = $blueprintsByTask[$tid] ?? [];
        $rv = $reviewsByTask[$tid] ?? null;
        $dl = $deliveriesByTask[$tid] ?? null;
        $row['review_rating'] = $rv['rating'] ?? null;
        $row['review_feedback'] = $rv['feedback_notes'] ?? null;
        $row['review_tags'] = ($rv && !empty($rv['tags']) && is_string($rv['tags']))
            ? (json_decode($rv['tags'], true) ?: [])
            : [];
        $row['final_file_url'] = $dl['final_file_url'] ?? null;
        $row['final_image_url'] = $dl['final_image_url'] ?? null;
        $row['delivery_fix_notes'] = $dl['fix_notes'] ?? null;

        $row['submissions'] = $submissionsByTask[$tid] ?? [];
        $row['marketplace_summary'] = $marketplaceByTask[$tid] ?? ['total' => 0, 'approved' => 0, 'pending' => 0, 'rejected' => 0];
        $row['comments_count'] = $commentCountByTask[$tid] ?? 0;
        $row['can_edit'] = !in_array($row['status'], ['Completed', 'In Review'], true);

        $tasks[] = $row;
    }

    // Annotate team members with live availability + active task load
    foreach ($teamMembers as &$m) {
        $uid = (int)$m['user_id'];
        $att = $todayAttendanceMap[$uid] ?? null;
        $brk = $activeBreakMap[$uid] ?? null;
        $lv  = $todayLeaveMap[$uid] ?? null;

        $liveStatus = 'Not Checked In';
        if ($brk) {
            $liveStatus = 'On Break (' . $brk['break_type'] . ')';
        } elseif ($att && $att['status'] === 'Student Leave' && !empty($att['check_in'])) {
            $liveStatus = !empty($att['check_out']) ? 'Student Leave (Checked Out OT)' : 'Student Leave (Working OT)';
        } elseif ($att && !empty($att['check_in']) && empty($att['check_out'])) {
            $liveStatus = ($att['status'] === 'Late') ? 'Late (Working)' : 'Present (Working)';
        } elseif ($att && !empty($att['check_in']) && !empty($att['check_out'])) {
            $liveStatus = 'Shift Completed';
        } elseif ($lv || ($att && in_array($att['status'], ['Leave', 'Student Leave'], true))) {
            $liveStatus = 'On Leave';
        } elseif ($holidayToday) {
            $liveStatus = 'Holiday / Off';
        } elseif (!empty($m['shift_start']) && $nowTime >= $m['shift_start']) {
            $liveStatus = 'Absent / Missing';
        }

        $m['live_status'] = $liveStatus;
        $m['active_break'] = $brk;
        $m['today_leave'] = $lv;
        $m['active_tasks_count'] = $activeLoadByUser[$uid] ?? 0;
    }
    unset($m);

    echo json_encode([
        'status' => 'success',
        'leader_id' => $leaderId,
        'team' => $teamMembers,
        'tasks' => $tasks,
        'counts' => $counts,
        'has_more_completed' => $hasMoreCompleted,
        'completed_limit' => $completedLimit
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Failed to load team tasks: ' . $e->getMessage()]);
}
?>

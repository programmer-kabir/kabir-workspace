<?php
// server/api/reviewer/edit_team_task.php
// Edits or reassigns a task belonging strictly to the logged-in Team Leader's members.
// Preserves existing checklist completion states and blocks mutations on Completed / In Review tasks.

require_once __DIR__ . '/../../config/cors.php';
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/team_lead_guard.php';

$rawInput = @file_get_contents('php://input');
$data = $rawInput ? @json_decode($rawInput) : null;

$database = new Database();
$db = $database->getConnection();
date_default_timezone_set('Asia/Dhaka');

$leader = requireTeamLeadAuth($db, $data);

$taskId = isset($data->task_id) ? (int)$data->task_id : 0;
if ($taskId <= 0 || !$data || empty(trim((string)($data->title ?? '')))) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'Task ID and Title are required.']);
    exit;
}

$existingTask = verifyTeamTaskAccess($db, $leader['id'], $taskId, $leader['is_admin_or_dev']);
if ($existingTask === null) {
    http_response_code(404);
    echo json_encode(['status' => 'error', 'message' => 'Task not found.']);
    exit;
}
if ($existingTask === false) {
    http_response_code(403);
    echo json_encode(['status' => 'error', 'message' => 'Forbidden: You can only edit tasks assigned to your team members.']);
    exit;
}

if (in_array($existingTask['status'], ['Completed', 'In Review'], true)) {
    http_response_code(409);
    echo json_encode([
        'status' => 'error',
        'message' => "Tasks in '{$existingTask['status']}' status cannot be edited directly. Use the Review / QA flow instead."
    ]);
    exit;
}

$targetUserId = isset($data->assigned_to) ? (int)$data->assigned_to : (int)($existingTask['assignee_user_id'] ?? 0);
if ($targetUserId <= 0) {
    http_response_code(400);
    echo json_encode(['status' => 'error', 'message' => 'A valid team member must remain assigned to the task.']);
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

    $oldEmployeeId = (int)($existingTask['assigned_to'] ?? 0);
    $newEmployeeId = (int)$member['employee_id'];
    $staffUserId   = (int)$member['user_id'];
    $departmentId  = !empty($member['department_id']) ? (int)$member['department_id'] : (!empty($existingTask['department_id']) ? (int)$existingTask['department_id'] : null);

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

    $title        = trim((string)$data->title);
    $description  = isset($data->description) ? $data->description : $existingTask['description'];
    $priority     = !empty($data->priority) ? trim((string)$data->priority) : ($existingTask['priority'] ?? 'Medium');
    $deadline     = array_key_exists('deadline', (array)$data)
        ? ((!empty($data->deadline) && $data->deadline !== '') ? trim((string)$data->deadline) : null)
        : $existingTask['deadline'];
    $deadlineTime = array_key_exists('deadline_time', (array)$data)
        ? ((!empty($data->deadline_time) && $data->deadline_time !== '') ? trim((string)$data->deadline_time) : null)
        : $existingTask['deadline_time'];
    $categoryNameLog = !empty($data->category) ? trim((string)$data->category) : 'General';

    // Preserve completed state of existing checklist items when editing
    $oldChecklists = (!empty($existingTask['checklists']) && is_string($existingTask['checklists']))
        ? (json_decode($existingTask['checklists'], true) ?: [])
        : [];
    $oldCheckedById = [];
    $oldCheckedByText = [];
    foreach ($oldChecklists as $oc) {
        $isDone = is_array($oc) && (
            !empty($oc['is_completed']) ||
            !empty($oc['completed']) ||
            !empty($oc['done']) ||
            !empty($oc['checked'])
        );
        if ($isDone) {
            if (!empty($oc['id'])) $oldCheckedById[(string)$oc['id']] = true;
            $normText = strtolower(trim((string)($oc['title'] ?? $oc['text'] ?? $oc['label'] ?? '')));
            if ($normText !== '') $oldCheckedByText[$normText] = true;
        }
    }

    $checklistsArr = [];
    if (isset($data->checklists)) {
        $decoded = is_string($data->checklists) ? json_decode($data->checklists, true) : json_decode(json_encode($data->checklists), true);
        if (is_array($decoded)) {
            foreach ($decoded as $idx => $item) {
                $itemId = is_array($item) && !empty($item['id']) ? (string)$item['id'] : ('chk_' . ($idx + 1));
                $itemText = is_string($item) ? trim($item) : trim((string)($item['title'] ?? $item['text'] ?? $item['label'] ?? ''));
                if ($itemText === '') continue;

                $norm = strtolower($itemText);
                $wasDone = isset($oldCheckedById[$itemId]) || isset($oldCheckedByText[$norm]);
                $explicitDone = is_array($item) && (
                    !empty($item['is_completed']) ||
                    !empty($item['completed']) ||
                    !empty($item['done']) ||
                    !empty($item['checked'])
                );
                $finalDone = $explicitDone || $wasDone;
                $checklistsArr[] = [
                    'id' => $itemId,
                    'title' => $itemText,
                    'text' => $itemText,
                    'is_completed' => $finalDone,
                    'completed' => $finalDone
                ];
            }
        }
        $checklistsVal = json_encode($checklistsArr, JSON_UNESCAPED_UNICODE);
    } else {
        $checklistsVal = $existingTask['checklists'];
    }

    // ref_links
    $rawLinks = $data->ref_links ?? null;
    if ($rawLinks === null) {
        $refLinksVal = $existingTask['ref_links'];
    } else {
        if (is_string($rawLinks)) {
            $decodedLinks = json_decode($rawLinks, true);
            $rawLinks = is_array($decodedLinks) ? $decodedLinks : (trim($rawLinks) !== '' ? [trim($rawLinks)] : []);
        }
        $refLinksVal = json_encode(array_values(array_filter(is_array($rawLinks) ? $rawLinks : [], fn($l) => is_string($l) && trim($l) !== '')));
    }

    // ref_image
    $rawImages = $data->ref_image ?? null;
    if ($rawImages === null) {
        $refImageVal = $existingTask['ref_image'];
    } else {
        if (is_string($rawImages)) {
            $decodedImgs = json_decode($rawImages, true);
            $rawImages = is_array($decodedImgs) ? $decodedImgs : (trim($rawImages) !== '' ? [trim($rawImages)] : []);
        }
        $refImageVal = json_encode(array_values(array_filter(is_array($rawImages) ? $rawImages : [], fn($i) => is_string($i) && trim($i) !== '')));
    }

    $nextStatus = ($existingTask['status'] === 'Unassigned') ? 'To-Do' : $existingTask['status'];

    $stmt = $db->prepare(
        "UPDATE tasks SET
            title = :title,
            description = :description,
            priority = :priority,
            checklists = :checklists,
            ref_links = :ref_links,
            ref_image = :ref_image,
            category_id = :category_id,
            subcategory_id = :subcategory_id,
            child_category_id = :child_category_id,
            custom_credit = :custom_credit,
            department_id = :department_id,
            assigned_to = :assigned_to,
            status = :status,
            deadline = :deadline,
            deadline_time = :deadline_time,
            updated_at = NOW()
         WHERE id = :task_id"
    );
    $stmt->execute([
        ':title'             => $title,
        ':description'       => $description,
        ':priority'          => $priority,
        ':checklists'        => $checklistsVal,
        ':ref_links'         => $refLinksVal,
        ':ref_image'         => $refImageVal,
        ':category_id'       => $categoryId,
        ':subcategory_id'    => $subcategoryId,
        ':child_category_id' => $childCatId,
        ':custom_credit'     => $customCredit,
        ':department_id'     => $departmentId,
        ':assigned_to'       => $newEmployeeId,
        ':status'            => $nextStatus,
        ':deadline'          => $deadline,
        ':deadline_time'     => $deadlineTime,
        ':task_id'           => $taskId
    ]);

    $reassigned = ($oldEmployeeId !== $newEmployeeId);
    $historyText = $reassigned
        ? "Task Edited & Reassigned to {$member['name']} by Team Leader ({$leader['name']})"
        : "Task Updated by Team Leader ({$leader['name']})";

    try {
        if (file_exists(__DIR__ . '/../tasks/task_history_helper.php')) {
            require_once __DIR__ . '/../tasks/task_history_helper.php';
            $logger = new TaskHistoryLogger($db);
            $logger->logHistory($taskId, $historyText, $leader['name']);
        }
    } catch (Throwable $e) {}

    if ($reassigned || $existingTask['status'] !== $nextStatus) {
        try {
            $lStmt = $db->prepare(
                "INSERT INTO task_logs (task_id, status_from, status_to, changed_by)
                 VALUES (:tid, :s_from, :s_to, :uid)"
            );
            $lStmt->execute([
                ':tid' => $taskId,
                ':s_from' => $existingTask['status'],
                ':s_to' => $nextStatus,
                ':uid' => (int)$leader['id']
            ]);
        } catch (Throwable $e) {}
    }

    // Notify assignee via Pusher + DB notification
    try {
        if (file_exists(__DIR__ . '/../notifications/notification_helper.php')) {
            require_once __DIR__ . '/../notifications/notification_helper.php';
            $notifTitle = $reassigned ? "New Task Assigned: {$title}" : "Task Updated: {$title}";
            $notifMsg = $reassigned
                ? "Team Leader {$leader['name']} assigned you the task '{$title}'."
                : "Team Leader {$leader['name']} updated instructions for '{$title}'.";
            NotificationHelper::sendToUser(
                $db,
                $staffUserId,
                (int)$leader['id'],
                $notifTitle,
                $notifMsg,
                $reassigned ? "task_assigned" : "task_updated",
                "staff",
                "/tasks?taskId=" . $taskId,
                in_array($priority, ['High', 'Urgent', 'Critical'], true) ? 'high' : 'normal',
                ["task_id" => $taskId]
            );
        }
    } catch (Throwable $e) {}

    // Email on reassignment to a different team member
    if ($reassigned && !empty($member['email'])) {
        try {
            if (file_exists(__DIR__ . '/../emails/EmailHelper.php')) {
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
    }

    echo json_encode([
        'status' => 'success',
        'message' => $reassigned ? 'Task updated and reassigned to ' . $member['name'] . '.' : 'Task updated successfully.',
        'task_id' => $taskId
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Failed to update task: ' . $e->getMessage()]);
}
?>

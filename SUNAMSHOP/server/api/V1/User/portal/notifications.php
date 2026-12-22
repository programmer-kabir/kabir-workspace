<?php

declare(strict_types=1);

$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$authUser   = AuthMiddleware::requireAuth('user');
$businessId = (int) ($authUser['business_id'] ?? 1);
$userId     = (int) ($authUser['user_id'] ?? $authUser['id'] ?? 0);
$pdo        = Database::connection();

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        "SELECT id, type, title_bn, title_en, message_bn, message_en, link, is_read, created_at
         FROM notifications
         WHERE business_id = :biz AND target_role = 'user' AND (target_user_id = :uid OR target_user_id IS NULL)
         ORDER BY created_at DESC
         LIMIT 30"
    );
    $stmt->execute([':biz' => $businessId, ':uid' => $userId]);
    $items = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $unreadCount = 0;
    foreach ($items as &$it) {
        $it['id']      = (int) $it['id'];
        $it['is_read'] = (int) $it['is_read'];
        if ($it['is_read'] === 0) {
            $unreadCount++;
        }
    }

    Response::success([
        'notifications' => $items,
        'unread_count'  => $unreadCount,
    ]);
}

if ($method === 'POST') {
    $input  = json_decode((string) file_get_contents('php://input'), true) ?: [];
    $action = (string) ($input['action'] ?? '');
    $id     = (int) ($input['id'] ?? 0);

    if ($action === 'mark_all_read') {
        $stmt = $pdo->prepare(
            "UPDATE notifications SET is_read = 1 WHERE business_id = :biz AND target_role = 'user' AND target_user_id = :uid AND is_read = 0"
        );
        $stmt->execute([':biz' => $businessId, ':uid' => $userId]);
        Response::success(['message' => 'All notifications marked as read.']);
    }

    if ($action === 'mark_read' && $id > 0) {
        $stmt = $pdo->prepare(
            "UPDATE notifications SET is_read = 1 WHERE id = :id AND business_id = :biz AND target_role = 'user' AND target_user_id = :uid"
        );
        $stmt->execute([':id' => $id, ':biz' => $businessId, ':uid' => $userId]);
        Response::success(['message' => 'Notification marked as read.']);
    }

    Response::error('Invalid action.', 422);
}

Response::error('Method not allowed.', 405);

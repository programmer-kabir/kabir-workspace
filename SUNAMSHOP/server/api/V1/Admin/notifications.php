<?php

declare(strict_types=1);

$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$authUser   = AuthMiddleware::requireAuth('admin');
$businessId = (int) ($authUser['business_id'] ?? 1);
$pdo        = Database::connection();

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        "SELECT id, type, title_bn, title_en, message_bn, message_en, link, is_read, created_at
         FROM notifications
         WHERE business_id = :biz AND target_role = 'admin'
         ORDER BY created_at DESC
         LIMIT 30"
    );
    $stmt->execute([':biz' => $businessId]);
    $items = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $unreadCount = 0;
    foreach ($items as &$it) {
        $it['id']      = (int) $it['id'];
        $it['is_read'] = (int) $it['is_read'];
        if ($it['is_read'] === 0) {
            $unreadCount++;
        }
    }

    // Live Low-Stock Alerts (products at or below alert_quantity)
    $lowStmt = $pdo->prepare(
        "SELECT p.id, p.name, p.sku, p.alert_quantity, COALESCE(SUM(vld.qty_available), 0) AS qty
         FROM products p
         LEFT JOIN variations v ON v.product_id = p.id
         LEFT JOIN variation_location_details vld ON vld.variation_id = v.id
         WHERE p.business_id = :biz AND p.enable_stock = 1 AND p.is_inactive = 0 AND p.alert_quantity > 0
         GROUP BY p.id, p.name, p.sku, p.alert_quantity
         HAVING qty <= p.alert_quantity
         ORDER BY qty ASC
         LIMIT 5"
    );
    $lowStmt->execute([':biz' => $businessId]);
    $lowProducts = $lowStmt->fetchAll(PDO::FETCH_ASSOC);

    if (count($lowProducts) > 0) {
        $lowNames = implode(', ', array_map(static fn (array $r): string => (string) $r['name'], array_slice($lowProducts, 0, 3)));
        $extra    = count($lowProducts) > 3 ? ' +' . (count($lowProducts) - 3) : '';
        array_unshift($items, [
            'id'         => 0,
            'type'       => 'stock',
            'title_bn'   => 'লো-স্টক অ্যালার্ট (' . count($lowProducts) . 'টি পণ্য)',
            'title_en'   => 'Low Stock Alert (' . count($lowProducts) . ' products)',
            'message_bn' => "{$lowNames}{$extra} — স্টক কমে গেছে।",
            'message_en' => "{$lowNames}{$extra} — running low on stock.",
            'link'       => '/products',
            'is_read'    => 0,
            'created_at' => date('Y-m-d H:i:s'),
        ]);
        $unreadCount++;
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
            "UPDATE notifications SET is_read = 1 WHERE business_id = :biz AND target_role = 'admin' AND is_read = 0"
        );
        $stmt->execute([':biz' => $businessId]);
        Response::success(['message' => 'All notifications marked as read.']);
    }

    if ($action === 'mark_read' && $id > 0) {
        $stmt = $pdo->prepare(
            "UPDATE notifications SET is_read = 1 WHERE id = :id AND business_id = :biz AND target_role = 'admin'"
        );
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        Response::success(['message' => 'Notification marked as read.']);
    }

    Response::error('Invalid action.', 422);
}

Response::error('Method not allowed.', 405);

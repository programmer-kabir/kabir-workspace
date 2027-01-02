<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['report.view', 'product.view', 'home.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$locationId = (int) ($_GET['location_id'] ?? 0);

$sql = 'SELECT p.id AS product_id, p.name AS product_name, p.sku, p.alert_quantity,
               v.name AS variation_name, v.sub_sku,
               v.default_purchase_price AS purchase_price,
               v.default_sell_price AS sell_price,
               bl.id AS location_id, bl.name AS location_name,
               u.short_name AS unit_short_name,
               COALESCE(vld.qty_available, 0) AS qty_available
        FROM variation_location_details vld
        INNER JOIN variations v ON v.id = vld.variation_id
        INNER JOIN products p ON p.id = v.product_id
        INNER JOIN business_locations bl ON bl.id = vld.location_id
        LEFT JOIN units u ON u.id = p.unit_id
        WHERE p.business_id = :biz AND p.enable_stock = 1 AND p.is_inactive = 0
          AND vld.qty_available <= p.alert_quantity';
$params = [':biz' => $businessId];
if ($locationId > 0) {
    $sql .= ' AND vld.location_id = :lid';
    $params[':lid'] = $locationId;
}
$sql .= ' ORDER BY vld.qty_available ASC LIMIT 300';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['items' => $stmt->fetchAll()]);

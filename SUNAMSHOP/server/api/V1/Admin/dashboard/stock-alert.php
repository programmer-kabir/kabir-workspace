<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['home.view', 'report.view', 'product.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$locationId = (int) ($_GET['location_id'] ?? 0);

$sql = "SELECT * FROM (
            SELECT p.id AS product_id, p.name AS product_name, p.sku, p.type AS product_type, p.alert_quantity,
                   v.name AS variation_name, v.sub_sku,
                   bl.id AS location_id, bl.name AS location_name,
                   u.short_name AS unit_short_name,
                   CASE
                     WHEN p.type = 'combo' AND EXISTS (
                       SELECT 1 FROM combo_product_items ci0 WHERE ci0.business_id = p.business_id AND ci0.product_id = p.id
                     ) THEN COALESCE((
                       SELECT MIN(FLOOR(COALESCE(vld_c.qty_available, 0) / GREATEST(0.0001, ci.quantity)))
                       FROM combo_product_items ci
                       INNER JOIN products pc ON pc.id = ci.component_product_id AND pc.business_id = p.business_id
                       LEFT JOIN variation_location_details vld_c ON vld_c.variation_id = ci.component_variation_id AND vld_c.location_id = vld.location_id
                       WHERE ci.business_id = p.business_id AND ci.product_id = p.id AND pc.enable_stock = 1
                     ), 999999)
                     ELSE COALESCE(vld.qty_available, 0)
                   END AS qty_available
            FROM variation_location_details vld
            INNER JOIN variations v ON v.id = vld.variation_id
            INNER JOIN products p ON p.id = v.product_id
            INNER JOIN business_locations bl ON bl.id = vld.location_id
            LEFT JOIN units u ON u.id = p.unit_id
            WHERE p.business_id = :biz AND p.enable_stock = 1 AND p.is_inactive = 0";
$params = [':biz' => $businessId];
if ($locationId > 0) {
    $sql .= ' AND vld.location_id = :lid';
    $params[':lid'] = $locationId;
}
$sql .= ' ) s WHERE s.qty_available <= s.alert_quantity ORDER BY s.qty_available ASC LIMIT 50';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['items' => $stmt->fetchAll()]);

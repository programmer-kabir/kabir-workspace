<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'report.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$locationId = (int) ($_GET['location_id'] ?? 0);
$categoryId = (int) ($_GET['category_id'] ?? 0);
$brandId    = (int) ($_GET['brand_id'] ?? 0);
$unitId     = (int) ($_GET['unit_id'] ?? 0);

$sql = 'SELECT p.id AS product_id, p.name AS product_name, p.sku, p.custom_fields_json,
               v.id AS variation_id, v.name AS variation_name, v.sub_sku,
               v.default_purchase_price, v.default_sell_price,
               cat.name AS category_name, br.name AS brand_name, u.short_name AS unit_short_name,
               bl.id AS location_id, bl.name AS location_name,
               COALESCE(vld.qty_available, 0) AS qty_available,
               COALESCE((
                   SELECT SUM(tsl.quantity - tsl.quantity_returned)
                   FROM transaction_sell_lines tsl
                   INNER JOIN transactions t ON t.id = tsl.transaction_id
                   WHERE t.business_id = :b1 AND t.type = "sell" AND t.status = "final"
                     AND t.location_id = bl.id AND tsl.variation_id = v.id
               ), 0) AS total_sold,
               COALESCE((
                   SELECT SUM(pl.quantity)
                   FROM purchase_lines pl
                   INNER JOIN transactions t2 ON t2.id = pl.transaction_id
                   WHERE t2.business_id = :b2 AND t2.type = "stock_transfer" AND t2.transfer_parent_id IS NULL
                     AND t2.status = "completed" AND t2.location_id = bl.id AND pl.variation_id = v.id
               ), 0) AS total_transferred,
               COALESCE((
                   SELECT SUM(sal.quantity)
                   FROM stock_adjustment_lines sal
                   INNER JOIN transactions t3 ON t3.id = sal.transaction_id
                   WHERE t3.business_id = :b3 AND t3.type = "stock_adjustment"
                     AND t3.location_id = bl.id AND sal.variation_id = v.id
               ), 0) AS total_adjusted
        FROM variation_location_details vld
        INNER JOIN variations v ON v.id = vld.variation_id
        INNER JOIN products p ON p.id = v.product_id
        INNER JOIN business_locations bl ON bl.id = vld.location_id
        LEFT JOIN categories cat ON cat.id = p.category_id
        LEFT JOIN brands br ON br.id = p.brand_id
        LEFT JOIN units u ON u.id = p.unit_id
        WHERE p.business_id = :biz AND p.enable_stock = 1';

$params = [':b1' => $businessId, ':b2' => $businessId, ':b3' => $businessId, ':biz' => $businessId];
if ($locationId > 0) {
    $sql .= ' AND vld.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($categoryId > 0) {
    $sql .= ' AND (p.category_id = :cat OR p.sub_category_id = :scat)';
    $params[':cat']  = $categoryId;
    $params[':scat'] = $categoryId;
}
if ($brandId > 0) {
    $sql .= ' AND p.brand_id = :br';
    $params[':br'] = $brandId;
}
if ($unitId > 0) {
    $sql .= ' AND p.unit_id = :un';
    $params[':un'] = $unitId;
}
$sql .= ' ORDER BY p.name ASC, bl.id ASC LIMIT 400';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

$totPurchaseVal = 0.0;
$totSaleVal     = 0.0;
foreach ($rows as &$r) {
    $qty = (float) $r['qty_available'];
    $pv  = $qty * (float) $r['default_purchase_price'];
    $sv  = $qty * (float) $r['default_sell_price'];
    $r['stock_value_purchase'] = $pv;
    $r['stock_value_sale']     = $sv;
    $r['potential_profit']     = $sv - $pv;
    $totPurchaseVal += $pv;
    $totSaleVal     += $sv;
}
unset($r);

Response::json([
    'summary' => [
        'total_purchase_value' => $totPurchaseVal,
        'total_sale_value'     => $totSaleVal,
        'potential_profit'     => $totSaleVal - $totPurchaseVal,
    ],
    'rows' => $rows,
]);

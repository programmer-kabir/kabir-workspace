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
$prodType   = trim((string) ($_GET['product_type'] ?? ''));
$limit      = max(1, min(50, (int) ($_GET['limit'] ?? 5)));
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($locationId > 0) {
    $where .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($categoryId > 0) {
    $where .= ' AND (p.category_id = :cat OR p.sub_category_id = :scat)';
    $params[':cat']  = $categoryId;
    $params[':scat'] = $categoryId;
}
if ($brandId > 0) {
    $where .= ' AND p.brand_id = :br';
    $params[':br'] = $brandId;
}
if ($unitId > 0) {
    $where .= ' AND p.unit_id = :un';
    $params[':un'] = $unitId;
}
if ($prodType !== '' && in_array($prodType, ['single', 'variable', 'combo'], true)) {
    $where .= ' AND p.type = :ptype';
    $params[':ptype'] = $prodType;
}
$where .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$sql = "SELECT p.id, p.name AS product_name, p.sku, u.short_name AS unit_short_name,
               COALESCE(SUM(tsl.quantity - tsl.quantity_returned), 0) AS total_sold,
               COALESCE(SUM((tsl.quantity - tsl.quantity_returned) * tsl.unit_price_inc_tax), 0) AS total_revenue
        FROM transaction_sell_lines tsl
        INNER JOIN transactions t ON t.id = tsl.transaction_id
        INNER JOIN products p ON p.id = tsl.product_id
        LEFT JOIN units u ON u.id = p.unit_id
        WHERE t.business_id = :biz AND t.type = 'sell' AND t.status = 'final' {$where}
        GROUP BY p.id, p.name, p.sku, u.short_name
        ORDER BY total_sold DESC
        LIMIT {$limit}";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['products' => $stmt->fetchAll()]);

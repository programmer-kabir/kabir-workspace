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
$search     = trim((string) ($_GET['search'] ?? ''));
$expStatus  = strtolower(trim((string) ($_GET['exp_status'] ?? 'all')));
$onlyInStock = !isset($_GET['only_in_stock']) || $_GET['only_in_stock'] !== '0';

$where  = "t.business_id = :biz AND t.type IN ('purchase', 'opening_stock') AND t.status = 'received'";
$params = [':biz' => $businessId];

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
if ($search !== '') {
    $where .= ' AND (p.name LIKE :q1 OR p.sku LIKE :q2 OR v.sub_sku LIKE :q3 OR pl.lot_number LIKE :q4)';
    $like = '%' . $search . '%';
    $params[':q1'] = $like;
    $params[':q2'] = $like;
    $params[':q3'] = $like;
    $params[':q4'] = $like;
}
if ($onlyInStock) {
    $where .= ' AND (pl.quantity - pl.quantity_sold - pl.quantity_adjusted - pl.quantity_returned) > 0.0001';
}
if ($expStatus === 'expired') {
    $where .= ' AND pl.exp_date IS NOT NULL AND pl.exp_date < CURDATE()';
} elseif ($expStatus === 'expiring_30') {
    $where .= ' AND pl.exp_date IS NOT NULL AND pl.exp_date >= CURDATE() AND pl.exp_date <= DATE_ADD(CURDATE(), INTERVAL 30 DAY)';
}

$sql = "SELECT pl.id, p.id AS product_id, p.name AS product_name, p.sku,
               v.name AS variation_name, v.sub_sku,
               u.short_name AS unit_short_name,
               bl.name AS location_name,
               t.ref_no, t.transaction_date, t.type,
               pl.lot_number, pl.exp_date,
               pl.quantity, pl.quantity_sold, pl.quantity_adjusted, pl.quantity_returned,
               pl.purchase_price_inc_tax
        FROM purchase_lines pl
        INNER JOIN transactions t ON t.id = pl.transaction_id
        INNER JOIN products p ON p.id = pl.product_id
        INNER JOIN variations v ON v.id = pl.variation_id
        LEFT JOIN business_locations bl ON bl.id = t.location_id
        LEFT JOIN units u ON u.id = p.unit_id
        WHERE {$where}
        ORDER BY (pl.exp_date IS NULL) ASC, pl.exp_date ASC, pl.id DESC
        LIMIT 500";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

$totCurrentStock = 0.0;
$totSold         = 0.0;
$totAdjusted     = 0.0;
$totLotValue     = 0.0;

foreach ($rows as &$r) {
    $qty  = (float) $r['quantity'];
    $sold = (float) $r['quantity_sold'];
    $adj  = (float) $r['quantity_adjusted'];
    $ret  = (float) $r['quantity_returned'];
    $cur  = max(0.0, round($qty - $sold - $adj - $ret, 4));
    $cost = (float) $r['purchase_price_inc_tax'];
    $val  = round($cur * $cost, 2);

    $r['current_stock']  = $cur;
    $r['total_sold']     = round($sold, 4);
    $r['total_adjusted'] = round($adj, 4);
    $r['total_returned'] = round($ret, 4);
    $r['lot_value']      = $val;

    $totCurrentStock += $cur;
    $totSold         += $sold;
    $totAdjusted     += $adj;
    $totLotValue     += $val;
}
unset($r);

Response::json([
    'summary' => [
        'total_lots'          => count($rows),
        'total_current_stock' => round($totCurrentStock, 4),
        'total_sold'          => round($totSold, 4),
        'total_adjusted'      => round($totAdjusted, 4),
        'total_lot_value'     => round($totLotValue, 2),
    ],
    'rows' => $rows,
]);

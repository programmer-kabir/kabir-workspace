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
$supplierId = (int) ($_GET['supplier_id'] ?? 0);
$brandId    = (int) ($_GET['brand_id'] ?? 0);
$search     = trim((string) ($_GET['search'] ?? ''));
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($locationId > 0) {
    $where .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($supplierId > 0) {
    $where .= ' AND t.contact_id = :sid';
    $params[':sid'] = $supplierId;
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
$where .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$cNameExpr = UserModel::nameExpr('cu');
$sql = "SELECT pl.id, p.name AS product_name, p.sku, v.sub_sku,
               c.id AS supplier_id, {$cNameExpr} AS supplier_name, t.ref_no, t.transaction_date, t.type,
               pl.quantity, pl.quantity_adjusted, pl.purchase_price_inc_tax,
               (pl.quantity * pl.purchase_price_inc_tax) AS subtotal,
               pl.lot_number, pl.exp_date, bl.name AS location_name
        FROM purchase_lines pl
        INNER JOIN transactions t ON t.id = pl.transaction_id
        INNER JOIN products p ON p.id = pl.product_id
        INNER JOIN variations v ON v.id = pl.variation_id
        LEFT JOIN contacts c ON c.id = t.contact_id
        LEFT JOIN users cu ON cu.id = c.user_id
        LEFT JOIN business_locations bl ON bl.id = t.location_id
        WHERE t.business_id = :biz AND t.type IN ('purchase', 'opening_stock') AND t.status = 'received' {$where}
        ORDER BY t.transaction_date DESC, pl.id DESC
        LIMIT 300";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['rows' => $stmt->fetchAll()]);

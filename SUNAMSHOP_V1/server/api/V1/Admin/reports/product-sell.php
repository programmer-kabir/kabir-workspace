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
$customerId = (int) ($_GET['customer_id'] ?? 0);
$groupId    = (int) ($_GET['customer_group_id'] ?? 0);
$categoryId = (int) ($_GET['category_id'] ?? 0);
$brandId    = (int) ($_GET['brand_id'] ?? 0);
$search     = trim((string) ($_GET['search'] ?? ''));
$startTime  = trim((string) ($_GET['start_time'] ?? ''));
$endTime    = trim((string) ($_GET['end_time'] ?? ''));
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($locationId > 0) {
    $where .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($customerId > 0) {
    $where .= ' AND t.contact_id = :cid';
    $params[':cid'] = $customerId;
}
if ($groupId > 0) {
    $where .= ' AND c.customer_group_id = :cgid';
    $params[':cgid'] = $groupId;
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
    $where .= ' AND (p.name LIKE :q1 OR p.sku LIKE :q2 OR v.sub_sku LIKE :q3)';
    $like = '%' . $search . '%';
    $params[':q1'] = $like;
    $params[':q2'] = $like;
    $params[':q3'] = $like;
}
if ($startTime !== '') {
    $where .= ' AND TIME(t.transaction_date) >= :st';
    $params[':st'] = strlen($startTime) === 5 ? $startTime . ':00' : $startTime;
}
if ($endTime !== '') {
    $where .= ' AND TIME(t.transaction_date) <= :et';
    $params[':et'] = strlen($endTime) === 5 ? $endTime . ':59' : $endTime;
}
$where .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$cNameExpr   = UserModel::nameExpr('cu');
$supNameExpr = UserModel::nameExpr('supu');
$baseFrom = "FROM transaction_sell_lines tsl
             INNER JOIN transactions t ON t.id = tsl.transaction_id
             INNER JOIN products p ON p.id = tsl.product_id
             INNER JOIN variations v ON v.id = tsl.variation_id
             LEFT JOIN contacts c ON c.id = t.contact_id
             LEFT JOIN users cu ON cu.id = c.user_id
             LEFT JOIN categories cat ON cat.id = p.category_id
             LEFT JOIN brands br ON br.id = p.brand_id
             LEFT JOIN business_locations bl ON bl.id = t.location_id
             WHERE t.business_id = :biz AND t.type = 'sell' AND t.status = 'final' {$where}";

// 1. Detailed
$detStmt = $pdo->prepare(
    "SELECT tsl.id, p.name AS product_name, p.sku, v.sub_sku,
            c.id AS customer_id, {$cNameExpr} AS customer_name, c.contact_id AS customer_code,
            t.invoice_no, t.transaction_date,
            tsl.quantity, tsl.unit_price_before_discount, tsl.line_discount_amount,
            tsl.item_tax, tsl.unit_price_inc_tax,
            (tsl.quantity * tsl.unit_price_inc_tax) AS total_amount
     {$baseFrom}
     ORDER BY t.transaction_date DESC, tsl.id DESC
     LIMIT 300"
);
$detStmt->execute($params);
$detailed = $detStmt->fetchAll();

// 2. Detailed With Purchase
$dwpStmt = $pdo->prepare(
    "SELECT tsl.id, p.name AS product_name, p.sku,
            c.id AS customer_id, {$cNameExpr} AS customer_name, t.invoice_no, t.transaction_date,
            tp.ref_no AS purchase_ref_no, sup.id AS supplier_id, {$supNameExpr} AS supplier_name,
            tsl.quantity, (tsl.quantity * tsl.unit_price_inc_tax) AS total_amount
     FROM transaction_sell_lines tsl
     INNER JOIN transactions t ON t.id = tsl.transaction_id
     INNER JOIN products p ON p.id = tsl.product_id
     INNER JOIN variations v ON v.id = tsl.variation_id
     LEFT JOIN contacts c ON c.id = t.contact_id
     LEFT JOIN users cu ON cu.id = c.user_id
     LEFT JOIN categories cat ON cat.id = p.category_id
     LEFT JOIN brands br ON br.id = p.brand_id
     LEFT JOIN business_locations bl ON bl.id = t.location_id
     LEFT JOIN purchase_lines pl ON pl.id = (
         SELECT pl2.id FROM purchase_lines pl2
         INNER JOIN transactions tp2 ON tp2.id = pl2.transaction_id
         WHERE tp2.business_id = :b2 AND tp2.type = 'purchase' AND pl2.variation_id = tsl.variation_id
         ORDER BY tp2.transaction_date DESC, pl2.id DESC LIMIT 1
     )
     LEFT JOIN transactions tp ON tp.id = pl.transaction_id
     LEFT JOIN contacts sup ON sup.id = tp.contact_id
     LEFT JOIN users supu ON supu.id = sup.user_id
     WHERE t.business_id = :biz AND t.type = 'sell' AND t.status = 'final' {$where}
     ORDER BY t.transaction_date DESC
     LIMIT 300"
);
$dwpStmt->execute(array_merge($params, [':b2' => $businessId]));
$detailedWithPurchase = $dwpStmt->fetchAll();

// 3. Grouped
$grpStmt = $pdo->prepare(
    "SELECT p.id, p.name AS product_name, p.sku,
            MAX(t.transaction_date) AS last_sold_at,
            COALESCE(SUM(tsl.quantity - tsl.quantity_returned), 0) AS total_sold_qty,
            COALESCE(SUM((tsl.quantity - tsl.quantity_returned) * tsl.unit_price_inc_tax), 0) AS total_amount,
            COALESCE((SELECT SUM(vld.qty_available) FROM variation_location_details vld WHERE vld.product_id = p.id), 0) AS current_stock
     {$baseFrom}
     GROUP BY p.id, p.name, p.sku
     ORDER BY total_amount DESC
     LIMIT 200"
);
$grpStmt->execute($params);
$grouped = $grpStmt->fetchAll();

// 4. By Category
$catStmt = $pdo->prepare(
    "SELECT COALESCE(cat.name, 'Uncategorized') AS category_name,
            COALESCE(SUM(tsl.quantity - tsl.quantity_returned), 0) AS total_sold_qty,
            COALESCE(SUM((tsl.quantity - tsl.quantity_returned) * tsl.unit_price_inc_tax), 0) AS total_amount
     {$baseFrom}
     GROUP BY cat.name
     ORDER BY total_amount DESC"
);
$catStmt->execute($params);
$byCategory = $catStmt->fetchAll();

// 5. By Brand
$brStmt = $pdo->prepare(
    "SELECT COALESCE(br.name, 'No Brand') AS brand_name,
            COALESCE(SUM(tsl.quantity - tsl.quantity_returned), 0) AS total_sold_qty,
            COALESCE(SUM((tsl.quantity - tsl.quantity_returned) * tsl.unit_price_inc_tax), 0) AS total_amount
     {$baseFrom}
     GROUP BY br.name
     ORDER BY total_amount DESC"
);
$brStmt->execute($params);
$byBrand = $brStmt->fetchAll();

Response::json([
    'detailed'               => $detailed,
    'detailed_with_purchase' => $detailedWithPurchase,
    'grouped'                => $grouped,
    'by_category'            => $byCategory,
    'by_brand'               => $byBrand,
]);

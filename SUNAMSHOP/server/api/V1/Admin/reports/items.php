<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'report.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$supplierId = (int) ($_GET['supplier_id'] ?? 0);
$customerId = (int) ($_GET['customer_id'] ?? 0);
$locationId = (int) ($_GET['location_id'] ?? 0);
$pRange     = ReportService::resolveDateRange(null, $_GET['purchase_start'] ?? null, $_GET['purchase_end'] ?? null);
$sRange     = ReportService::resolveDateRange(null, $_GET['sell_start'] ?? null, $_GET['sell_end'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($locationId > 0) {
    $where .= ' AND t_sell.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($customerId > 0) {
    $where .= ' AND t_sell.contact_id = :cid';
    $params[':cid'] = $customerId;
}
if ($supplierId > 0) {
    $where .= ' AND t_pur.contact_id = :sid';
    $params[':sid'] = $supplierId;
}
$where .= ReportService::appendDateFilter('t_sell.transaction_date', $sRange['start'], $sRange['end'], $params, 'sd');
$where .= ReportService::appendDateFilter('t_pur.transaction_date', $pRange['start'], $pRange['end'], $params, 'pd');

$supNameExpr  = UserModel::nameExpr('supu');
$custNameExpr = UserModel::nameExpr('custu');
$sql = "SELECT tsl.id, p.name AS product_name, p.sku,
               t_pur.transaction_date AS purchase_date, t_pur.ref_no AS purchase_ref,
               sup.id AS supplier_id, {$supNameExpr} AS supplier_name, pl.lot_number, pl.purchase_price_inc_tax AS purchase_price,
               t_sell.transaction_date AS sell_date, t_sell.invoice_no AS sell_invoice_no,
               cust.id AS customer_id, {$custNameExpr} AS customer_name, bl.name AS location_name,
               tsl.quantity AS sell_qty, tsl.unit_price_inc_tax AS sell_price,
               (tsl.quantity * tsl.unit_price_inc_tax) AS subtotal
        FROM transaction_sell_lines tsl
        INNER JOIN transactions t_sell ON t_sell.id = tsl.transaction_id
        INNER JOIN products p ON p.id = tsl.product_id
        LEFT JOIN contacts cust ON cust.id = t_sell.contact_id
        LEFT JOIN users custu ON custu.id = cust.user_id
        LEFT JOIN business_locations bl ON bl.id = t_sell.location_id
        LEFT JOIN purchase_lines pl ON pl.id = (
            SELECT pl2.id FROM purchase_lines pl2
            INNER JOIN transactions tp2 ON tp2.id = pl2.transaction_id
            WHERE tp2.business_id = :b2 AND tp2.type IN ('purchase', 'opening_stock')
              AND pl2.variation_id = tsl.variation_id
            ORDER BY tp2.transaction_date DESC, pl2.id DESC
            LIMIT 1
        )
        LEFT JOIN transactions t_pur ON t_pur.id = pl.transaction_id
        LEFT JOIN contacts sup ON sup.id = t_pur.contact_id
        LEFT JOIN users supu ON supu.id = sup.user_id
        WHERE t_sell.business_id = :biz AND t_sell.type = 'sell' AND t_sell.status = 'final' {$where}
        ORDER BY t_sell.transaction_date DESC
        LIMIT 300";
$params[':b2'] = $businessId;

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['rows' => $stmt->fetchAll()]);

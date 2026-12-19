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
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$locSql = $locationId > 0 ? ' AND t.location_id = :lid' : '';
$params = [':biz' => $businessId];
if ($locationId > 0) $params[':lid'] = $locationId;
$dateSql = ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$stmt = $pdo->prepare(
    "SELECT
        COALESCE(SUM(CASE WHEN t.type='purchase' AND t.status='received' THEN t.total_before_tax ELSE 0 END), 0) AS pur_ex_tax,
        COALESCE(SUM(CASE WHEN t.type='purchase' AND t.status='received' THEN t.final_total ELSE 0 END), 0) AS pur_inc_tax,
        COALESCE(SUM(CASE WHEN t.type='purchase_return' THEN t.final_total ELSE 0 END), 0) AS pur_return,
        COALESCE(SUM(CASE WHEN t.type='purchase' AND t.status='received' THEN GREATEST(0, t.final_total - COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0)) ELSE 0 END), 0) AS pur_due,
        COALESCE(SUM(CASE WHEN t.type='sell' AND t.status='final' THEN t.total_before_tax ELSE 0 END), 0) AS sell_ex_tax,
        COALESCE(SUM(CASE WHEN t.type='sell' AND t.status='final' THEN t.final_total ELSE 0 END), 0) AS sell_inc_tax,
        COALESCE(SUM(CASE WHEN t.type='sell_return' THEN t.final_total ELSE 0 END), 0) AS sell_return,
        COALESCE(SUM(CASE WHEN t.type='sell' AND t.status='final' THEN GREATEST(0, t.final_total - COALESCE((SELECT SUM(tp2.amount) FROM transaction_payments tp2 WHERE tp2.transaction_id = t.id), 0)) ELSE 0 END), 0) AS sell_due
     FROM transactions t
     WHERE t.business_id = :biz {$locSql} {$dateSql}"
);
$stmt->execute($params);
$r = $stmt->fetch() ?: [];

$purInc   = (float) ($r['pur_inc_tax'] ?? 0);
$purRet   = (float) ($r['pur_return'] ?? 0);
$sellInc  = (float) ($r['sell_inc_tax'] ?? 0);
$sellRet  = (float) ($r['sell_return'] ?? 0);
$purDue   = (float) ($r['pur_due'] ?? 0);
$sellDue  = (float) ($r['sell_due'] ?? 0);

Response::json([
    'purchase' => [
        'total_ex_tax'  => (float) ($r['pur_ex_tax'] ?? 0),
        'total_inc_tax' => $purInc,
        'returns'       => $purRet,
        'due'           => $purDue,
    ],
    'sales' => [
        'total_ex_tax'  => (float) ($r['sell_ex_tax'] ?? 0),
        'total_inc_tax' => $sellInc,
        'returns'       => $sellRet,
        'due'           => $sellDue,
    ],
    'overall' => [
        'sell_minus_purchase' => ($sellInc - $sellRet) - ($purInc - $purRet),
        'due_difference'      => $sellDue - $purDue,
    ],
]);

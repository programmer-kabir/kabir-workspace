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

$params = [':biz' => $businessId];
$where  = '';
if ($locationId > 0) {
    $where .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
$where .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$stmt = $pdo->prepare(
    "SELECT t.id, t.transaction_date, t.ref_no, t.sub_type, t.adjustment_type,
            t.final_total, t.total_amount_recovered, t.additional_notes,
            bl.name AS location_name, u.first_name AS added_by_name
     FROM transactions t
     LEFT JOIN business_locations bl ON bl.id = t.location_id
     LEFT JOIN users u ON u.id = t.created_by
     WHERE t.business_id = :biz AND t.type = 'stock_adjustment' {$where}
     ORDER BY t.transaction_date DESC, t.id DESC
     LIMIT 300"
);
$stmt->execute($params);
$rows = $stmt->fetchAll();

$totNormal    = 0.0;
$totAbnormal  = 0.0;
$totTotal     = 0.0;
$totRecovered = 0.0;
foreach ($rows as $r) {
    $amt = (float) $r['final_total'];
    $totTotal     += $amt;
    $totRecovered += (float) $r['total_amount_recovered'];
    if ($r['adjustment_type'] === 'abnormal') {
        $totAbnormal += $amt;
    } else {
        $totNormal += $amt;
    }
}

Response::json([
    'summary' => [
        'total_normal'     => $totNormal,
        'total_abnormal'   => $totAbnormal,
        'total_adjustment' => $totTotal,
        'total_recovered'  => $totRecovered,
    ],
    'rows' => $rows,
]);

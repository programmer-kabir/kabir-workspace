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
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($locationId > 0) {
    $where .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($categoryId > 0) {
    $where .= ' AND (t.expense_category_id = :ecid OR t.expense_sub_category_id = :scid)';
    $params[':ecid'] = $categoryId;
    $params[':scid'] = $categoryId;
}
$where .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$sql = "SELECT COALESCE(ec.name, 'Uncategorized') AS category_name,
               COUNT(t.id) AS expense_count,
               COALESCE(SUM(t.final_total), 0) AS total_expense
        FROM transactions t
        LEFT JOIN expense_categories ec ON ec.id = t.expense_category_id
        WHERE t.business_id = :biz AND t.type = 'expense' {$where}
        GROUP BY ec.name
        ORDER BY total_expense DESC";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

$grandTotal = array_reduce($rows, fn (float $acc, array $r) => $acc + (float) $r['total_expense'], 0.0);

Response::json([
    'total_expense' => $grandTotal,
    'rows'          => $rows,
]);

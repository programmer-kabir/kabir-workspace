<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'report.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$userId     = (int) ($_GET['user_id'] ?? 0);
$locationId = (int) ($_GET['location_id'] ?? 0);
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$baseWhere = '';
if ($locationId > 0) {
    $baseWhere .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
$baseWhere .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

// Tab 1: Sales added (by created_by)
$sParams = $params;
$sWhere  = $baseWhere;
if ($userId > 0) {
    $sWhere .= ' AND t.created_by = :uid';
    $sParams[':uid'] = $userId;
}
$cNameExpr = UserModel::nameExpr('cu');
$salesStmt = $pdo->prepare(
    "SELECT t.id, t.transaction_date, t.invoice_no, t.payment_status, t.final_total,
            c.id AS customer_id, {$cNameExpr} AS customer_name, bl.name AS location_name, u.first_name AS added_by_name,
            COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
     FROM transactions t
     LEFT JOIN contacts c ON c.id = t.contact_id
     LEFT JOIN users cu ON cu.id = c.user_id
     LEFT JOIN business_locations bl ON bl.id = t.location_id
     LEFT JOIN users u ON u.id = t.created_by
     WHERE t.business_id = :biz AND t.type = 'sell' AND t.status = 'final' {$sWhere}
     ORDER BY t.transaction_date DESC
     LIMIT 250"
);
$salesStmt->execute($sParams);
$salesAdded = $salesStmt->fetchAll();
foreach ($salesAdded as &$sr) {
    $sr['due_amount'] = max(0.0, (float) $sr['final_total'] - (float) $sr['paid_amount']);
}
unset($sr);

// Tab 2: Sales with commission (by commission_agent)
$cParams = $params;
$cWhere  = $baseWhere;
if ($userId > 0) {
    $cWhere .= ' AND t.commission_agent = :uid';
    $cParams[':uid'] = $userId;
} else {
    $cWhere .= ' AND t.commission_agent IS NOT NULL';
}
$commStmt = $pdo->prepare(
    "SELECT t.id, t.transaction_date, t.invoice_no, t.payment_status, t.final_total,
            c.id AS customer_id, {$cNameExpr} AS customer_name, bl.name AS location_name,
            ca.first_name AS agent_name, COALESCE(sp.cmmsn_percent, 0) AS cmmsn_percent,
            COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
     FROM transactions t
     LEFT JOIN contacts c ON c.id = t.contact_id
     LEFT JOIN users cu ON cu.id = c.user_id
     LEFT JOIN business_locations bl ON bl.id = t.location_id
     LEFT JOIN users ca ON ca.id = t.commission_agent
     LEFT JOIN staff_profiles sp ON sp.user_id = ca.id
     WHERE t.business_id = :biz AND t.type = 'sell' AND t.status = 'final' {$cWhere}
     ORDER BY t.transaction_date DESC
     LIMIT 250"
);
$commStmt->execute($cParams);
$salesWithCommission = $commStmt->fetchAll();
$totalCommission = 0.0;
foreach ($salesWithCommission as &$cr) {
    $commAmt = (float) $cr['final_total'] * ((float) $cr['cmmsn_percent'] / 100);
    $cr['commission_amount'] = $commAmt;
    $totalCommission += $commAmt;
}
unset($cr);

// Tab 3: Expenses
$expStmt = $pdo->prepare(
    "SELECT t.id, t.transaction_date, t.ref_no, t.payment_status, t.final_total, t.additional_notes,
            ec.name AS category_name, bl.name AS location_name, u.first_name AS added_by_name
     FROM transactions t
     LEFT JOIN expense_categories ec ON ec.id = t.expense_category_id
     LEFT JOIN business_locations bl ON bl.id = t.location_id
     LEFT JOIN users u ON u.id = t.created_by
     WHERE t.business_id = :biz AND t.type = 'expense' {$sWhere}
     ORDER BY t.transaction_date DESC
     LIMIT 250"
);
$expStmt->execute($sParams);
$expenses = $expStmt->fetchAll();

// Returns in scope
$retStmt = $pdo->prepare(
    "SELECT COALESCE(SUM(t.final_total), 0)
     FROM transactions t
     WHERE t.business_id = :biz AND t.type = 'sell_return' {$sWhere}"
);
$retStmt->execute($sParams);
$totalReturns = (float) $retStmt->fetchColumn();

$totalSales   = array_reduce($salesAdded, fn (float $acc, array $r) => $acc + (float) $r['final_total'], 0.0);
$totalExpense = array_reduce($expenses, fn (float $acc, array $r) => $acc + (float) $r['final_total'], 0.0);

$uStmt = $pdo->prepare(
    "SELECT DISTINCT u.id, u.first_name
     FROM users u
     LEFT JOIN staff_profiles sp ON sp.user_id = u.id
     LEFT JOIN user_roles ur ON ur.user_id = u.id
     LEFT JOIN roles r ON r.id = ur.role_id
     WHERE u.business_id = :biz
       AND (
         r.name NOT IN ('customer', 'investor')
         OR sp.cmmsn_percent > 0
         OR COALESCE(JSON_UNQUOTE(JSON_EXTRACT(sp.more_info_json, '$.is_commission_agent')), 'false') = 'true'
         OR u.id IN (
           SELECT DISTINCT commission_agent FROM transactions WHERE business_id = :biz2 AND commission_agent IS NOT NULL
         )
       )
     ORDER BY u.first_name ASC"
);
$uStmt->execute([':biz' => $businessId, ':biz2' => $businessId]);
$repUsers = $uStmt->fetchAll();

Response::json([
    'summary' => [
        'total_sell'             => $totalSales,
        'total_sell_return'      => $totalReturns,
        'sell_minus_return'      => $totalSales - $totalReturns,
        'total_expense'          => $totalExpense,
        'total_commission'       => $totalCommission,
    ],
    'users'                 => $repUsers,
    'sales_added'           => $salesAdded,
    'sales_with_commission' => $salesWithCommission,
    'expenses'              => $expenses,
]);

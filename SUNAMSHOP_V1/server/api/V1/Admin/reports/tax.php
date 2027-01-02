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
$contactId  = (int) ($_GET['contact_id'] ?? 0);
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($locationId > 0) {
    $where .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($contactId > 0) {
    $where .= ' AND t.contact_id = :cid';
    $params[':cid'] = $contactId;
}
$where .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$cNameExpr = UserModel::nameExpr('cu');
$sql = "SELECT t.id, t.type, t.transaction_date, t.ref_no, t.invoice_no, t.final_total, t.tax_amount,
               t.discount_amount, c.id AS contact_id, c.type AS contact_type, {$cNameExpr} AS contact_name, c.tax_number,
               COALESCE((SELECT GROUP_CONCAT(DISTINCT tp.method SEPARATOR ', ') FROM transaction_payments tp WHERE tp.transaction_id = t.id), '') AS payment_methods
        FROM transactions t
        LEFT JOIN contacts c ON c.id = t.contact_id
        LEFT JOIN users cu ON cu.id = c.user_id
        WHERE t.business_id = :biz AND t.tax_amount > 0 {$where}
        ORDER BY t.transaction_date DESC
        LIMIT 300";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$all = $stmt->fetchAll();

$inputRows   = [];
$outputRows  = [];
$expenseRows = [];
$inputTax    = 0.0;
$outputTax   = 0.0;
$expenseTax  = 0.0;

foreach ($all as $row) {
    $tax = (float) $row['tax_amount'];
    if ($row['type'] === 'purchase') {
        $inputTax += $tax;
        $inputRows[] = $row;
    } elseif ($row['type'] === 'sell' && ($row['invoice_no'] ?? '') !== '') {
        $outputTax += $tax;
        $outputRows[] = $row;
    } elseif ($row['type'] === 'expense') {
        $expenseTax += $tax;
        $expenseRows[] = $row;
    }
}

Response::json([
    'summary' => [
        'input_tax'   => $inputTax,
        'output_tax'  => $outputTax,
        'expense_tax' => $expenseTax,
        'net_tax'     => $outputTax - $inputTax - $expenseTax,
    ],
    'input_rows'   => $inputRows,
    'output_rows'  => $outputRows,
    'expense_rows' => $expenseRows,
]);

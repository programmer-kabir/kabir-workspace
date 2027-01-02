<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$locationId = (int) ($_GET['location_id'] ?? 0);
$endDate    = trim((string) ($_GET['end_date'] ?? ''));
$hasEnd     = $endDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate) === 1;
$endCut     = $hasEnd ? ($endDate . ' 23:59:59') : null;

$locSql = $locationId > 0 ? ' AND t.location_id = :lid' : '';
$dateSql = $hasEnd ? ' AND t.transaction_date <= :end_dt' : '';
$payDateSql = $hasEnd ? ' AND tp.paid_on <= :end_dt' : '';

// 1. Contact-wise exact Dues (mirrors contacts/show.php, avoids netting overpaid across contacts)
$cStmt = $pdo->prepare(
    'SELECT id, type, opening_balance, advance_balance
     FROM contacts
     WHERE business_id = :biz'
);
$cStmt->execute([':biz' => $businessId]);
$contacts = $cStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

$txParams = [':biz' => $businessId];
if ($locationId > 0) $txParams[':lid'] = $locationId;
if ($hasEnd) $txParams[':end_dt'] = $endCut;

$txAggStmt = $pdo->prepare(
    "SELECT t.contact_id,
            COALESCE(SUM(CASE WHEN t.type = 'sell' AND t.status = 'final' THEN t.final_total ELSE 0 END), 0) AS total_sell,
            COALESCE(SUM(CASE WHEN t.type = 'sell_return' THEN t.final_total ELSE 0 END), 0) AS total_sell_return,
            COALESCE(SUM(CASE WHEN t.type = 'purchase' AND t.status = 'received' THEN t.final_total ELSE 0 END), 0) AS total_purchase,
            COALESCE(SUM(CASE WHEN t.type = 'purchase_return' THEN t.final_total ELSE 0 END), 0) AS total_purchase_return
     FROM transactions t
     WHERE t.business_id = :biz AND t.contact_id IS NOT NULL {$locSql} {$dateSql}
     GROUP BY t.contact_id"
);
$txAggStmt->execute($txParams);
$txByContact = [];
foreach ($txAggStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
    $txByContact[(int) $row['contact_id']] = $row;
}

$payParams = [':biz' => $businessId];
if ($locationId > 0) $payParams[':lid'] = $locationId;
if ($hasEnd) $payParams[':end_dt'] = $endCut;
$payLocSql = $locationId > 0 ? ' AND (t.location_id = :lid OR tp.transaction_id IS NULL)' : '';

$payAggStmt = $pdo->prepare(
    "SELECT COALESCE(t.contact_id, tp.contact_id) AS eff_contact_id,
            COALESCE(SUM(CASE
                WHEN t.type = 'purchase' AND t.status = 'received' THEN tp.amount
                WHEN t.type = 'purchase_return' THEN -tp.amount
                ELSE 0
            END), 0) AS total_purchase_paid,
            COALESCE(SUM(CASE
                WHEN t.type = 'sell' AND t.status = 'final' THEN tp.amount
                WHEN t.type = 'sell_return' THEN -tp.amount
                ELSE 0
            END), 0) AS total_sell_paid,
            COALESCE(SUM(CASE
                WHEN tp.transaction_id IS NULL AND tp.is_return = 0
                     AND (tp.payment_ref_no IS NULL OR (tp.payment_ref_no NOT LIKE 'ADV-%' AND tp.payment_ref_no NOT LIKE 'PP-%'))
                THEN tp.amount ELSE 0
            END), 0) AS unlinked_cust_paid,
            COALESCE(SUM(CASE
                WHEN tp.transaction_id IS NULL AND tp.is_return = 0
                     AND tp.payment_ref_no LIKE 'PP-%'
                THEN tp.amount ELSE 0
            END), 0) AS unlinked_sup_paid
     FROM transaction_payments tp
     LEFT JOIN transactions t ON t.id = tp.transaction_id
     WHERE tp.business_id = :biz AND COALESCE(t.contact_id, tp.contact_id) IS NOT NULL {$payLocSql} {$payDateSql}
     GROUP BY COALESCE(t.contact_id, tp.contact_id)"
);
$payAggStmt->execute($payParams);
$payByContact = [];
foreach ($payAggStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
    $payByContact[(int) $row['eff_contact_id']] = $row;
}

$customerDue     = 0.0;
$supplierDue     = 0.0;
$customerAdvance = 0.0;
$supplierAdvance = 0.0;
$supplierOpening = 0.0;
$customerOpening = 0.0;

foreach ($contacts as $c) {
    $cid     = (int) $c['id'];
    $cType   = (string) ($c['type'] ?? 'customer');
    $opening = (float) ($c['opening_balance'] ?? 0);
    $adv     = max(0.0, (float) ($c['advance_balance'] ?? 0));
    $tx      = $txByContact[$cid] ?? [];
    $py      = $payByContact[$cid] ?? [];

    $sellNet = (float) ($tx['total_sell'] ?? 0) - (float) ($tx['total_sell_return'] ?? 0);
    $purNet  = (float) ($tx['total_purchase'] ?? 0) - (float) ($tx['total_purchase_return'] ?? 0);
    $sPaid   = (float) ($py['total_sell_paid'] ?? 0);
    $pPaid   = (float) ($py['total_purchase_paid'] ?? 0);
    $uCust   = (float) ($py['unlinked_cust_paid'] ?? 0);
    $uSup    = (float) ($py['unlinked_sup_paid'] ?? 0);

    if ($cType === 'supplier') {
        $due = $opening + $purNet - ($pPaid + $uSup + $uCust);
        if ($due > 0) $supplierDue += $due;
        $supplierAdvance += $adv;
        $supplierOpening += max(0.0, $opening);
    } elseif ($cType === 'customer') {
        $due = $opening + $sellNet - ($sPaid + $uCust + $uSup);
        if ($due > 0) $customerDue += $due;
        $customerAdvance += $adv;
        $customerOpening += max(0.0, $opening);
    } else {
        $cDue = $opening + $sellNet - ($sPaid + $uCust);
        $sDue = $purNet - ($pPaid + $uSup);
        if ($cDue > 0) $customerDue += $cDue;
        if ($sDue > 0) $supplierDue += $sDue;
        $customerAdvance += $adv;
        $customerOpening += max(0.0, $opening);
    }
}

// 2. Closing Stock valuation (at purchase cost, matching reports/stock.php)
$stockSql = 'SELECT COALESCE(SUM(GREATEST(0, COALESCE(vld.qty_available, 0)) * v.default_purchase_price), 0)
             FROM variation_location_details vld
             INNER JOIN variations v ON v.id = vld.variation_id
             INNER JOIN products p ON p.id = v.product_id
             WHERE p.business_id = :biz AND p.enable_stock = 1';
$stockParams = [':biz' => $businessId];
if ($locationId > 0) {
    $stockSql .= ' AND vld.location_id = :lid';
    $stockParams[':lid'] = $locationId;
}
$stockStmt = $pdo->prepare($stockSql);
$stockStmt->execute($stockParams);
$closingStock = round((float) $stockStmt->fetchColumn(), 2);

// 3. Payment Account balances (include closed accounts if balance != 0 so cash is never hidden)
$accParams = [':biz' => $businessId];
$accDateJoin = '';
if ($hasEnd) {
    $accDateJoin = ' AND atx.operation_date <= :end_dt';
    $accParams[':end_dt'] = $endCut;
}
$accStmt = $pdo->prepare(
    "SELECT pa.id, pa.name, pa.account_number, pa.is_closed, aty.name AS account_type_name,
            COALESCE(SUM(CASE WHEN atx.type = 'credit' THEN atx.amount ELSE -atx.amount END), 0) AS balance
     FROM payment_accounts pa
     LEFT JOIN account_types aty ON aty.id = pa.account_type_id AND aty.business_id = pa.business_id
     LEFT JOIN account_transactions atx ON atx.account_id = pa.id AND atx.business_id = pa.business_id {$accDateJoin}
     WHERE pa.business_id = :biz
     GROUP BY pa.id, pa.name, pa.account_number, pa.is_closed, aty.name
     ORDER BY pa.is_closed ASC, pa.name ASC"
);
$accStmt->execute($accParams);
$accountBalances = [];
$totalAccounts   = 0.0;
foreach ($accStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $a) {
    $bal = round((float) $a['balance'], 2);
    if ((int) $a['is_closed'] === 1 && abs($bal) < 0.01) {
        continue;
    }
    $accountBalances[] = [
        'id'                => (int) $a['id'],
        'name'              => (string) $a['name'],
        'account_number'    => (string) ($a['account_number'] ?? ''),
        'account_type_name' => (string) ($a['account_type_name'] ?? ''),
        'is_closed'         => (int) $a['is_closed'],
        'balance'           => $bal,
    ];
    $totalAccounts += $bal;
}

$fundSnapshot = CashLedgerService::getFundSnapshot($pdo, $businessId);
$hawlatPayable = (float) ($fundSnapshot['hawlat_payable'] ?? 0.0);
$investorNetCapital = (float) ($fundSnapshot['investor_net_capital'] ?? 0.0);
$ownerNetCapital = (float) ($fundSnapshot['owner_net_capital'] ?? 0.0);

$totalLiabilities = round($supplierDue + $customerAdvance + $hawlatPayable, 2);
$totalAssets      = round($customerDue + $supplierAdvance + $closingStock + $totalAccounts, 2);

$isHistorical = $hasEnd && $endDate < date('Y-m-d');

Response::json([
    'end_date'               => $hasEnd ? $endDate : date('Y-m-d'),
    'is_historical_estimate' => $isHistorical,
    'notes'                  => $isHistorical
        ? ['Historical end_date uses current contact opening/advance balances and current closing stock because those fields are not stored as time-series snapshots.']
        : [],
    'liabilities' => [
        'supplier_due'             => round($supplierDue, 2),
        'supplier_opening_balance' => round($supplierOpening, 2),
        'customer_advance'         => round($customerAdvance, 2),
        'hawlat_payable'           => round($hawlatPayable, 2),
        'total'                    => $totalLiabilities,
    ],
    'equity' => [
        'investor_net_capital' => round($investorNetCapital, 2),
        'owner_net_capital'    => round($ownerNetCapital, 2),
    ],
    'assets' => [
        'customer_due'             => round($customerDue, 2),
        'customer_opening_balance' => round($customerOpening, 2),
        'supplier_advance'         => round($supplierAdvance, 2),
        'closing_stock'            => $closingStock,
        'account_balances'         => $accountBalances,
        'accounts_total'           => round($totalAccounts, 2),
        'total'                    => $totalAssets,
    ],
    'fund_snapshot' => $fundSnapshot,
    'net_worth' => round($totalAssets - $totalLiabilities, 2),
]);

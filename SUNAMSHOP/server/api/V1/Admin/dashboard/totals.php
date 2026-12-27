<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['home.view', 'report.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$locationId = (int) ($_GET['location_id'] ?? 0);
$range      = ReportService::resolveDateRange(
    $_GET['preset'] ?? 'today',
    $_GET['start_date'] ?? null,
    $_GET['end_date'] ?? null
);
$sd = $range['start'];
$ed = $range['end'];

$locSql = $locationId > 0 ? ' AND t.location_id = :lid' : '';

// 1. Purchase Card
$pParams = [':biz' => $businessId];
if ($locationId > 0) $pParams[':lid'] = $locationId;
$pDate = ReportService::appendDateFilter('t.transaction_date', $sd, $ed, $pParams, 'pd');

$purStmt = $pdo->prepare(
    "SELECT COALESCE(SUM(t.final_total), 0) AS total_purchase,
            COALESCE(SUM(GREATEST(0, t.final_total - COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0))), 0) AS purchase_due,
            COALESCE(SUM(COALESCE((SELECT SUM(tp2.amount) FROM transaction_payments tp2 WHERE tp2.transaction_id = t.id), 0)), 0) AS purchase_paid
     FROM transactions t
     WHERE t.business_id = :biz AND t.type = 'purchase' AND t.status = 'received' {$locSql} {$pDate}"
);
$purStmt->execute($pParams);
$pur = $purStmt->fetch() ?: ['total_purchase' => 0, 'purchase_due' => 0, 'purchase_paid' => 0];

$prStmt = $pdo->prepare(
    "SELECT COALESCE(SUM(t.final_total), 0)
     FROM transactions t
     WHERE t.business_id = :biz AND t.type = 'purchase_return' {$locSql} {$pDate}"
);
$prStmt->execute($pParams);
$purchaseReturn = (float) $prStmt->fetchColumn();

$pqStmt = $pdo->prepare(
    "SELECT COALESCE(SUM(pl.quantity), 0)
     FROM purchase_lines pl
     INNER JOIN transactions t ON t.id = pl.transaction_id
     WHERE t.business_id = :biz AND t.type = 'purchase' AND t.status = 'received' {$locSql} {$pDate}"
);
$pqStmt->execute($pParams);
$purchaseQty = (float) $pqStmt->fetchColumn();

// 2. Sales Card
$sParams = [':biz' => $businessId];
if ($locationId > 0) $sParams[':lid'] = $locationId;
$sDate = ReportService::appendDateFilter('t.transaction_date', $sd, $ed, $sParams, 'sd');

$sellStmt = $pdo->prepare(
    "SELECT COALESCE(SUM(t.final_total), 0) AS total_sell,
            COUNT(t.id) AS invoice_count,
            COALESCE(SUM(GREATEST(0, t.final_total - COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0))), 0) AS sell_due,
            COALESCE(SUM(COALESCE((SELECT SUM(tp2.amount) FROM transaction_payments tp2 WHERE tp2.transaction_id = t.id), 0)), 0) AS sell_paid
     FROM transactions t
     WHERE t.business_id = :biz AND t.type = 'sell' AND t.status = 'final' {$locSql} {$sDate}"
);
$sellStmt->execute($sParams);
$sell = $sellStmt->fetch() ?: ['total_sell' => 0, 'invoice_count' => 0, 'sell_due' => 0, 'sell_paid' => 0];

$srStmt = $pdo->prepare(
    "SELECT COALESCE(SUM(t.final_total), 0)
     FROM transactions t
     WHERE t.business_id = :biz AND t.type = 'sell_return' {$locSql} {$sDate}"
);
$srStmt->execute($sParams);
$sellReturn = (float) $srStmt->fetchColumn();

// 3. Expenses Card
$expStmt = $pdo->prepare(
    "SELECT COALESCE(SUM(t.final_total), 0) AS total_expense,
            COALESCE(SUM(COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0)), 0) AS expense_paid
     FROM transactions t
     WHERE t.business_id = :biz AND t.type = 'expense' {$locSql} {$sDate}"
);
$expStmt->execute($sParams);
$exp = $expStmt->fetch() ?: ['total_expense' => 0, 'expense_paid' => 0];
$expTotal = (float) $exp['total_expense'];
$expPaid  = (float) $exp['expense_paid'];

// 4. Profit/Loss Card extras
$yest = (new DateTimeImmutable('yesterday', new DateTimeZone('Asia/Dhaka')))->format('Y-m-d');
$yStmt = $pdo->prepare(
    'SELECT COALESCE(SUM(final_total), 0) FROM transactions WHERE business_id = :biz AND type = "sell" AND status = "final" AND DATE(transaction_date) = :yd'
    . ($locationId > 0 ? ' AND location_id = :lid' : '')
);
$yParams = [':biz' => $businessId, ':yd' => $yest];
if ($locationId > 0) $yParams[':lid'] = $locationId;
$yStmt->execute($yParams);
$yesterdaySales = (float) $yStmt->fetchColumn();

$prodCntStmt = $pdo->prepare('SELECT COUNT(*) FROM products WHERE business_id = :biz AND is_inactive = 0');
$prodCntStmt->execute([':biz' => $businessId]);
$totalProducts = (int) $prodCntStmt->fetchColumn();

$balance = (float) $sell['total_sell'] - (float) $pur['total_purchase'] - $expTotal;

// Payments received/paid inside [sd..ed] for transactions created strictly before $sd
$calcPrevDuePaid = function (string $txType, string $txStatus) use ($pdo, $businessId, $locationId, $locSql, $sd, $ed): float {
    if ($sd === '') {
        return 0.0;
    }
    $params = [':biz' => $businessId, ':tx_type' => $txType, ':tx_st' => $txStatus, ':before_sd' => $sd . ' 00:00:00'];
    if ($locationId > 0) {
        $params[':lid'] = $locationId;
    }
    $payDateSql = ReportService::appendDateFilter('tp.paid_on', $sd, $ed, $params, 'pp');
    $stmt = $pdo->prepare(
        "SELECT COALESCE(SUM(tp.amount), 0)
         FROM transaction_payments tp
         INNER JOIN transactions t ON t.id = tp.transaction_id
         WHERE t.business_id = :biz
           AND t.type = :tx_type
           AND t.status = :tx_st
           AND t.transaction_date < :before_sd
           {$locSql} {$payDateSql}"
    );
    $stmt->execute($params);
    return (float) $stmt->fetchColumn();
};

$purchasePrevDuePaid = $calcPrevDuePaid('purchase', 'received');
$sellPrevDuePaid     = $calcPrevDuePaid('sell', 'final');

// 5. Account Report (Cash/Bank ledger IN / OUT / Net for selected range + optional location)
$accParams = [':biz' => $businessId];
$accLocSql = '';
if ($locationId > 0) {
    $accLocSql = ' AND (t.location_id = :lid OR atx.transaction_id IS NULL)';
    $accParams[':lid'] = $locationId;
}
$accDateSql = ReportService::appendDateFilter('atx.operation_date', $sd, $ed, $accParams, 'ad');
$accIn = 0.0;
$accOut = 0.0;
$accTotalBal = 0.0;
try {
    $accStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(CASE WHEN atx.type = 'credit' AND atx.sub_type NOT IN ('fund_transfer', 'opening_balance') AND atx.transfer_transaction_id IS NULL THEN atx.amount ELSE 0 END), 0) AS total_in,
                COALESCE(SUM(CASE WHEN atx.type = 'debit' AND atx.sub_type NOT IN ('fund_transfer', 'opening_balance') AND atx.transfer_transaction_id IS NULL THEN atx.amount ELSE 0 END), 0) AS total_out
         FROM account_transactions atx
         LEFT JOIN transactions t ON t.id = atx.transaction_id
         WHERE atx.business_id = :biz {$accLocSql} {$accDateSql}"
    );
    $accStmt->execute($accParams);
    $accRow = $accStmt->fetch(PDO::FETCH_ASSOC) ?: ['total_in' => 0, 'total_out' => 0];
    $accIn  = (float) $accRow['total_in'];
    $accOut = (float) $accRow['total_out'];

    $balStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END), 0)
         FROM account_transactions
         WHERE business_id = :biz"
    );
    $balStmt->execute([':biz' => $businessId]);
    $accTotalBal = (float) $balStmt->fetchColumn();
} catch (Throwable) {
    // Gracefully stay zero if phase5_accounts.sql has not been run yet on target DB
}

Response::json([
    'range' => $range,
    'purchase' => [
        'total_purchase'  => (float) $pur['total_purchase'],
        'purchase_due'    => (float) $pur['purchase_due'],
        'purchase_paid'   => (float) $pur['purchase_paid'],
        'prev_due_paid'   => $purchasePrevDuePaid,
        'purchase_return' => $purchaseReturn,
        'total_qty'       => $purchaseQty,
    ],
    'sales' => [
        'total_sell'    => (float) $sell['total_sell'],
        'sell_due'      => (float) $sell['sell_due'],
        'sell_paid'     => (float) $sell['sell_paid'],
        'prev_due_paid' => $sellPrevDuePaid,
        'sell_return'   => $sellReturn,
        'invoice_count' => (int) $sell['invoice_count'],
    ],
    'expenses' => [
        'total_expense' => $expTotal,
        'expense_paid'  => $expPaid,
        'expense_due'   => max(0.0, $expTotal - $expPaid),
    ],
    'profit_loss' => [
        'balance'         => $balance,
        'yesterday_sales' => $yesterdaySales,
        'total_products'  => $totalProducts,
    ],
    'account_report' => [
        'total_in'      => round($accIn, 2),
        'total_out'     => round($accOut, 2),
        'net_flow'      => round($accIn - $accOut, 2),
        'total_balance' => round($accTotalBal, 2),
    ],
]);

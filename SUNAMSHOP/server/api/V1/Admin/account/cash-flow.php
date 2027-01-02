<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$accountId  = (int) ($_GET['account_id'] ?? 0);
$locationId = (int) ($_GET['location_id'] ?? 0);
$txType     = strtolower(trim((string) ($_GET['type'] ?? '')));
$startDate  = trim((string) ($_GET['start_date'] ?? ''));
$endDate    = trim((string) ($_GET['end_date'] ?? ''));
$includeUnlinked = !isset($_GET['include_unlinked']) || $_GET['include_unlinked'] !== '0';

$where = 'atx.business_id = :biz';
$params = [':biz' => $businessId];
if ($accountId > 0) {
    $where .= ' AND atx.account_id = :aid';
    $params[':aid'] = $accountId;
}
if ($locationId > 0) {
    $where .= $includeUnlinked
        ? ' AND (t.location_id = :lid OR atx.transaction_id IS NULL)'
        : ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}

// Compute true Opening Balance strictly BEFORE start_date (for running balance accuracy)
$openingBalance = 0.0;
if ($startDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) === 1) {
    $opParams = $params;
    $opParams[':op_start'] = $startDate . ' 00:00:00';
    $opStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(CASE WHEN atx.type = 'credit' THEN atx.amount ELSE -atx.amount END), 0)
         FROM account_transactions atx
         LEFT JOIN transactions t ON t.id = atx.transaction_id
         WHERE {$where} AND atx.operation_date < :op_start"
    );
    $opStmt->execute($opParams);
    $openingBalance = round((float) $opStmt->fetchColumn(), 2);

    $where .= ' AND atx.operation_date >= :start_dt';
    $params[':start_dt'] = $startDate . ' 00:00:00';
}

if ($endDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate) === 1) {
    $where .= ' AND atx.operation_date <= :end_dt';
    $params[':end_dt'] = $endDate . ' 23:59:59';
}

if ($txType === 'credit' || $txType === 'debit') {
    $where .= ' AND atx.type = :ttype';
    $params[':ttype'] = $txType;
}

$hasCl = class_exists('CashLedgerService') && CashLedgerService::tablesReady($pdo);
$clSelect = $hasCl ? ', cl.source_ref AS cl_source_ref, cl.category AS cl_category' : ', NULL AS cl_source_ref, NULL AS cl_category';
$clJoin   = $hasCl ? 'LEFT JOIN cash_ledger cl ON cl.account_tx_id = atx.id AND cl.business_id = atx.business_id' : '';

$sql = "SELECT atx.id, atx.account_id, atx.transaction_id, atx.transaction_payment_id,
               atx.type, atx.sub_type, atx.amount, atx.operation_date, atx.note,
               pa.name AS account_name, pa.account_number,
               t.type AS tx_type, t.invoice_no, t.ref_no, t.location_id,
               bl.name AS location_name,
               tp.method AS payment_method, tp.payment_ref_no,
               u.first_name AS created_by_name{$clSelect}
        FROM account_transactions atx
        INNER JOIN payment_accounts pa ON pa.id = atx.account_id AND pa.business_id = atx.business_id
        LEFT JOIN transactions t ON t.id = atx.transaction_id
        LEFT JOIN business_locations bl ON bl.id = t.location_id
        LEFT JOIN transaction_payments tp ON tp.id = atx.transaction_payment_id
        LEFT JOIN users u ON u.id = atx.created_by
        {$clJoin}
        WHERE {$where}
        ORDER BY atx.operation_date DESC, atx.id DESC
        LIMIT 1000";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$descRows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
$rows = array_reverse($descRows);

// If filtered slice starts later than start_date (due to >1000 rows), anchor running balance accurately
$effectiveOpening = $openingBalance;
if ($txType === '' && count($descRows) === 1000 && !empty($rows)) {
    $firstRow = $rows[0];
    $preWhere = 'atx.business_id = :biz';
    $preParams = [':biz' => $businessId];
    if ($accountId > 0) {
        $preWhere .= ' AND atx.account_id = :aid';
        $preParams[':aid'] = $accountId;
    }
    if ($locationId > 0) {
        $preWhere .= $includeUnlinked
            ? ' AND (t.location_id = :lid OR atx.transaction_id IS NULL)'
            : ' AND t.location_id = :lid';
        $preParams[':lid'] = $locationId;
    }
    $preParams[':fdt1'] = $firstRow['operation_date'];
    $preParams[':fdt2'] = $firstRow['operation_date'];
    $preParams[':fid']  = (int) $firstRow['id'];
    $preStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(CASE WHEN atx.type = 'credit' THEN atx.amount ELSE -atx.amount END), 0)
         FROM account_transactions atx
         LEFT JOIN transactions t ON t.id = atx.transaction_id
         WHERE {$preWhere} AND (atx.operation_date < :fdt1 OR (atx.operation_date = :fdt2 AND atx.id < :fid))"
    );
    $preStmt->execute($preParams);
    $effectiveOpening = round((float) $preStmt->fetchColumn(), 2);
}

$running = $effectiveOpening;
$totalCredit = 0.0;
$totalDebit  = 0.0;
foreach ($rows as &$r) {
    $amt = round((float) $r['amount'], 2);
    $r['amount'] = $amt;
    if ($r['type'] === 'credit') {
        $totalCredit += $amt;
        $running += $amt;
    } else {
        $totalDebit += $amt;
        $running -= $amt;
    }
    $r['debit']           = $r['type'] === 'debit' ? $amt : 0.0;
    $r['credit']          = $r['type'] === 'credit' ? $amt : 0.0;
    $r['running_balance'] = $txType === '' ? round($running, 2) : 0.0;
}
unset($r);

Response::json([
    'summary' => [
        'opening_balance' => $txType === '' ? $effectiveOpening : 0.0,
        'total_credit'    => round($totalCredit, 2),
        'total_debit'     => round($totalDebit, 2),
        'closing_balance' => $txType === '' ? round($running, 2) : round($totalCredit - $totalDebit, 2),
        'net_change'      => round($totalCredit - $totalDebit, 2),
        'truncated'       => count($descRows) === 1000,
    ],
    'rows' => array_reverse($rows),
]);

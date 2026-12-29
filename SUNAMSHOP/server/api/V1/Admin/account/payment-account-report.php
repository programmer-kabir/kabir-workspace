<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'PUT') {
    PermissionMiddleware::requirePermission($authUser, 'account.manage');
    $input     = Response::requestJson();
    $paymentId = (int) ($input['payment_id'] ?? 0);
    $accountId = !empty($input['account_id']) ? (int) $input['account_id'] : null;
    if ($paymentId <= 0) {
        Response::error('Valid payment_id is required.', 422);
    }

    Database::transaction(function (PDO $db) use ($businessId, $paymentId, $accountId, $authUser): void {
        AccountService::linkExistingPaymentToAccount($db, $businessId, $paymentId, $accountId, (int) $authUser['id']);
    });

    Response::json(['message' => 'Payment account link updated.']);
}

if ($method !== 'GET') {
    Response::error('Method not allowed.', 405);
}

PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage']);

$accountId  = (int) ($_GET['account_id'] ?? 0);
$locationId = (int) ($_GET['location_id'] ?? 0);
$linkStatus = strtolower(trim((string) ($_GET['link_status'] ?? 'all')));
$txType     = strtolower(trim((string) ($_GET['type'] ?? '')));
$startDate  = trim((string) ($_GET['start_date'] ?? ''));
$endDate    = trim((string) ($_GET['end_date'] ?? ''));

$where  = "tp.business_id = :biz AND LOWER(tp.method) NOT IN ('advance', 'return_credit')";
$params = [':biz' => $businessId];

if ($accountId > 0) {
    $where .= ' AND COALESCE(tp.account_id, atx_l.account_id) = :aid';
    $params[':aid'] = $accountId;
}
if ($linkStatus === 'linked') {
    $where .= ' AND COALESCE(tp.account_id, atx_l.account_id) IS NOT NULL';
} elseif ($linkStatus === 'unlinked') {
    $where .= ' AND COALESCE(tp.account_id, atx_l.account_id) IS NULL';
}
if ($locationId > 0) {
    $where .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($txType !== '' && in_array($txType, ['sell', 'sell_return', 'purchase', 'purchase_return', 'expense'], true)) {
    $where .= ' AND t.type = :ttype';
    $params[':ttype'] = $txType;
}
if ($startDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) === 1) {
    $where .= ' AND tp.paid_on >= :start_dt';
    $params[':start_dt'] = $startDate . ' 00:00:00';
}
if ($endDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate) === 1) {
    $where .= ' AND tp.paid_on <= :end_dt';
    $params[':end_dt'] = $endDate . ' 23:59:59';
}

$cNameExpr = UserModel::nameExpr('cu');
$stmt = $pdo->prepare(
    "SELECT tp.id AS payment_id, tp.transaction_id, tp.contact_id, tp.amount, tp.method,
            COALESCE(tp.account_id, atx_l.account_id) AS account_id, tp.payment_ref_no, tp.paid_on, tp.note, tp.is_return,
            pa.name AS account_name, pa.account_number,
            t.type AS tx_type, t.invoice_no, t.ref_no,
            bl.name AS location_name,
            {$cNameExpr} AS contact_name, c.type AS contact_type
     FROM transaction_payments tp
     LEFT JOIN (
         SELECT transaction_payment_id, MAX(account_id) AS account_id
         FROM account_transactions
         WHERE transaction_payment_id IS NOT NULL
         GROUP BY transaction_payment_id
     ) atx_l ON atx_l.transaction_payment_id = tp.id
     LEFT JOIN payment_accounts pa ON pa.id = COALESCE(tp.account_id, atx_l.account_id) AND pa.business_id = tp.business_id
     LEFT JOIN transactions t ON t.id = tp.transaction_id
     LEFT JOIN business_locations bl ON bl.id = t.location_id
     LEFT JOIN contacts c ON c.id = tp.contact_id
     LEFT JOIN users cu ON cu.id = c.user_id
     WHERE {$where}
     ORDER BY tp.paid_on DESC, tp.id DESC
     LIMIT 500"
);
$stmt->execute($params);
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

$totalAmount = 0.0;
$linkedCount = 0;
$unlinkedCount = 0;
foreach ($rows as &$r) {
    $r['amount'] = round((float) $r['amount'], 2);
    $txT = (string) ($r['tx_type'] ?? '');
    if ($txT !== '') {
        $r['direction'] = AccountService::directionForTransactionType($txT);
    } else {
        $ref = (string) ($r['payment_ref_no'] ?? '');
        $r['direction'] = (!empty($r['is_return']) || str_starts_with($ref, 'ADV-PP-') || str_starts_with($ref, 'PP-') || ($r['contact_type'] ?? '') === 'supplier') ? 'debit' : 'credit';
    }
    $totalAmount += $r['direction'] === 'credit' ? $r['amount'] : -$r['amount'];
    if (!empty($r['account_id'])) {
        $linkedCount++;
    } else {
        $unlinkedCount++;
    }
}
unset($r);

Response::json([
    'summary' => [
        'total_net'      => round($totalAmount, 2),
        'linked_count'   => $linkedCount,
        'unlinked_count' => $unlinkedCount,
        'total_rows'     => count($rows),
    ],
    'rows' => $rows,
]);

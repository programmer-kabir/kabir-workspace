<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

$nameExpr  = UserModel::nameExpr('u');
$photoExpr = UserModel::publicPhotoExpr('u');
$stmt = $pdo->prepare(
    "SELECT c.*, c.is_active AS contact_is_active, u.prefix, u.first_name, u.middle_name, u.last_name,
            {$nameExpr} AS name, u.email, u.phone AS mobile, {$photoExpr} AS image, u.is_active AS user_is_active,
            cg.name AS customer_group_name
     FROM contacts c
     INNER JOIN users u ON u.id = c.user_id
     LEFT JOIN customer_groups cg ON cg.id = c.customer_group_id
     WHERE c.id = :id AND c.business_id = :biz
     LIMIT 1"
);
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$contact = $stmt->fetch();

if (!$contact) {
    Response::error('Contact not found.', 404);
}

PermissionMiddleware::requireAnyPermission(
    $authUser,
    $contact['type'] === 'supplier'
        ? ['supplier.view']
        : ($contact['type'] === 'both' ? ['customer.view', 'supplier.view'] : ['customer.view'])
);

$contact['custom_fields_json'] = is_string($contact['custom_fields_json'] ?? null)
    ? (json_decode($contact['custom_fields_json'], true) ?? [])
    : [];
$rawAssigned = is_string($contact['assigned_to_json'] ?? null)
    ? (json_decode($contact['assigned_to_json'], true) ?? [])
    : [];
$contact['assigned_to'] = array_values(array_unique(array_filter(array_map('intval', is_array($rawAssigned) ? $rawAssigned : []))));
$contact['is_active'] = (int) ($contact['contact_is_active'] ?? 1);

$txStmt = $pdo->prepare(
    'SELECT id, type, status, payment_status, invoice_no, ref_no, transaction_date, final_total
     FROM transactions
     WHERE business_id = :biz AND contact_id = :cid
     ORDER BY transaction_date DESC, id DESC
     LIMIT 200'
);
$txStmt->execute([':biz' => $businessId, ':cid' => $id]);
$transactions = $txStmt->fetchAll();

$payStmt = $pdo->prepare(
    'SELECT tp.id, tp.transaction_id, tp.amount, tp.method, tp.payment_ref_no, tp.paid_on, tp.note, tp.is_return, t.type AS tx_type
     FROM transaction_payments tp
     LEFT JOIN transactions t ON t.id = tp.transaction_id
     WHERE tp.business_id = :biz AND tp.contact_id = :cid
     ORDER BY tp.paid_on DESC, tp.id DESC
     LIMIT 200'
);
$payStmt->execute([':biz' => $businessId, ':cid' => $id]);
$payments = $payStmt->fetchAll();

// Exact full-history SQL aggregates (fixes LIMIT 100 ledger truncation bug)
$aggTxStmt = $pdo->prepare(
    "SELECT
        COALESCE(SUM(CASE WHEN type = 'sell' AND status = 'final' THEN final_total ELSE 0 END), 0) AS total_sell,
        COALESCE(SUM(CASE WHEN type = 'sell_return' AND status = 'final' THEN final_total ELSE 0 END), 0) AS total_sell_return,
        COALESCE(SUM(CASE WHEN type = 'purchase' AND status = 'received' THEN final_total ELSE 0 END), 0) AS total_purchase,
        COALESCE(SUM(CASE WHEN type = 'purchase_return' AND status = 'final' THEN final_total ELSE 0 END), 0) AS total_purchase_return
     FROM transactions
     WHERE business_id = :biz AND contact_id = :cid"
);
$aggTxStmt->execute([':biz' => $businessId, ':cid' => $id]);
$txAgg = $aggTxStmt->fetch(PDO::FETCH_ASSOC) ?: [];

$aggPayStmt = $pdo->prepare(
    "SELECT
        COALESCE(SUM(CASE
            WHEN t.type = 'purchase' AND t.status = 'received' THEN tp.amount
            WHEN t.type = 'purchase_return' AND t.status = 'final' THEN -tp.amount
            ELSE 0
        END), 0) AS total_purchase_paid,
        COALESCE(SUM(CASE
            WHEN t.type = 'sell' AND t.status = 'final' THEN tp.amount
            WHEN t.type = 'sell_return' AND t.status = 'final' THEN -tp.amount
            ELSE 0
        END), 0) AS total_sell_paid,
        COALESCE(SUM(CASE
            WHEN tp.transaction_id IS NULL AND tp.is_return = 0
                 AND (tp.payment_ref_no IS NULL OR tp.payment_ref_no NOT LIKE 'ADV-%')
                 AND (tp.payment_ref_no IS NULL OR tp.payment_ref_no NOT LIKE 'PP-%')
            THEN tp.amount ELSE 0
        END), 0) AS unlinked_cust_paid,
        COALESCE(SUM(CASE
            WHEN tp.transaction_id IS NULL AND tp.is_return = 0
                 AND tp.payment_ref_no LIKE 'PP-%'
            THEN tp.amount ELSE 0
        END), 0) AS unlinked_sup_paid
     FROM transaction_payments tp
     LEFT JOIN transactions t ON t.id = tp.transaction_id
     WHERE tp.business_id = :biz AND tp.contact_id = :cid"
);
$aggPayStmt->execute([':biz' => $businessId, ':cid' => $id]);
$payAgg = $aggPayStmt->fetch(PDO::FETCH_ASSOC) ?: [];

$totalSell           = (float) ($txAgg['total_sell'] ?? 0);
$totalSellReturn     = (float) ($txAgg['total_sell_return'] ?? 0);
$totalPurchase       = (float) ($txAgg['total_purchase'] ?? 0);
$totalPurchaseReturn = (float) ($txAgg['total_purchase_return'] ?? 0);
$totalSellPaid       = (float) ($payAgg['total_sell_paid'] ?? 0);
$totalPurchasePaid   = (float) ($payAgg['total_purchase_paid'] ?? 0);
$unlinkedCustPaid    = (float) ($payAgg['unlinked_cust_paid'] ?? 0);
$unlinkedSupPaid     = (float) ($payAgg['unlinked_sup_paid'] ?? 0);

$docCount = 0;
try {
    $dcStmt = $pdo->prepare('SELECT COUNT(*) FROM contact_documents WHERE business_id = :biz AND contact_id = :cid');
    $dcStmt->execute([':biz' => $businessId, ':cid' => $id]);
    $docCount = (int) $dcStmt->fetchColumn();
} catch (Throwable) {
    $docCount = 0;
}

$opening        = (float) $contact['opening_balance'];
$advanceBalance = (float) ($contact['advance_balance'] ?? 0);
if ($contact['type'] === 'supplier') {
    $netInvoiced = $totalPurchase - $totalPurchaseReturn;
    $totalPaid   = $totalPurchasePaid + $unlinkedSupPaid;
    $totalRet    = $totalPurchaseReturn;
    $balanceDue  = max(0.0, round($opening + $netInvoiced - $totalPaid - $advanceBalance, 2));
} elseif ($contact['type'] === 'customer') {
    $netInvoiced = $totalSell - $totalSellReturn;
    $totalPaid   = $totalSellPaid + $unlinkedCustPaid;
    $totalRet    = $totalSellReturn;
    $balanceDue  = max(0.0, round($opening + $netInvoiced - $totalPaid - $advanceBalance, 2));
} else {
    $netInvoiced = ($totalSell - $totalSellReturn) - ($totalPurchase - $totalPurchaseReturn);
    $totalPaid   = ($totalSellPaid + $unlinkedCustPaid) - ($totalPurchasePaid + $unlinkedSupPaid);
    $totalRet    = $totalSellReturn + $totalPurchaseReturn;
    $balanceDue  = round($opening + $netInvoiced - $totalPaid, 2);
}

Response::json([
    'contact'          => $contact,
    'documents_count'  => $docCount,
    'ledger_truncated' => (count($transactions) >= 200 || count($payments) >= 200),
    'ledger'           => [
        'opening_balance' => $opening,
        'advance_balance' => round($advanceBalance, 2),
        'total_invoiced'  => $netInvoiced,
        'total_returns'   => $totalRet,
        'total_paid'      => $totalPaid,
        'balance_due'     => $balanceDue,
    ],
    'transactions'    => $transactions,
    'payments'        => $payments,
]);

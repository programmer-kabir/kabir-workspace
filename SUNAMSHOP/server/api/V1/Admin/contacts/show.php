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
    "SELECT c.*, u.prefix, u.first_name, u.middle_name, u.last_name,
            {$nameExpr} AS name, u.email, u.phone AS mobile, {$photoExpr} AS image, u.is_active,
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

PermissionMiddleware::requirePermission(
    $authUser,
    $contact['type'] === 'supplier' ? 'supplier.view' : 'customer.view'
);

$contact['custom_fields_json'] = is_string($contact['custom_fields_json'])
    ? (json_decode($contact['custom_fields_json'], true) ?? [])
    : [];

$txStmt = $pdo->prepare(
    'SELECT id, type, status, payment_status, invoice_no, ref_no, transaction_date, final_total
     FROM transactions
     WHERE business_id = :biz AND contact_id = :cid
     ORDER BY transaction_date DESC, id DESC
     LIMIT 100'
);
$txStmt->execute([':biz' => $businessId, ':cid' => $id]);
$transactions = $txStmt->fetchAll();

$payStmt = $pdo->prepare(
    'SELECT tp.id, tp.transaction_id, tp.amount, tp.method, tp.payment_ref_no, tp.paid_on, tp.note, tp.is_return, t.type AS tx_type
     FROM transaction_payments tp
     LEFT JOIN transactions t ON t.id = tp.transaction_id
     WHERE tp.business_id = :biz AND tp.contact_id = :cid
     ORDER BY tp.paid_on DESC, tp.id DESC
     LIMIT 100'
);
$payStmt->execute([':biz' => $businessId, ':cid' => $id]);
$payments = $payStmt->fetchAll();

$totalSell           = 0.0;
$totalSellReturn     = 0.0;
$totalPurchase       = 0.0;
$totalPurchaseReturn = 0.0;

foreach ($transactions as $t) {
    $amt = (float) $t['final_total'];
    if ($t['type'] === 'sell' && $t['status'] === 'final') {
        $totalSell += $amt;
    } elseif ($t['type'] === 'sell_return') {
        $totalSellReturn += $amt;
    } elseif ($t['type'] === 'purchase' && $t['status'] === 'received') {
        $totalPurchase += $amt;
    } elseif ($t['type'] === 'purchase_return') {
        $totalPurchaseReturn += $amt;
    }
}

$totalSellPaid     = 0.0;
$totalPurchasePaid = 0.0;
foreach ($payments as $p) {
    $amt = (float) $p['amount'];
    if (($p['tx_type'] ?? '') === 'purchase' || ($p['tx_type'] ?? '') === 'purchase_return') {
        $totalPurchasePaid += (($p['tx_type'] === 'purchase_return') ? -$amt : $amt);
    } else {
        $totalSellPaid += ((($p['tx_type'] ?? '') === 'sell_return') ? -$amt : $amt);
    }
}

$opening = (float) $contact['opening_balance'];
if ($contact['type'] === 'supplier') {
    $netInvoiced = $totalPurchase - $totalPurchaseReturn;
    $totalPaid   = $totalPurchasePaid;
    $totalRet    = $totalPurchaseReturn;
} elseif ($contact['type'] === 'customer') {
    $netInvoiced = $totalSell - $totalSellReturn;
    $totalPaid   = $totalSellPaid;
    $totalRet    = $totalSellReturn;
} else {
    $netInvoiced = ($totalSell - $totalSellReturn) - ($totalPurchase - $totalPurchaseReturn);
    $totalPaid   = $totalSellPaid - $totalPurchasePaid;
    $totalRet    = $totalSellReturn + $totalPurchaseReturn;
}

Response::json([
    'contact'      => $contact,
    'ledger'       => [
        'opening_balance' => $opening,
        'total_invoiced'  => $netInvoiced,
        'total_returns'   => $totalRet,
        'total_paid'      => $totalPaid,
        'balance_due'     => $opening + $netInvoiced - $totalPaid,
    ],
    'transactions' => $transactions,
    'payments'     => $payments,
]);

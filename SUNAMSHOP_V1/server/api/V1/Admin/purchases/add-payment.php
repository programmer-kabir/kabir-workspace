<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'purchase.update');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();

$txId   = (int) ($input['transaction_id'] ?? $input['id'] ?? 0);
$amount = (float) ($input['amount'] ?? 0);
$method = trim((string) ($input['method'] ?? 'cash'));
$paidOn    = trim((string) ($input['paid_on'] ?? date('Y-m-d H:i:s')));
$note      = trim((string) ($input['note'] ?? ''));
$explicitAccountId = !empty($input['account_id']) ? (int) $input['account_id'] : null;

if ($txId <= 0 || $amount <= 0) {
    Response::error('Valid transaction_id and positive amount are required.', 422);
}
$paidOn = BusinessRules::normalizeDateTime($paidOn);

$result = Database::transaction(function (PDO $db) use ($businessId, $txId, $amount, $method, $paidOn, $note, $explicitAccountId, $authUser): array {
    $txStmt = $db->prepare(
        'SELECT id, location_id, contact_id, type, ref_no, transaction_date, final_total
         FROM transactions
         WHERE id = :id AND business_id = :biz AND type IN ("purchase", "purchase_return")
         LIMIT 1 FOR UPDATE'
    );
    $txStmt->execute([':id' => $txId, ':biz' => $businessId]);
    $tx = $txStmt->fetch();
    if (!$tx) {
        Response::error('Purchase transaction not found.', 404);
    }

    BusinessRules::enforceLocationAccess($authUser, (int) $tx['location_id']);
    BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $tx['transaction_date']);

    $allowedMethods = [
        'cash', 'card', 'bank_transfer', 'bkash', 'nagad', 'rocket', 'cheque', 'advance', 'other',
        'custom_pay_1', 'custom_pay_2', 'custom_pay_3', 'custom_pay_4', 'custom_pay_5', 'custom_pay_6', 'custom_pay_7',
    ];
    $methodKey = strtolower(trim($method));
    if (!in_array($methodKey, $allowedMethods, true)) {
        $methodKey = 'cash';
    }
    if ($methodKey === 'advance' && $tx['type'] === 'purchase_return') {
        Response::error('Advance balance cannot be used on a purchase return refund.', 422);
    }
    $method = $methodKey;

    $paidStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx');
    $paidStmt->execute([':tx' => $txId]);
    $alreadyPaid = (float) $paidStmt->fetchColumn();
    $finalTotal  = (float) $tx['final_total'];
    $remaining   = max(0.0, $finalTotal - $alreadyPaid);

    if ($remaining <= 0.009) {
        Response::error('This transaction is already fully settled.', 422);
    }
    if ($amount > $remaining + 0.01) {
        $amount = $remaining;
    }
    if ($method === 'advance') {
        BusinessRules::consumeContactAdvance($db, $businessId, (int) $tx['contact_id'], $amount);
    }

    $prefix = $tx['type'] === 'purchase_return' ? 'PR-PAY' : 'PP';
    $payRef = StockService::nextReference($db, $businessId, 'purchase_payment', $prefix);
    $accountId = AccountService::resolveAccountId($db, $businessId, $explicitAccountId, (int) $tx['location_id'], $method);

    $db->prepare(
        'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
         VALUES (:biz, :tx, :cid, :amt, :method, :aid, :ref, :paid_on, :note, :uid)'
    )->execute([
        ':biz'     => $businessId,
        ':tx'      => $txId,
        ':cid'     => (int) $tx['contact_id'],
        ':amt'     => $amount,
        ':method'  => $method !== '' ? $method : 'cash',
        ':aid'     => $accountId,
        ':ref'     => $payRef,
        ':paid_on' => $paidOn,
        ':note'    => $note,
        ':uid'     => $authUser['id'],
    ]);
    $payDir = AccountService::directionForTransactionType((string) $tx['type']);
    AccountService::recordPaymentEntry(
        $db, $businessId, $accountId, $txId, (int) $db->lastInsertId(), $amount,
        $method, $payDir, $paidOn,
        $note !== '' ? $note : (($tx['type'] === 'purchase_return' ? 'Purchase return refund ' : 'Purchase payment ') . ($tx['ref_no'] ?? $txId)),
        (int) $authUser['id']
    );

    $newPaid = $alreadyPaid + $amount;
    $newStatus = $newPaid >= $finalTotal - 0.01 ? 'paid' : ($newPaid > 0 ? 'partial' : 'due');

    $db->prepare('UPDATE transactions SET payment_status = :ps WHERE id = :id')->execute([
        ':ps' => $newStatus,
        ':id' => $txId,
    ]);

    return [
        'transaction_id' => $txId,
        'paid_amount'    => $newPaid,
        'due_amount'     => max(0.0, $finalTotal - $newPaid),
        'payment_status' => $newStatus,
    ];
});

Response::json($result);

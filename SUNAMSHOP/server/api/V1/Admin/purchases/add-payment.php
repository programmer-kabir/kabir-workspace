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
$paidOn = trim((string) ($input['paid_on'] ?? date('Y-m-d H:i:s')));
$note   = trim((string) ($input['note'] ?? ''));

if ($txId <= 0 || $amount <= 0) {
    Response::error('Valid transaction_id and positive amount are required.', 422);
}
if (strlen($paidOn) === 10) {
    $paidOn .= ' ' . date('H:i:s');
}

$result = Database::transaction(function (PDO $db) use ($businessId, $txId, $amount, $method, $paidOn, $note, $authUser): array {
    $txStmt = $db->prepare(
        'SELECT id, contact_id, type, ref_no, final_total
         FROM transactions
         WHERE id = :id AND business_id = :biz AND type IN ("purchase", "purchase_return")
         LIMIT 1 FOR UPDATE'
    );
    $txStmt->execute([':id' => $txId, ':biz' => $businessId]);
    $tx = $txStmt->fetch();
    if (!$tx) {
        Response::error('Purchase transaction not found.', 404);
    }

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

    $prefix = $tx['type'] === 'purchase_return' ? 'PR-PAY' : 'PP';
    $payRef = StockService::nextReference($db, $businessId, 'purchase_payment', $prefix);

    $db->prepare(
        'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, payment_ref_no, paid_on, note, created_by)
         VALUES (:biz, :tx, :cid, :amt, :method, :ref, :paid_on, :note, :uid)'
    )->execute([
        ':biz'     => $businessId,
        ':tx'      => $txId,
        ':cid'     => (int) $tx['contact_id'],
        ':amt'     => $amount,
        ':method'  => $method !== '' ? $method : 'cash',
        ':ref'     => $payRef,
        ':paid_on' => $paidOn,
        ':note'    => $note,
        ':uid'     => $authUser['id'],
    ]);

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

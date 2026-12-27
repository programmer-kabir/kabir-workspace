<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'PUT';
if ($method !== 'PUT' && $method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'expense.manage');

$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();
$id         = (int) ($_GET['id'] ?? $input['id'] ?? 0);

Database::transaction(function (PDO $db) use ($id, $businessId, $authUser, $input): void {
    $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "expense" LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $exp = $stmt->fetch();
    if (!$exp) {
        Response::error('Expense not found.', 404);
    }
    BusinessRules::enforceLocationAccess($authUser, (int) $exp['location_id']);
    BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $exp['transaction_date']);

    if (!empty($input['add_payment'])) {
        $amt = max(0.0, (float) ($input['amount'] ?? 0));
        if ($amt <= 0) {
            Response::error('Payment amount must be greater than 0.', 422);
        }
        $methodName = trim((string) ($input['method'] ?? 'cash'));
        $paidOn     = BusinessRules::normalizeDateTime((string) ($input['paid_on'] ?? ''));
        $accountId  = AccountService::resolveAccountId(
            $db,
            $businessId,
            !empty($input['account_id']) ? (int) $input['account_id'] : null,
            (int) $exp['location_id'],
            $methodName
        );
        $db->prepare(
            'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
             VALUES (:biz, :tx, :cid, :amt, :method, :aid, :ref, :paid_on, :note, :uid)'
        )->execute([
            ':biz'     => $businessId,
            ':tx'      => $id,
            ':cid'     => $exp['contact_id'],
            ':amt'     => $amt,
            ':method'  => $methodName,
            ':aid'     => $accountId,
            ':ref'     => StockService::nextReference($db, $businessId, 'expenses', 'EP'),
            ':paid_on' => $paidOn,
            ':note'    => trim((string) ($input['note'] ?? '')),
            ':uid'     => $authUser['id'],
        ]);
        AccountService::recordPaymentEntry(
            $db, $businessId, $accountId, $id, (int) $db->lastInsertId(), $amt,
            $methodName, 'debit', $paidOn,
            trim((string) ($input['note'] ?? '')) !== '' ? trim((string) ($input['note'] ?? '')) : ('Expense payment ' . ($exp['ref_no'] ?? $id)),
            (int) $authUser['id']
        );

        SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], $id, $amt, $methodName, 'expense');
    } else {
        $db->prepare(
            'UPDATE transactions SET additional_notes = :notes WHERE id = :id'
        )->execute([
            ':notes' => trim((string) ($input['additional_notes'] ?? $exp['additional_notes'] ?? '')),
            ':id'    => $id,
        ]);
    }

    $sumStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx');
    $sumStmt->execute([':tx' => $id]);
    $paid = (float) $sumStmt->fetchColumn();
    $pStatus = $paid >= ((float) $exp['final_total'] - 0.009) ? 'paid' : ($paid > 0 ? 'partial' : 'due');
    $db->prepare('UPDATE transactions SET payment_status = :ps WHERE id = :id')
       ->execute([':ps' => $pStatus, ':id' => $id]);
});

Response::json(['message' => 'Expense updated.']);

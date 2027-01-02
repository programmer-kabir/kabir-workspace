<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['cash_register.close', 'pos.create']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$userId     = (int) $authUser['id'];
$input      = Response::requestJson();

$open = SalesService::getOpenRegister($pdo, $businessId, $userId);
if (!$open) {
    Response::error('No open cash register found.', 404);
}

$closingAmount = isset($input['closing_amount']) && $input['closing_amount'] !== ''
    ? (float) $input['closing_amount']
    : (float) ($open['expected_cash'] ?? 0);
$closingNote = trim((string) ($input['closing_note'] ?? ''));

Database::transaction(function (PDO $db) use ($open, $closingAmount, $closingNote, $businessId, $userId): void {
    $db->prepare(
        'UPDATE cash_registers
         SET status = "close", closing_amount = :amt, closed_at = NOW(), closing_note = :note
         WHERE id = :id'
    )->execute([
        ':amt'  => $closingAmount,
        ':note' => $closingNote !== '' ? $closingNote : null,
        ':id'   => $open['id'],
    ]);

    $db->prepare(
        'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
         VALUES (:biz, :uid, :subj, :sid, "register_closed", :desc)'
    )->execute([
        ':biz'  => $businessId,
        ':uid'  => $userId,
        ':subj' => 'App\\CashRegister',
        ':sid'  => $open['id'],
        ':desc' => "Closed Cash Register #{$open['id']} with closing amount {$closingAmount}",
    ]);
});

Response::json([
    'message'        => 'Cash register closed successfully.',
    'closed_id'      => (int) $open['id'],
    'closing_amount' => $closingAmount,
]);

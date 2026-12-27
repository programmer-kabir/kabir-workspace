<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'expense.manage');

$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

Database::transaction(function (PDO $db) use ($id, $businessId, $authUser): void {
    $chk = $db->prepare('SELECT id, location_id, transaction_date FROM transactions WHERE id = :id AND business_id = :biz AND type = "expense" LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    $exp = $chk->fetch();
    if (!$exp) {
        Response::error('Expense not found.', 404);
    }
    BusinessRules::enforceLocationAccess($authUser, (int) $exp['location_id']);
    BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $exp['transaction_date']);

    AccountService::deleteEntriesForTransaction($db, $businessId, $id);
    $db->prepare('DELETE FROM cash_register_transactions WHERE transaction_id = :tx AND transaction_type = "expense"')
       ->execute([':tx' => $id]);
    $db->prepare('DELETE FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz')
       ->execute([':tx' => $id, ':biz' => $businessId]);
    $db->prepare('DELETE FROM transactions WHERE id = :id')
       ->execute([':id' => $id]);
});

Response::json(['message' => 'Expense deleted successfully.']);

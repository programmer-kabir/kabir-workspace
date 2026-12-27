<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'purchase.delete');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

Database::transaction(function (PDO $db) use ($id, $businessId, $authUser): void {
    $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "purchase" LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $tx = $stmt->fetch();
    if (!$tx) {
        Response::error('Purchase not found.', 404);
    }
    BusinessRules::enforceLocationAccess($authUser, (int) $tx['location_id']);
    BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $tx['transaction_date']);

    if ($tx['status'] === 'received') {
        $lines = $db->prepare('SELECT product_id, variation_id, quantity, quantity_sold, quantity_adjusted, quantity_returned FROM purchase_lines WHERE transaction_id = :tx');
        $lines->execute([':tx' => $id]);
        foreach ($lines->fetchAll() as $l) {
            if ((float) $l['quantity_sold'] > 0 || (float) $l['quantity_adjusted'] > 0 || (float) $l['quantity_returned'] > 0) {
                throw new RuntimeException('Cannot delete purchase: some stock from this purchase has already been sold, adjusted, or returned.');
            }
            StockService::adjustLocationStock(
                $db,
                (int) $l['product_id'],
                (int) $l['variation_id'],
                (int) $tx['location_id'],
                -(float) $l['quantity'],
                true
            );
        }
    }

    AccountService::deleteEntriesForTransaction($db, $businessId, $id);
    $db->prepare('DELETE FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz')
       ->execute([':tx' => $id, ':biz' => $businessId]);
    $db->prepare('DELETE FROM transactions WHERE id = :id AND business_id = :biz')
       ->execute([':id' => $id, ':biz' => $businessId]);
});

Response::json(['message' => 'Purchase deleted successfully.']);

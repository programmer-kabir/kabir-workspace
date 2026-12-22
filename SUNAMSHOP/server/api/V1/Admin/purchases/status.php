<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' && ($_SERVER['REQUEST_METHOD'] ?? '') !== 'PUT') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'purchase.update');

$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();
$id         = (int) ($_GET['id'] ?? $input['id'] ?? 0);
$newStatus  = (string) ($input['status'] ?? '');

if (!in_array($newStatus, ['received', 'pending', 'ordered'], true)) {
    Response::error('Invalid purchase status.', 422);
}

Database::transaction(function (PDO $db) use ($id, $businessId, $newStatus, $authUser): void {
    $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "purchase" LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $tx = $stmt->fetch();
    if (!$tx) {
        Response::error('Purchase not found.', 404);
    }
    BusinessRules::enforceLocationAccess($authUser, (int) $tx['location_id']);
    BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $tx['transaction_date']);

    $oldStatus = $tx['status'];
    if ($oldStatus === $newStatus) {
        return;
    }

    $lines = $db->prepare('SELECT product_id, variation_id, quantity, quantity_sold, quantity_adjusted, quantity_returned FROM purchase_lines WHERE transaction_id = :tx');
    $lines->execute([':tx' => $id]);

    if ($oldStatus !== 'received' && $newStatus === 'received') {
        foreach ($lines->fetchAll() as $l) {
            StockService::adjustLocationStock(
                $db,
                (int) $l['product_id'],
                (int) $l['variation_id'],
                (int) $tx['location_id'],
                (float) $l['quantity'],
                false
            );
        }
    } elseif ($oldStatus === 'received' && $newStatus !== 'received') {
        foreach ($lines->fetchAll() as $l) {
            if ((float) $l['quantity_sold'] > 0 || (float) $l['quantity_adjusted'] > 0 || (float) $l['quantity_returned'] > 0) {
                throw new RuntimeException('Cannot revert received purchase after stock has been sold, adjusted, or returned.');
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

    $db->prepare('UPDATE transactions SET status = :s WHERE id = :id')
       ->execute([':s' => $newStatus, ':id' => $id]);
});

Response::json(['message' => 'Purchase status updated.', 'status' => $newStatus]);

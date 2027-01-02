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

if (!in_array($newStatus, ['pending', 'in_transit', 'completed'], true)) {
    Response::error('Invalid transfer status.', 422);
}

Database::transaction(function (PDO $db) use ($id, $businessId, $newStatus): void {
    $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "stock_transfer" AND transfer_parent_id IS NULL LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $outTx = $stmt->fetch();
    if (!$outTx) {
        Response::error('Stock transfer not found.', 404);
    }

    $inStmt = $db->prepare('SELECT * FROM transactions WHERE transfer_parent_id = :pid AND type = "stock_transfer" LIMIT 1 FOR UPDATE');
    $inStmt->execute([':pid' => $id]);
    $inTx = $inStmt->fetch();

    $oldStatus = $outTx['status'];
    if ($oldStatus === $newStatus) {
        return;
    }

    $lines = $db->prepare('SELECT product_id, variation_id, quantity FROM purchase_lines WHERE transaction_id = :tx');
    $lines->execute([':tx' => $id]);

    if ($oldStatus !== 'completed' && $newStatus === 'completed' && $inTx) {
        foreach ($lines->fetchAll() as $l) {
            StockService::adjustLocationStock($db, (int) $l['product_id'], (int) $l['variation_id'], (int) $outTx['location_id'], -(float) $l['quantity'], true);
            StockService::adjustLocationStock($db, (int) $l['product_id'], (int) $l['variation_id'], (int) $inTx['location_id'], (float) $l['quantity'], false);
        }
    } elseif ($oldStatus === 'completed' && $newStatus !== 'completed' && $inTx) {
        foreach ($lines->fetchAll() as $l) {
            StockService::adjustLocationStock($db, (int) $l['product_id'], (int) $l['variation_id'], (int) $inTx['location_id'], -(float) $l['quantity'], true);
            StockService::adjustLocationStock($db, (int) $l['product_id'], (int) $l['variation_id'], (int) $outTx['location_id'], (float) $l['quantity'], false);
        }
    }

    $db->prepare('UPDATE transactions SET status = :s WHERE id = :id OR transfer_parent_id = :pid')
       ->execute([':s' => $newStatus, ':id' => $id, ':pid' => $id]);
});

Response::json(['message' => 'Transfer status updated.', 'status' => $newStatus]);

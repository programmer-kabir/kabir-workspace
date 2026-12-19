<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['sell.delete', 'pos.delete']);

$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

Database::transaction(function (PDO $db) use ($id, $businessId, $authUser): void {
    $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "sell" LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $sale = $stmt->fetch();
    if (!$sale) {
        Response::error('Sale not found.', 404);
    }
    BusinessRules::enforceLocationAccess($authUser, (int) $sale['location_id']);
    BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $sale['transaction_date']);

    $retChk = $db->prepare('SELECT COUNT(*) FROM transactions WHERE return_parent_id = :id AND type = "sell_return"');
    $retChk->execute([':id' => $id]);
    if ((int) $retChk->fetchColumn() > 0) {
        throw new RuntimeException('Cannot delete a sale that already has sell returns.');
    }

    if ($sale['status'] === 'final') {
        $lines = $db->prepare(
            'SELECT tsl.product_id, tsl.variation_id, (tsl.quantity - tsl.quantity_returned) AS net_qty, p.enable_stock
             FROM transaction_sell_lines tsl
             INNER JOIN products p ON p.id = tsl.product_id
             WHERE tsl.transaction_id = :tx'
        );
        $lines->execute([':tx' => $id]);
        foreach ($lines->fetchAll() as $l) {
            if ((int) $l['enable_stock'] === 1 && (float) $l['net_qty'] > 0) {
                StockService::adjustLocationStock(
                    $db,
                    (int) $l['product_id'],
                    (int) $l['variation_id'],
                    (int) $sale['location_id'],
                    (float) $l['net_qty'],
                    false
                );
                StockService::releaseFifoLines(
                    $db,
                    $businessId,
                    (int) $sale['location_id'],
                    (int) $l['variation_id'],
                    (float) $l['net_qty'],
                    'quantity_sold'
                );
            }
        }
    }

    $db->prepare('DELETE FROM cash_register_transactions WHERE transaction_id = :tx AND transaction_type = "sell"')
       ->execute([':tx' => $id]);
    $db->prepare('DELETE FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz')
       ->execute([':tx' => $id, ':biz' => $businessId]);
    $db->prepare('DELETE FROM transactions WHERE id = :id')
       ->execute([':id' => $id]);

    $db->prepare(
        'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
         VALUES (:biz, :uid, :subj, :sid, "sale_deleted", :desc)'
    )->execute([
        ':biz'  => $businessId,
        ':uid'  => $authUser['id'],
        ':subj' => 'App\\Transaction',
        ':sid'  => $id,
        ':desc' => 'Deleted sale ' . ($sale['invoice_no'] ?? $sale['ref_no'] ?? $id),
    ]);
});

Response::json(['message' => 'Sale deleted successfully.']);

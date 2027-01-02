<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'product.delete');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

try {
    $result = Database::transaction(function (PDO $db) use ($businessId): array {
        // Delete linked cash_ledger & account ledger rows BEFORE removing payments/transactions
        if (class_exists('CashLedgerService') && CashLedgerService::tablesReady($db)) {
            $db->prepare(
                "DELETE cl FROM cash_ledger cl
                 LEFT JOIN transactions t ON t.id = cl.transaction_id
                 LEFT JOIN transaction_payments tp ON tp.id = cl.transaction_payment_id
                 LEFT JOIN transactions t2 ON t2.id = tp.transaction_id
                 WHERE cl.business_id = :biz
                   AND (
                     (t.business_id = :biz2 AND t.type IN ('sell', 'purchase', 'sell_return', 'purchase_return', 'stock_adjustment', 'opening_stock', 'stock_transfer'))
                     OR (t2.business_id = :biz3 AND t2.type IN ('sell', 'purchase', 'sell_return', 'purchase_return', 'stock_adjustment', 'opening_stock', 'stock_transfer'))
                   )"
            )->execute([':biz' => $businessId, ':biz2' => $businessId, ':biz3' => $businessId]);
        }
        $db->prepare(
            "DELETE atx FROM account_transactions atx
             LEFT JOIN transactions t ON t.id = atx.transaction_id
             LEFT JOIN transaction_payments tp ON tp.id = atx.transaction_payment_id
             LEFT JOIN transactions t2 ON t2.id = tp.transaction_id
             WHERE atx.business_id = :biz
               AND (
                 (t.business_id = :biz2 AND t.type IN ('sell', 'purchase', 'sell_return', 'purchase_return', 'stock_adjustment', 'opening_stock', 'stock_transfer'))
                 OR (t2.business_id = :biz3 AND t2.type IN ('sell', 'purchase', 'sell_return', 'purchase_return', 'stock_adjustment', 'opening_stock', 'stock_transfer'))
               )"
        )->execute([':biz' => $businessId, ':biz2' => $businessId, ':biz3' => $businessId]);

        // Delete payments for product-related transactions (sales, purchases, returns, adjustments, opening stock, transfers)
        $db->prepare(
            "DELETE tp FROM transaction_payments tp
             INNER JOIN transactions t ON t.id = tp.transaction_id
             WHERE t.business_id = :biz
               AND t.type IN ('sell', 'purchase', 'sell_return', 'purchase_return', 'stock_adjustment', 'opening_stock', 'stock_transfer')"
        )->execute([':biz' => $businessId]);

        // Delete product-related transactions (cascades sell/purchase lines if FK exists)
        $db->prepare(
            "DELETE FROM transactions
             WHERE business_id = :biz
               AND type IN ('sell', 'purchase', 'sell_return', 'purchase_return', 'stock_adjustment', 'opening_stock', 'stock_transfer')"
        )->execute([':biz' => $businessId]);

        $bStmt = $db->prepare('SELECT id, brochure_path FROM products WHERE business_id = :biz');
        $bStmt->execute([':biz' => $businessId]);
        $prodRows = $bStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $db->prepare('DELETE FROM combo_product_items WHERE business_id = :biz')
            ->execute([':biz' => $businessId]);

        // Delete all products for this business
        $stmt = $db->prepare('DELETE FROM products WHERE business_id = :biz');
        $stmt->execute([':biz' => $businessId]);
        $deletedCount = $stmt->rowCount();

        return ['count' => $deletedCount, 'prodRows' => $prodRows];
    });

    // Clean up files only AFTER DB transaction commits successfully.
    foreach ($result['prodRows'] as $pr) {
        ImageService::deleteProductFolder((int) $pr['id']);
        if (!empty($pr['brochure_path'])) {
            ImageService::deleteRelativeFile((string) $pr['brochure_path']);
        }
    }
    $count = $result['count'];

    Response::json([
        'message'       => "Deleted {$count} product(s) and related orders/payments successfully.",
        'deleted_count' => $count,
    ]);
} catch (Throwable $e) {
    Response::error('Failed to delete all products: ' . $e->getMessage(), 500);
}

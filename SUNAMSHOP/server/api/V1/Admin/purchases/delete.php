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

    // Reverse paired PR-ADJ return-credit payments linked to this purchase's ref_no
    if (!empty($tx['ref_no'])) {
        $adjStmt = $db->prepare(
            "SELECT id, transaction_id FROM transaction_payments
             WHERE business_id = :biz AND contact_id = :cid AND method = 'return_credit'
               AND payment_ref_no LIKE 'PR-ADJ%' AND note = :note"
        );
        $adjStmt->execute([
            ':biz'  => $businessId,
            ':cid'  => (int) $tx['contact_id'],
            ':note' => 'Adjusted against ' . (string) $tx['ref_no'],
        ]);
        $adjRows = $adjStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        if (!empty($adjRows)) {
            $delAdj = $db->prepare('DELETE FROM transaction_payments WHERE id = :id AND business_id = :biz');
            $affectedRets = [];
            foreach ($adjRows as $ar) {
                $delAdj->execute([':id' => (int) $ar['id'], ':biz' => $businessId]);
                if (!empty($ar['transaction_id'])) {
                    $affectedRets[(int) $ar['transaction_id']] = true;
                }
            }
            $sumR = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz');
            $getR = $db->prepare('SELECT final_total FROM transactions WHERE id = :id AND business_id = :biz');
            $updR = $db->prepare('UPDATE transactions SET payment_status = :ps WHERE id = :id AND business_id = :biz');
            foreach (array_keys($affectedRets) as $retTxId) {
                $sumR->execute([':tx' => $retTxId, ':biz' => $businessId]);
                $paidR = (float) $sumR->fetchColumn();
                $getR->execute([':id' => $retTxId, ':biz' => $businessId]);
                $totR = (float) $getR->fetchColumn();
                $psR = $paidR >= ($totR - 0.01) && $totR > 0 ? 'paid' : ($paidR > 0 ? 'partial' : 'due');
                $updR->execute([':ps' => $psR, ':id' => $retTxId, ':biz' => $businessId]);
            }
        }
    }

    AccountService::deleteEntriesForTransaction($db, $businessId, $id);
    $db->prepare('DELETE FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz')
       ->execute([':tx' => $id, ':biz' => $businessId]);
    $db->prepare('DELETE FROM transactions WHERE id = :id AND business_id = :biz')
       ->execute([':id' => $id, ':biz' => $businessId]);
});

Response::json(['message' => 'Purchase deleted successfully.']);

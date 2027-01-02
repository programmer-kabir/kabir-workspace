<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requirePermission($authUser, 'purchase.view');

    $stmt = $pdo->prepare(
        'SELECT tout.id, tout.ref_no, tout.transaction_date, tout.status,
                tout.shipping_charges, tout.final_total, tout.additional_notes,
                bl_from.name AS from_location_name,
                bl_to.name AS to_location_name
         FROM transactions tout
         LEFT JOIN business_locations bl_from ON bl_from.id = tout.location_id
         LEFT JOIN transactions tin ON tin.transfer_parent_id = tout.id AND tin.type = "stock_transfer"
         LEFT JOIN business_locations bl_to ON bl_to.id = tin.location_id
         WHERE tout.business_id = :biz AND tout.type = "stock_transfer" AND tout.transfer_parent_id IS NULL
         ORDER BY tout.transaction_date DESC, tout.id DESC'
    );
    $stmt->execute([':biz' => $businessId]);

    $locStmt = $pdo->prepare('SELECT id, location_id, name FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC');
    $locStmt->execute([':biz' => $businessId]);

    Response::json([
        'transfers' => $stmt->fetchAll(),
        'locations' => $locStmt->fetchAll(),
    ]);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'purchase.delete');
    $id = (int) ($_GET['id'] ?? 0);

    Database::transaction(function (PDO $db) use ($id, $businessId): void {
        $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "stock_transfer" AND transfer_parent_id IS NULL LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $outTx = $stmt->fetch();
        if (!$outTx) {
            Response::error('Stock transfer not found.', 404);
        }

        $inStmt = $db->prepare('SELECT * FROM transactions WHERE transfer_parent_id = :pid AND type = "stock_transfer" LIMIT 1 FOR UPDATE');
        $inStmt->execute([':pid' => $id]);
        $inTx = $inStmt->fetch();

        if ($outTx['status'] === 'completed' && $inTx) {
            $lines = $db->prepare('SELECT product_id, variation_id, quantity FROM purchase_lines WHERE transaction_id = :tx');
            $lines->execute([':tx' => $id]);
            foreach ($lines->fetchAll() as $l) {
                StockService::adjustLocationStock($db, (int) $l['product_id'], (int) $l['variation_id'], (int) $inTx['location_id'], -(float) $l['quantity'], true);
                StockService::adjustLocationStock($db, (int) $l['product_id'], (int) $l['variation_id'], (int) $outTx['location_id'], (float) $l['quantity'], false);
            }
        }

        if ($inTx) {
            $db->prepare('DELETE FROM transactions WHERE id = :id')->execute([':id' => $inTx['id']]);
        }
        $db->prepare('DELETE FROM transactions WHERE id = :id')->execute([':id' => $id]);
    });

    Response::json(['message' => 'Stock transfer deleted.']);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requirePermission($authUser, 'purchase.view');

    $cNameExpr = UserModel::nameExpr('cu');
    $stmt = $pdo->prepare(
        "SELECT t.*,
                bl.name AS location_name,
                {$cNameExpr} AS supplier_name,
                pt.ref_no AS parent_purchase_ref,
                COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
         FROM transactions t
         LEFT JOIN business_locations bl ON bl.id = t.location_id
         LEFT JOIN contacts c ON c.id = t.contact_id
         LEFT JOIN users cu ON cu.id = c.user_id
         LEFT JOIN transactions pt ON pt.id = t.return_parent_id
         WHERE t.business_id = :biz AND t.type = \"purchase_return\"
         ORDER BY t.transaction_date DESC, t.id DESC"
    );
    $stmt->execute([':biz' => $businessId]);

    $returns = array_map(function (array $row): array {
        $row['due_amount'] = max(0, (float) $row['final_total'] - (float) $row['paid_amount']);
        return $row;
    }, $stmt->fetchAll());

    $locStmt = $pdo->prepare('SELECT id, location_id, name FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC');
    $locStmt->execute([':biz' => $businessId]);
    $supStmt = $pdo->prepare(
        "SELECT c.id, {$cNameExpr} AS name, c.supplier_business_name
         FROM contacts c
         INNER JOIN users cu ON cu.id = c.user_id
         WHERE c.business_id = :biz AND (c.type = \"supplier\" OR c.type = \"both\")
         ORDER BY {$cNameExpr} ASC"
    );
    $supStmt->execute([':biz' => $businessId]);

    Response::json([
        'returns'   => $returns,
        'locations' => $locStmt->fetchAll(),
        'suppliers' => $supStmt->fetchAll(),
    ]);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'purchase.delete');
    $id = (int) ($_GET['id'] ?? 0);

    Database::transaction(function (PDO $db) use ($id, $businessId): void {
        $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "purchase_return" LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $tx = $stmt->fetch();
        if (!$tx) {
            Response::error('Purchase return not found.', 404);
        }

        $lines = $db->prepare('SELECT product_id, variation_id, quantity FROM purchase_lines WHERE transaction_id = :tx');
        $lines->execute([':tx' => $id]);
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

        $db->prepare('DELETE FROM transactions WHERE id = :id')->execute([':id' => $id]);
    });

    Response::json(['message' => 'Purchase return deleted.']);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requirePermission($authUser, 'purchase.view');

    $locationId = isset($_GET['location_id']) && $_GET['location_id'] !== '' ? (int) $_GET['location_id'] : 0;
    $startDate  = trim((string) ($_GET['start_date'] ?? ''));
    $endDate    = trim((string) ($_GET['end_date'] ?? ''));

    $sql = 'SELECT t.*,
                   bl.name AS location_name,
                   u.first_name AS added_by_name,
                   COALESCE((SELECT SUM(sal.quantity) FROM stock_adjustment_lines sal WHERE sal.transaction_id = t.id), 0) AS total_qty,
                   (SELECT GROUP_CONCAT(CONCAT(p.name, " (", ROUND(sal2.quantity, 2), ")") SEPARATOR ", ")
                    FROM stock_adjustment_lines sal2
                    INNER JOIN products p ON p.id = sal2.product_id
                    WHERE sal2.transaction_id = t.id) AS details_text
            FROM transactions t
            LEFT JOIN business_locations bl ON bl.id = t.location_id
            LEFT JOIN users u ON u.id = t.created_by
            WHERE t.business_id = :biz AND t.type = "stock_adjustment"';

    $params = [':biz' => $businessId];
    if ($locationId > 0) {
        $sql .= ' AND t.location_id = :lid';
        $params[':lid'] = $locationId;
    }
    $sql .= BusinessRules::locationFilterSql($authUser, 't.location_id', $params, 'saloc');
    if ($startDate !== '') {
        $sql .= ' AND DATE(t.transaction_date) >= :sd';
        $params[':sd'] = $startDate;
    }
    if ($endDate !== '') {
        $sql .= ' AND DATE(t.transaction_date) <= :ed';
        $params[':ed'] = $endDate;
    }

    $sql .= ' ORDER BY t.transaction_date DESC, t.id DESC';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $locParams = [':biz' => $businessId];
    $locMetaSql = BusinessRules::locationFilterSql($authUser, 'id', $locParams, 'mloc');
    $locStmt = $pdo->prepare("SELECT id, location_id, name FROM business_locations WHERE business_id = :biz AND is_active = 1{$locMetaSql} ORDER BY id ASC");
    $locStmt->execute($locParams);

    Response::json([
        'adjustments' => $stmt->fetchAll(),
        'locations'   => $locStmt->fetchAll(),
    ]);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'purchase.delete');
    $id = (int) ($_GET['id'] ?? 0);

    Database::transaction(function (PDO $db) use ($id, $businessId, $authUser): void {
        $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "stock_adjustment" LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $tx = $stmt->fetch();
        if (!$tx) {
            Response::error('Stock adjustment not found.', 404);
        }

        BusinessRules::enforceLocationAccess($authUser, (int) $tx['location_id']);
        BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $tx['transaction_date']);

        $lines = $db->prepare('SELECT product_id, variation_id, quantity FROM stock_adjustment_lines WHERE transaction_id = :tx');
        $lines->execute([':tx' => $id]);

        $isIncrease = ($tx['sub_type'] ?? 'decrease') === 'increase';
        $deltaSign = $isIncrease ? -1 : 1;
        foreach ($lines->fetchAll() as $l) {
            if (!$isIncrease) {
                StockService::releaseFifoLines(
                    $db,
                    $businessId,
                    (int) $tx['location_id'],
                    (int) $l['variation_id'],
                    (float) $l['quantity'],
                    'quantity_adjusted'
                );
            }
            StockService::adjustLocationStock(
                $db,
                (int) $l['product_id'],
                (int) $l['variation_id'],
                (int) $tx['location_id'],
                $deltaSign * (float) $l['quantity'],
                $deltaSign < 0
            );
        }

        $db->prepare('DELETE FROM transactions WHERE id = :id AND business_id = :biz')->execute([':id' => $id, ':biz' => $businessId]);
    });

    Response::json(['message' => 'Stock adjustment deleted.']);
}

Response::error('Method not allowed.', 405);

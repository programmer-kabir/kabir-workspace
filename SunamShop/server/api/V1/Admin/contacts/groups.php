<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requirePermission($authUser, 'customer.view');
    $stmt = $pdo->prepare(
        'SELECT cg.*, spg.name AS selling_price_group_name
         FROM customer_groups cg
         LEFT JOIN selling_price_groups spg ON spg.id = cg.selling_price_group_id
         WHERE cg.business_id = :biz
         ORDER BY cg.id ASC'
    );
    $stmt->execute([':biz' => $businessId]);

    $spgs = $pdo->prepare('SELECT id, name FROM selling_price_groups WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC');
    $spgs->execute([':biz' => $businessId]);

    Response::json([
        'groups'               => $stmt->fetchAll(),
        'selling_price_groups' => $spgs->fetchAll(),
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($authUser, 'customer.create');
    $input = Response::requestJson();
    $name  = trim((string) ($input['name'] ?? ''));
    if ($name === '') {
        Response::error('Customer group name is required.', 422);
    }

    $calcType = ($input['price_calculation_type'] ?? 'percentage') === 'selling_price_group'
        ? 'selling_price_group' : 'percentage';

    $pdo->prepare(
        'INSERT INTO customer_groups (business_id, name, amount, price_calculation_type, selling_price_group_id)
         VALUES (:biz, :name, :amt, :ctype, :spg)'
    )->execute([
        ':biz'   => $businessId,
        ':name'  => $name,
        ':amt'   => (float) ($input['amount'] ?? 0),
        ':ctype' => $calcType,
        ':spg'   => $calcType === 'selling_price_group' && !empty($input['selling_price_group_id'])
            ? (int) $input['selling_price_group_id'] : null,
    ]);

    Response::json(['id' => (int) $pdo->lastInsertId()], 201);
}

if ($method === 'PUT') {
    PermissionMiddleware::requirePermission($authUser, 'customer.update');
    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name  = trim((string) ($input['name'] ?? ''));
    if ($id <= 0 || $name === '') {
        Response::error('ID and name are required.', 422);
    }

    $calcType = ($input['price_calculation_type'] ?? 'percentage') === 'selling_price_group'
        ? 'selling_price_group' : 'percentage';

    $pdo->prepare(
        'UPDATE customer_groups
         SET name = :name, amount = :amt, price_calculation_type = :ctype, selling_price_group_id = :spg
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':name'  => $name,
        ':amt'   => (float) ($input['amount'] ?? 0),
        ':ctype' => $calcType,
        ':spg'   => $calcType === 'selling_price_group' && !empty($input['selling_price_group_id'])
            ? (int) $input['selling_price_group_id'] : null,
        ':id'    => $id,
        ':biz'   => $businessId,
    ]);

    Response::json(['message' => 'Customer group updated.']);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'customer.delete');
    $id = (int) ($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM customer_groups WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Customer group deleted.']);
}

Response::error('Method not allowed.', 405);

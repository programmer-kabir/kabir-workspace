<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requireAnyPermission($authUser, ['expense.manage', 'report.view']);

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT ec.*, p.name AS parent_name
         FROM expense_categories ec
         LEFT JOIN expense_categories p ON p.id = ec.parent_id
         WHERE ec.business_id = :biz
         ORDER BY ec.parent_id ASC, ec.id ASC'
    );
    $stmt->execute([':biz' => $businessId]);
    $all = $stmt->fetchAll();

    $parents = array_values(array_filter($all, fn (array $r) => (int) $r['parent_id'] === 0));
    $subs    = array_values(array_filter($all, fn (array $r) => (int) $r['parent_id'] > 0));

    Response::json([
        'categories'     => $all,
        'parents'        => $parents,
        'sub_categories' => $subs,
    ]);
}

if ($method === 'POST') {
    $input    = Response::requestJson();
    $name     = trim((string) ($input['name'] ?? ''));
    $code     = trim((string) ($input['code'] ?? ''));
    $parentId = !empty($input['is_sub_category']) && !empty($input['parent_id'])
        ? (int) $input['parent_id']
        : (int) ($input['parent_id'] ?? 0);

    if ($name === '') {
        Response::error('Expense category name is required.', 422);
    }

    $pdo->prepare(
        'INSERT INTO expense_categories (business_id, name, code, parent_id)
         VALUES (:biz, :name, :code, :pid)'
    )->execute([
        ':biz'  => $businessId,
        ':name' => $name,
        ':code' => $code !== '' ? $code : null,
        ':pid'  => $parentId,
    ]);

    Response::json(['id' => (int) $pdo->lastInsertId()], 201);
}

if ($method === 'PUT') {
    $input    = Response::requestJson();
    $id       = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name     = trim((string) ($input['name'] ?? ''));
    $code     = trim((string) ($input['code'] ?? ''));
    $parentId = !empty($input['is_sub_category']) && !empty($input['parent_id'])
        ? (int) $input['parent_id']
        : (int) ($input['parent_id'] ?? 0);

    if ($id <= 0 || $name === '') {
        Response::error('Category ID and name are required.', 422);
    }

    $pdo->prepare(
        'UPDATE expense_categories SET name = :name, code = :code, parent_id = :pid
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':name' => $name,
        ':code' => $code !== '' ? $code : null,
        ':pid'  => $parentId === $id ? 0 : $parentId,
        ':id'   => $id,
        ':biz'  => $businessId,
    ]);

    Response::json(['message' => 'Expense category updated.']);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM expense_categories WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Expense category deleted.']);
}

Response::error('Method not allowed.', 405);

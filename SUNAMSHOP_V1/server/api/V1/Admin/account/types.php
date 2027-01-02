<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage']);
    $stmt = $pdo->prepare(
        'SELECT aty.*, p.name AS parent_name,
                (SELECT COUNT(*) FROM payment_accounts pa WHERE pa.account_type_id = aty.id AND pa.business_id = aty.business_id) AS accounts_count
         FROM account_types aty
         LEFT JOIN account_types p ON p.id = aty.parent_account_type_id AND p.business_id = aty.business_id
         WHERE aty.business_id = :biz
         ORDER BY COALESCE(aty.parent_account_type_id, aty.id) ASC, (aty.parent_account_type_id IS NOT NULL) ASC, aty.name ASC'
    );
    $stmt->execute([':biz' => $businessId]);
    Response::json(['account_types' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
}

PermissionMiddleware::requirePermission($authUser, 'account.manage');
$input = Response::requestJson();

if ($method === 'POST') {
    $name     = trim((string) ($input['name'] ?? ''));
    $parentId = !empty($input['parent_account_type_id']) ? (int) $input['parent_account_type_id'] : null;

    if ($name === '') {
        Response::error('Account type name is required.', 422);
    }
    if (mb_strlen($name) > 150) {
        Response::error('Account type name must be 150 characters or fewer.', 422);
    }
    if ($parentId !== null) {
        $pChk = $pdo->prepare('SELECT id FROM account_types WHERE id = :id AND business_id = :biz LIMIT 1');
        $pChk->execute([':id' => $parentId, ':biz' => $businessId]);
        if (!$pChk->fetchColumn()) {
            Response::error('Invalid parent account type.', 422);
        }
    }

    $pdo->prepare(
        'INSERT INTO account_types (business_id, name, parent_account_type_id) VALUES (:biz, :name, :pid)'
    )->execute([':biz' => $businessId, ':name' => $name, ':pid' => $parentId]);

    Response::json(['id' => (int) $pdo->lastInsertId(), 'name' => $name], 201);
}

if ($method === 'PUT') {
    $id       = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name     = trim((string) ($input['name'] ?? ''));
    $parentId = array_key_exists('parent_account_type_id', $input)
        ? (!empty($input['parent_account_type_id']) ? (int) $input['parent_account_type_id'] : null)
        : false;

    $chk = $pdo->prepare('SELECT * FROM account_types WHERE id = :id AND business_id = :biz LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    $existing = $chk->fetch(PDO::FETCH_ASSOC);
    if (!$existing) {
        Response::error('Account type not found.', 404);
    }

    $nextName   = $name !== '' ? $name : (string) $existing['name'];
    $nextParent = $parentId === false ? ($existing['parent_account_type_id'] ? (int) $existing['parent_account_type_id'] : null) : $parentId;
    if ($nextParent !== null) {
        if ($nextParent === $id) {
            Response::error('Account type cannot be its own parent.', 422);
        }
        $pChk = $pdo->prepare('SELECT id FROM account_types WHERE id = :id AND business_id = :biz LIMIT 1');
        $pChk->execute([':id' => $nextParent, ':biz' => $businessId]);
        if (!$pChk->fetchColumn()) {
            Response::error('Invalid parent account type.', 422);
        }
    }

    $pdo->prepare(
        'UPDATE account_types SET name = :name, parent_account_type_id = :pid WHERE id = :id AND business_id = :biz'
    )->execute([':name' => $nextName, ':pid' => $nextParent, ':id' => $id, ':biz' => $businessId]);

    Response::json(['message' => 'Account type updated.']);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $chk = $pdo->prepare('SELECT id FROM account_types WHERE id = :id AND business_id = :biz LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    if (!$chk->fetchColumn()) {
        Response::error('Account type not found.', 404);
    }

    $childChk = $pdo->prepare('SELECT COUNT(*) FROM account_types WHERE business_id = :biz AND parent_account_type_id = :id');
    $childChk->execute([':biz' => $businessId, ':id' => $id]);
    if ((int) $childChk->fetchColumn() > 0) {
        Response::error('Cannot delete account type that has sub-types.', 422);
    }

    $useChk = $pdo->prepare('SELECT COUNT(*) FROM payment_accounts WHERE business_id = :biz AND account_type_id = :id');
    $useChk->execute([':biz' => $businessId, ':id' => $id]);
    if ((int) $useChk->fetchColumn() > 0) {
        Response::error('Cannot delete account type currently assigned to payment accounts.', 422);
    }

    $pdo->prepare('DELETE FROM account_types WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Account type deleted.']);
}

Response::error('Method not allowed.', 405);

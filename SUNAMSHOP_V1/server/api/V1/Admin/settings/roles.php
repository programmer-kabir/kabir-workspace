<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requirePermission($authUser, 'role.view');

    // Ensure dedicated Company Agreement & Payment Accounts permissions exist in the matrix (idempotent)
    $ensurePerms = [
        ['agreement.view', 'Investors', 'View & Download Company Agreement'],
        ['agreement.manage', 'Investors', 'Upload / Replace Company Agreement'],
        ['account.view', 'Payment Accounts', 'View Payment Accounts, Balance Sheet & Cash Flow'],
        ['account.manage', 'Payment Accounts', 'Manage Payment Accounts, Deposits & Transfers'],
    ];
    $insPerm = $pdo->prepare('INSERT IGNORE INTO permissions (name, group_name, label) VALUES (:n, :g, :l)');
    foreach ($ensurePerms as [$pName, $pGroup, $pLabel]) {
        $insPerm->execute([':n' => $pName, ':g' => $pGroup, ':l' => $pLabel]);
    }

    $permsStmt = $pdo->query('SELECT id, name, group_name, label FROM permissions ORDER BY id ASC');
    $allPermissions = $permsStmt->fetchAll();

    $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
    if ($id > 0) {
        $stmt = $pdo->prepare('SELECT * FROM roles WHERE id = :id AND business_id = :biz LIMIT 1');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $role = $stmt->fetch();
        if (!$role) {
            Response::error('Role not found.', 404);
        }

        $rpStmt = $pdo->prepare('SELECT permission_id FROM role_has_permissions WHERE role_id = :id');
        $rpStmt->execute([':id' => $id]);
        $role['permission_ids'] = array_map('intval', array_column($rpStmt->fetchAll(), 'permission_id'));

        Response::json([
            'role'        => $role,
            'permissions' => $allPermissions,
        ]);
    }

    $stmt = $pdo->prepare(
        'SELECT r.*, COUNT(rhp.permission_id) AS permissions_count
         FROM roles r
         LEFT JOIN role_has_permissions rhp ON rhp.role_id = r.id
         WHERE r.business_id = :biz
         GROUP BY r.id
         ORDER BY r.id ASC'
    );
    $stmt->execute([':biz' => $businessId]);

    Response::json([
        'roles'       => $stmt->fetchAll(),
        'permissions' => $allPermissions,
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($authUser, 'role.create');
    $input = Response::requestJson();

    $displayName   = trim((string) ($input['display_name'] ?? ''));
    $permissionIds = array_values(array_unique(array_filter(array_map('intval', (array) ($input['permission_ids'] ?? [])), static fn(int $pid): bool => $pid > 0)));
    if (!empty($permissionIds)) {
        $ph = implode(',', array_fill(0, count($permissionIds), '?'));
        $pChk = $pdo->prepare("SELECT id FROM permissions WHERE id IN ({$ph})");
        $pChk->execute($permissionIds);
        $validPids = array_map('intval', $pChk->fetchAll(PDO::FETCH_COLUMN) ?: []);
        if (count($validPids) !== count($permissionIds)) {
            Response::error('One or more selected permissions are invalid.', 422);
        }
    }

    if ($displayName === '') {
        Response::error('Role name is required.', 422);
    }

    $slug = strtolower(trim((string) preg_replace('/[^a-zA-Z0-9]+/', '_', $displayName), '_'));
    if ($slug === '') {
        $slug = 'role_' . time();
    }

    $dup = $pdo->prepare('SELECT id FROM roles WHERE business_id = :biz AND (name = :n OR display_name = :d) LIMIT 1');
    $dup->execute([':biz' => $businessId, ':n' => $slug, ':d' => $displayName]);
    if ($dup->fetch()) {
        Response::error('A role with this name already exists.', 422);
    }

    $roleId = Database::transaction(function (PDO $db) use ($businessId, $slug, $displayName, $permissionIds): int {
        $db->prepare('INSERT INTO roles (business_id, name, display_name, is_system) VALUES (:biz, :name, :display, 0)')
           ->execute([':biz' => $businessId, ':name' => $slug, ':display' => $displayName]);
        $newId = (int) $db->lastInsertId();

        if (!empty($permissionIds)) {
            $ins = $db->prepare('INSERT IGNORE INTO role_has_permissions (role_id, permission_id) VALUES (:rid, :pid)');
            foreach ($permissionIds as $pid) {
                if ($pid > 0) {
                    $ins->execute([':rid' => $newId, ':pid' => $pid]);
                }
            }
        }
        return $newId;
    });

    Response::json(['id' => $roleId, 'display_name' => $displayName], 201);
}

if ($method === 'PUT') {
    PermissionMiddleware::requirePermission($authUser, 'role.update');
    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);

    $stmt = $pdo->prepare('SELECT * FROM roles WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $role = $stmt->fetch();

    if (!$role) {
        Response::error('Role not found.', 404);
    }
    if ((int) $role['is_system'] === 1) {
        Response::error('System Admin role cannot be modified.', 403);
    }

    $displayName   = trim((string) ($input['display_name'] ?? $role['display_name']));
    $permissionIds = array_values(array_unique(array_filter(array_map('intval', (array) ($input['permission_ids'] ?? [])), static fn(int $pid): bool => $pid > 0)));

    if ($displayName === '') {
        Response::error('Role name is required.', 422);
    }

    $dupPut = $pdo->prepare('SELECT id FROM roles WHERE business_id = :biz AND display_name = :d AND id <> :id LIMIT 1');
    $dupPut->execute([':biz' => $businessId, ':d' => $displayName, ':id' => $id]);
    if ($dupPut->fetchColumn()) {
        Response::error('Another role with this name already exists.', 422);
    }

    if (!empty($permissionIds)) {
        $ph = implode(',', array_fill(0, count($permissionIds), '?'));
        $pChk = $pdo->prepare("SELECT id FROM permissions WHERE id IN ({$ph})");
        $pChk->execute($permissionIds);
        $validPids = array_map('intval', $pChk->fetchAll(PDO::FETCH_COLUMN) ?: []);
        if (count($validPids) !== count($permissionIds)) {
            Response::error('One or more selected permissions are invalid.', 422);
        }
    }

    Database::transaction(function (PDO $db) use ($id, $businessId, $displayName, $permissionIds): void {
        $db->prepare('UPDATE roles SET display_name = :d WHERE id = :id AND business_id = :biz')
           ->execute([':d' => $displayName, ':id' => $id, ':biz' => $businessId]);

        $db->prepare('DELETE FROM role_has_permissions WHERE role_id = :id')
           ->execute([':id' => $id]);

        if (!empty($permissionIds)) {
            $ins = $db->prepare('INSERT IGNORE INTO role_has_permissions (role_id, permission_id) VALUES (:rid, :pid)');
            foreach ($permissionIds as $pid) {
                if ($pid > 0) {
                    $ins->execute([':rid' => $id, ':pid' => $pid]);
                }
            }
        }
    });

    Response::json(['message' => 'Role updated successfully.']);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'role.delete');
    $id = (int) ($_GET['id'] ?? 0);

    $stmt = $pdo->prepare('SELECT * FROM roles WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $role = $stmt->fetch();

    if (!$role) {
        Response::error('Role not found.', 404);
    }
    if ((int) $role['is_system'] === 1) {
        Response::error('System Admin role cannot be deleted.', 403);
    }

    $inUse = $pdo->prepare('SELECT COUNT(*) FROM user_roles WHERE role_id = :id');
    $inUse->execute([':id' => $id]);
    if ((int) $inUse->fetchColumn() > 0) {
        Response::error('Cannot delete a role currently assigned to users.', 422);
    }

    $pdo->prepare('DELETE FROM roles WHERE id = :id AND business_id = :biz')->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Role deleted successfully.']);
}

Response::error('Method not allowed.', 405);

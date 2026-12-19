<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requireAnyPermission($authUser, ['user.view', 'user.create', 'user.update', 'sell.create', 'pos.create']);

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT u.id, u.prefix, u.first_name, u.last_name, u.email,
                sp.cmmsn_percent, sp.more_info_json, u.allow_login, u.is_active
         FROM users u
         LEFT JOIN staff_profiles sp ON sp.user_id = u.id
         WHERE u.business_id = :biz AND u.is_active = 1
         ORDER BY u.id ASC'
    );
    $stmt->execute([':biz' => $businessId]);
    $rows = [];
    foreach ($stmt->fetchAll() as $u) {
        $info = is_string($u['more_info_json']) ? (json_decode($u['more_info_json'], true) ?? []) : [];
        if (!empty($info['is_commission_agent']) || (float) $u['cmmsn_percent'] > 0) {
            $rows[] = [
                'id'              => (int) $u['id'],
                'prefix'          => $u['prefix'],
                'first_name'      => $u['first_name'],
                'last_name'       => $u['last_name'],
                'name'            => trim(implode(' ', array_filter([$u['prefix'], $u['first_name'], $u['last_name']]))),
                'email'           => $u['email'],
                'contact_no'      => $info['mobile'] ?? '',
                'address'         => $info['current_address'] ?? '',
                'cmmsn_percent'   => (float) $u['cmmsn_percent'],
                'allow_login'     => (int) $u['allow_login'],
            ];
        }
    }

    Response::json(['agents' => $rows]);
}

PermissionMiddleware::requireAnyPermission($authUser, ['user.create', 'user.update', 'settings.manage']);

if ($method === 'POST') {
    $input = Response::requestJson();
    $first = trim((string) ($input['first_name'] ?? ''));
    if ($first === '') {
        Response::error('First name is required.', 422);
    }

    $info = [
        'is_commission_agent' => true,
        'mobile'              => trim((string) ($input['contact_no'] ?? '')),
        'current_address'     => trim((string) ($input['address'] ?? '')),
    ];

    $username = 'agent_' . time() . '_' . bin2hex(random_bytes(3));
    $contactNo = trim((string) ($input['contact_no'] ?? ''));

    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            'INSERT INTO users (
                business_id, prefix, first_name, last_name, username, phone, email,
                password, allow_login, is_active
             ) VALUES (
                :biz, :prefix, :fn, :ln, :uname, :phone, :email,
                :pwd, 0, 1
             )'
        )->execute([
            ':biz'    => $businessId,
            ':prefix' => trim((string) ($input['prefix'] ?? '')) ?: null,
            ':fn'     => $first,
            ':ln'     => trim((string) ($input['last_name'] ?? '')) ?: null,
            ':uname'  => $username,
            ':phone'  => $contactNo !== '' ? $contactNo : null,
            ':email'  => trim((string) ($input['email'] ?? '')) ?: null,
            ':pwd'    => password_hash(bin2hex(random_bytes(8)), PASSWORD_BCRYPT),
        ]);

        $agentId = (int) $pdo->lastInsertId();

        $pdo->prepare(
            'INSERT INTO staff_profiles (user_id, cmmsn_percent, more_info_json)
             VALUES (:uid, :cmmsn, :info)'
        )->execute([
            ':uid'   => $agentId,
            ':cmmsn' => max(0.0, (float) ($input['cmmsn_percent'] ?? 0)),
            ':info'  => json_encode($info, JSON_UNESCAPED_UNICODE),
        ]);

        UserModel::ensureCustomerAccess($pdo, $agentId, [
            'business_id' => $businessId,
            'first_name'  => $first,
            'last_name'   => trim((string) ($input['last_name'] ?? '')),
            'phone'       => $contactNo,
            'email'       => trim((string) ($input['email'] ?? '')),
            'address'     => trim((string) ($input['address'] ?? '')),
            'created_by'  => (int) $authUser['id'],
        ]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    Response::json(['id' => $agentId], 201);
}

if ($method === 'PUT') {
    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $first = trim((string) ($input['first_name'] ?? ''));
    if ($id <= 0 || $first === '') {
        Response::error('Agent ID and first name are required.', 422);
    }

    $exStmt = $pdo->prepare(
        'SELECT u.id, sp.more_info_json
         FROM users u
         LEFT JOIN staff_profiles sp ON sp.user_id = u.id
         WHERE u.id = :id AND u.business_id = :biz
         LIMIT 1'
    );
    $exStmt->execute([':id' => $id, ':biz' => $businessId]);
    $ex = $exStmt->fetch();
    if (!$ex) {
        Response::error('Commission agent not found.', 404);
    }

    $info = is_string($ex['more_info_json']) ? (json_decode($ex['more_info_json'], true) ?? []) : [];
    $info['is_commission_agent'] = true;
    $info['mobile']              = trim((string) ($input['contact_no'] ?? ($info['mobile'] ?? '')));
    $info['current_address']     = trim((string) ($input['address'] ?? ($info['current_address'] ?? '')));

    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            'UPDATE users SET
                prefix = :prefix, first_name = :fn, last_name = :ln, phone = :phone, email = :email
             WHERE id = :id AND business_id = :biz'
        )->execute([
            ':prefix' => trim((string) ($input['prefix'] ?? '')) ?: null,
            ':fn'     => $first,
            ':ln'     => trim((string) ($input['last_name'] ?? '')) ?: null,
            ':phone'  => $info['mobile'] !== '' ? $info['mobile'] : null,
            ':email'  => trim((string) ($input['email'] ?? '')) ?: null,
            ':id'     => $id,
            ':biz'    => $businessId,
        ]);

        $pdo->prepare(
            'INSERT INTO staff_profiles (user_id, cmmsn_percent, more_info_json)
             VALUES (:uid, :cmmsn, :info)
             ON DUPLICATE KEY UPDATE
                cmmsn_percent = VALUES(cmmsn_percent),
                more_info_json = VALUES(more_info_json)'
        )->execute([
            ':uid'   => $id,
            ':cmmsn' => max(0.0, (float) ($input['cmmsn_percent'] ?? 0)),
            ':info'  => json_encode($info, JSON_UNESCAPED_UNICODE),
        ]);

        UserModel::ensureCustomerAccess($pdo, $id, [
            'business_id' => $businessId,
            'first_name'  => $first,
            'last_name'   => trim((string) ($input['last_name'] ?? '')),
            'phone'       => $info['mobile'],
            'email'       => trim((string) ($input['email'] ?? '')),
            'address'     => $info['current_address'],
            'created_by'  => (int) $authUser['id'],
        ]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    Response::json(['message' => 'Commission agent updated.']);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    if ($id === (int) $authUser['id']) {
        Response::error('Cannot delete logged-in account.', 422);
    }
    $pdo->prepare('UPDATE users SET is_active = 0 WHERE id = :id AND business_id = :biz AND allow_login = 0')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Commission agent removed.']);
}

Response::error('Method not allowed.', 405);

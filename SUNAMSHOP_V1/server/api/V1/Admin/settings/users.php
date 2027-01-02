<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requirePermission($authUser, 'user.view');

    $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
    if ($id > 0) {
        $stmt = $pdo->prepare(
            'SELECT u.*, sp.cmmsn_percent, sp.max_sales_discount_percent, sp.selected_contacts,
                    sp.location_ids_json, sp.more_info_json, sp.bank_details_json, sp.hrm_details_json
             FROM users u
             LEFT JOIN staff_profiles sp ON sp.user_id = u.id
             WHERE u.id = :id AND u.business_id = :biz
             LIMIT 1'
        );
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('User not found.', 404);
        }
        $row = UserModel::attachRoles($pdo, $row);
        Response::json(['user' => UserModel::sanitize($row)]);
    }

    $search = trim((string) ($_GET['search'] ?? ''));
    $sql = 'SELECT u.id, u.prefix, u.first_name, u.last_name, u.username, u.email, u.phone,
                   u.allow_login, u.is_active, sp.cmmsn_percent,
                   sp.max_sales_discount_percent, sp.selected_contacts, sp.location_ids_json,
                   sp.more_info_json, sp.bank_details_json, sp.hrm_details_json
            FROM users u
            LEFT JOIN staff_profiles sp ON sp.user_id = u.id
            WHERE u.business_id = :biz';
    $params = [':biz' => $businessId];

    if ($search !== '') {
        $sql .= ' AND (u.username LIKE :s1 OR u.first_name LIKE :s2 OR u.last_name LIKE :s3 OR u.email LIKE :s4)';
        $like = '%' . $search . '%';
        $params[':s1'] = $like;
        $params[':s2'] = $like;
        $params[':s3'] = $like;
        $params[':s4'] = $like;
    }

    $sql .= ' ORDER BY u.id ASC';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $users = array_map(
        fn(array $u) => UserModel::sanitize(UserModel::attachRoles($pdo, $u)),
        $stmt->fetchAll()
    );

    $rolesStmt = $pdo->prepare('SELECT id, name, display_name FROM roles WHERE business_id = :biz ORDER BY id ASC');
    $rolesStmt->execute([':biz' => $businessId]);

    $locStmt = $pdo->prepare('SELECT id, location_id, name FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC');
    $locStmt->execute([':biz' => $businessId]);

    Response::json([
        'users'     => $users,
        'roles'     => $rolesStmt->fetchAll(),
        'locations' => $locStmt->fetchAll(),
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($authUser, 'user.create');
    $input = Response::requestJson();

    $firstName = trim((string) ($input['first_name'] ?? ''));
    $email     = trim((string) ($input['email'] ?? ''));
    $allowLogin = !empty($input['allow_login']) ? 1 : 0;
    $username  = trim((string) ($input['username'] ?? $email));
    $password  = (string) ($input['password'] ?? '');
    $confirmPw = array_key_exists('confirm_password', $input) ? (string) $input['confirm_password'] : null;
    $roleId    = !empty($input['role_id']) ? (int) $input['role_id'] : null;

    if ($firstName === '' || $email === '') {
        Response::error('First name and email are required.', 422);
    }
    if ($allowLogin && ($username === '' || strlen($password) < 6)) {
        Response::error('Username and password (min 6 chars) are required when login is allowed.', 422);
    }
    if ($confirmPw !== null && $password !== $confirmPw) {
        Response::error('Password and Confirm Password do not match.', 422);
    }
    if ($roleId !== null && $roleId > 0) {
        $rChk = $pdo->prepare('SELECT id, is_system FROM roles WHERE id = :id AND business_id = :biz LIMIT 1');
        $rChk->execute([':id' => $roleId, ':biz' => $businessId]);
        $rRow = $rChk->fetch(PDO::FETCH_ASSOC);
        if (!$rRow) {
            Response::error('Invalid role selected.', 422);
        }
        $callerIsAdmin = (($authUser['role_name'] ?? '') === 'admin' || in_array('*', $authUser['permissions'] ?? [], true));
        if ((int) ($rRow['is_system'] ?? 0) === 1 && !$callerIsAdmin) {
            Response::error('Forbidden: only a system Admin can assign the Admin role.', 403);
        }
    }
    $validLocIds = [];
    if (!empty($input['location_ids']) && is_array($input['location_ids'])) {
        $rawLocs = array_values(array_unique(array_filter(array_map('intval', $input['location_ids']))));
        if (!empty($rawLocs)) {
            $ph = implode(',', array_fill(0, count($rawLocs), '?'));
            $lChk = $pdo->prepare("SELECT id FROM business_locations WHERE business_id = ? AND id IN ({$ph})");
            $lChk->execute(array_merge([$businessId], $rawLocs));
            $validLocIds = array_map('intval', $lChk->fetchAll(PDO::FETCH_COLUMN) ?: []);
        }
    }
    if ($username === '') {
        $username = $email;
    }

    // Check duplicate username
    $dup = $pdo->prepare('SELECT id FROM users WHERE username = :u LIMIT 1');
    $dup->execute([':u' => $username]);
    if ($dup->fetch()) {
        Response::error('Username already exists.', 422);
    }

    $hash = $password !== ''
        ? password_hash($password, PASSWORD_BCRYPT)
        : password_hash(bin2hex(random_bytes(16)), PASSWORD_BCRYPT);

    $phone = trim((string) ($input['phone'] ?? ''));

    $pdo->beginTransaction();
    try {
        $stmt = $pdo->prepare(
            'INSERT INTO users (
                business_id, prefix, first_name, last_name,
                username, phone, email, password, language, allow_login, is_active
             ) VALUES (
                :biz, :prefix, :first_name, :last_name,
                :username, :phone, :email, :password, :lang, :allow_login, :is_active
             )'
        );
        $stmt->execute([
            ':biz'         => $businessId,
            ':prefix'      => trim((string) ($input['prefix'] ?? '')),
            ':first_name'  => $firstName,
            ':last_name'   => trim((string) ($input['last_name'] ?? '')),
            ':username'    => $username,
            ':phone'       => $phone !== '' ? $phone : null,
            ':email'       => $email,
            ':password'    => $hash,
            ':lang'        => ($input['language'] ?? 'bn') === 'en' ? 'en' : 'bn',
            ':allow_login' => $allowLogin,
            ':is_active'   => isset($input['is_active']) ? ((int) $input['is_active'] ? 1 : 0) : 1,
        ]);

        $newId = (int) $pdo->lastInsertId();

        if ($roleId !== null && $roleId > 0) {
            $pdo->prepare('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (:uid, :rid)')
                ->execute([':uid' => $newId, ':rid' => $roleId]);
        }

        UserModel::ensureCustomerAccess($pdo, $newId, [
            'business_id' => $businessId,
            'first_name'  => $firstName,
            'last_name'   => trim((string) ($input['last_name'] ?? '')),
            'phone'       => $phone,
            'email'       => $email,
            'created_by'  => (int) $authUser['id'],
        ]);

        $pdo->prepare(
            'INSERT INTO staff_profiles (
                user_id, cmmsn_percent, max_sales_discount_percent, selected_contacts,
                location_ids_json, more_info_json, bank_details_json, hrm_details_json
             ) VALUES (
                :uid, :cmmsn, :max_disc, :sel_contacts,
                :loc_ids, :more_info, :bank, :hrm
             )'
        )->execute([
            ':uid'          => $newId,
            ':cmmsn'        => (float) ($input['cmmsn_percent'] ?? 0),
            ':max_disc'     => isset($input['max_sales_discount_percent']) && $input['max_sales_discount_percent'] !== ''
                ? (float) $input['max_sales_discount_percent'] : null,
            ':sel_contacts' => !empty($input['selected_contacts']) ? 1 : 0,
            ':loc_ids'      => json_encode($validLocIds),
            ':more_info'    => json_encode((array) ($input['more_info'] ?? []), JSON_UNESCAPED_UNICODE),
            ':bank'         => json_encode((array) ($input['bank_details'] ?? []), JSON_UNESCAPED_UNICODE),
            ':hrm'          => json_encode((array) ($input['hrm_details'] ?? []), JSON_UNESCAPED_UNICODE),
        ]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    $created = UserModel::findById($newId);

    Response::json(['user' => UserModel::sanitize($created)], 201);
}

if ($method === 'PUT') {
    PermissionMiddleware::requirePermission($authUser, 'user.update');
    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);

    $existing = UserModel::findById($id);
    if (!$existing || (int) $existing['business_id'] !== $businessId) {
        Response::error('User not found.', 404);
    }

    $firstName = trim((string) ($input['first_name'] ?? $existing['first_name']));
    $email     = trim((string) ($input['email'] ?? $existing['email']));
    if ($firstName === '' || $email === '') {
        Response::error('First name and email are required.', 422);
    }

    $username = trim((string) ($input['username'] ?? $existing['username']));
    $dup = $pdo->prepare('SELECT id FROM users WHERE username = :u AND id <> :id LIMIT 1');
    $dup->execute([':u' => $username, ':id' => $id]);
    if ($dup->fetch()) {
        Response::error('Username already taken.', 422);
    }

    $password  = (string) ($input['password'] ?? '');
    $confirmPw = array_key_exists('confirm_password', $input) ? (string) $input['confirm_password'] : null;
    if ($password !== '' && strlen($password) < 6) {
        Response::error('New password must be at least 6 characters.', 422);
    }
    if ($password !== '' && $confirmPw !== null && $password !== $confirmPw) {
        Response::error('Password and Confirm Password do not match.', 422);
    }

    $callerIsAdmin = (($authUser['role_name'] ?? '') === 'admin' || in_array('*', $authUser['permissions'] ?? [], true));
    $targetSysChk = $pdo->prepare(
        'SELECT 1 FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = :uid AND r.is_system = 1 LIMIT 1'
    );
    $targetSysChk->execute([':uid' => $id]);
    if ($targetSysChk->fetchColumn() && !$callerIsAdmin) {
        Response::error('Forbidden: only a system Admin can modify a system Admin user.', 403);
    }

    $phone = isset($input['phone']) ? trim((string) $input['phone']) : (string) ($existing['phone'] ?? '');
    $newRoleId = !empty($input['role_id']) ? (int) $input['role_id'] : (int) ($existing['role_id'] ?? 0);
    if ($newRoleId > 0) {
        $rChk = $pdo->prepare('SELECT id, is_system FROM roles WHERE id = :id AND business_id = :biz LIMIT 1');
        $rChk->execute([':id' => $newRoleId, ':biz' => $businessId]);
        $rRow = $rChk->fetch(PDO::FETCH_ASSOC);
        if (!$rRow) {
            Response::error('Invalid role selected.', 422);
        }
        if ((int) ($rRow['is_system'] ?? 0) === 1 && !$callerIsAdmin && $newRoleId !== (int) ($existing['role_id'] ?? 0)) {
            Response::error('Forbidden: only a system Admin can assign the Admin role.', 403);
        }
    }

    $nextAllowLogin = isset($input['allow_login']) ? ((int) $input['allow_login'] ? 1 : 0) : (int) $existing['allow_login'];
    $nextIsActive   = isset($input['is_active']) ? ((int) $input['is_active'] ? 1 : 0) : (int) $existing['is_active'];
    if ($id === (int) $authUser['id'] && ($nextAllowLogin === 0 || $nextIsActive === 0)) {
        Response::error('You cannot deactivate or disable login for your own account.', 422);
    }

    $userParams = [
        ':prefix'      => trim((string) ($input['prefix'] ?? $existing['prefix'] ?? '')),
        ':first_name'  => $firstName,
        ':last_name'   => trim((string) ($input['last_name'] ?? $existing['last_name'] ?? '')),
        ':username'    => $username,
        ':phone'       => $phone !== '' ? $phone : null,
        ':email'       => $email,
        ':allow_login' => $nextAllowLogin,
        ':is_active'   => $nextIsActive,
        ':id'          => $id,
    ];

    $pwdSql = '';
    if ($password !== '') {
        $pwdSql = ', password = :password';
        $userParams[':password'] = password_hash($password, PASSWORD_BCRYPT);
    }

    $cmmsn = (float) ($input['cmmsn_percent'] ?? ($existing['cmmsn_percent'] ?? 0));
    $maxDisc = isset($input['max_sales_discount_percent']) && $input['max_sales_discount_percent'] !== ''
        ? (float) $input['max_sales_discount_percent'] : null;
    $selContacts = isset($input['selected_contacts'])
        ? ((int) $input['selected_contacts'] ? 1 : 0)
        : (int) ($existing['selected_contacts'] ?? 0);
    $locIds = is_string($existing['location_ids_json'] ?? null)
        ? $existing['location_ids_json']
        : json_encode(is_array($existing['location_ids_json'] ?? null) ? $existing['location_ids_json'] : []);
    if (array_key_exists('location_ids', $input) && is_array($input['location_ids'])) {
        $rawLocs = array_values(array_unique(array_filter(array_map('intval', $input['location_ids']))));
        $validLocIds = [];
        if (!empty($rawLocs)) {
            $ph = implode(',', array_fill(0, count($rawLocs), '?'));
            $lChk = $pdo->prepare("SELECT id FROM business_locations WHERE business_id = ? AND id IN ({$ph})");
            $lChk->execute(array_merge([$businessId], $rawLocs));
            $validLocIds = array_map('intval', $lChk->fetchAll(PDO::FETCH_COLUMN) ?: []);
        }
        $locIds = json_encode($validLocIds);
    }
    $moreInfo = array_key_exists('more_info', $input)
        ? json_encode((array) $input['more_info'], JSON_UNESCAPED_UNICODE)
        : (is_string($existing['more_info_json'] ?? null) ? $existing['more_info_json'] : json_encode((array) ($existing['more_info_json'] ?? []), JSON_UNESCAPED_UNICODE));
    $bank = array_key_exists('bank_details', $input)
        ? json_encode((array) $input['bank_details'], JSON_UNESCAPED_UNICODE)
        : (is_string($existing['bank_details_json'] ?? null) ? $existing['bank_details_json'] : json_encode((array) ($existing['bank_details_json'] ?? []), JSON_UNESCAPED_UNICODE));
    $hrm = array_key_exists('hrm_details', $input)
        ? json_encode((array) $input['hrm_details'], JSON_UNESCAPED_UNICODE)
        : (is_string($existing['hrm_details_json'] ?? null) ? $existing['hrm_details_json'] : json_encode((array) ($existing['hrm_details_json'] ?? []), JSON_UNESCAPED_UNICODE));

    $pdo->beginTransaction();
    try {
        $pdo->prepare(
            "UPDATE users SET
                prefix = :prefix, first_name = :first_name, last_name = :last_name,
                username = :username, phone = :phone, email = :email,
                allow_login = :allow_login, is_active = :is_active
                {$pwdSql}
             WHERE id = :id"
        )->execute($userParams);

        if ($newRoleId > 0) {
            $oldRoleId = (int) ($existing['role_id'] ?? 0);
            $oldRoleName = (string) ($existing['role_name'] ?? '');
            if ($oldRoleId > 0 && $oldRoleId !== $newRoleId && !in_array($oldRoleName, ['investor', 'customer'], true)) {
                $pdo->prepare('DELETE FROM user_roles WHERE user_id = :uid AND role_id = :rid')
                    ->execute([':uid' => $id, ':rid' => $oldRoleId]);
            }
            $pdo->prepare('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (:uid, :rid)')
                ->execute([':uid' => $id, ':rid' => $newRoleId]);
        }

        UserModel::ensureCustomerAccess($pdo, $id, [
            'business_id' => $businessId,
            'first_name'  => $firstName,
            'last_name'   => trim((string) ($input['last_name'] ?? $existing['last_name'] ?? '')),
            'phone'       => $phone,
            'email'       => $email,
            'created_by'  => (int) $authUser['id'],
        ]);

        $pdo->prepare(
            'INSERT INTO staff_profiles (
                user_id, cmmsn_percent, max_sales_discount_percent, selected_contacts,
                location_ids_json, more_info_json, bank_details_json, hrm_details_json
             ) VALUES (
                :uid, :cmmsn, :max_disc, :sel_contacts,
                :loc_ids, :more_info, :bank, :hrm
             )
             ON DUPLICATE KEY UPDATE
                cmmsn_percent = VALUES(cmmsn_percent),
                max_sales_discount_percent = VALUES(max_sales_discount_percent),
                selected_contacts = VALUES(selected_contacts),
                location_ids_json = VALUES(location_ids_json),
                more_info_json = VALUES(more_info_json),
                bank_details_json = VALUES(bank_details_json),
                hrm_details_json = VALUES(hrm_details_json)'
        )->execute([
            ':uid'          => $id,
            ':cmmsn'        => $cmmsn,
            ':max_disc'     => $maxDisc,
            ':sel_contacts' => $selContacts,
            ':loc_ids'      => $locIds,
            ':more_info'    => $moreInfo,
            ':bank'         => $bank,
            ':hrm'          => $hrm,
        ]);

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    Response::json(['user' => UserModel::sanitize(UserModel::findById($id))]);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'user.delete');
    $id = (int) ($_GET['id'] ?? 0);

    if ($id <= 0 || $id === (int) $authUser['id']) {
        Response::error('Cannot delete your own active admin account.', 422);
    }

    $check = $pdo->prepare('SELECT id FROM users WHERE id = :id AND business_id = :biz LIMIT 1');
    $check->execute([':id' => $id, ':biz' => $businessId]);
    if (!$check->fetch()) {
        Response::error('User not found.', 404);
    }

    $invCheck = $pdo->prepare('SELECT COUNT(*) FROM investors WHERE user_id = :uid');
    $invCheck->execute([':uid' => $id]);
    if ((int) $invCheck->fetchColumn() > 0) {
        Response::error('Cannot delete a user linked to an investor record.', 422);
    }

    $contactCheck = $pdo->prepare('SELECT COUNT(*) FROM contacts WHERE user_id = :uid');
    $contactCheck->execute([':uid' => $id]);
    if ((int) $contactCheck->fetchColumn() > 0) {
        Response::error('Cannot delete a user linked to a contact record.', 422);
    }

    $pdo->beginTransaction();
    try {
        $pdo->prepare('DELETE FROM user_roles WHERE user_id = :uid')->execute([':uid' => $id]);
        $pdo->prepare('DELETE FROM staff_profiles WHERE user_id = :uid')->execute([':uid' => $id]);
        $pdo->prepare('DELETE FROM user_keyboard_shortcuts WHERE user_id = :uid')->execute([':uid' => $id]);
        $stmt = $pdo->prepare('DELETE FROM users WHERE id = :id AND business_id = :biz');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $e;
    }

    if ($stmt->rowCount() === 0) {
        Response::error('User not found.', 404);
    }

    Response::json(['message' => 'User deleted successfully.']);
}

Response::error('Method not allowed.', 405);

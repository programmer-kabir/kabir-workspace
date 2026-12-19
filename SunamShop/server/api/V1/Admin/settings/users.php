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
            'SELECT u.*, r.name AS role_name, r.display_name AS role_display_name
             FROM users u
             LEFT JOIN roles r ON r.id = u.role_id
             WHERE u.id = :id AND u.business_id = :biz AND u.user_type = "admin_staff"
             LIMIT 1'
        );
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('User not found.', 404);
        }
        Response::json(['user' => UserModel::sanitize($row)]);
    }

    $search = trim((string) ($_GET['search'] ?? ''));
    $sql = 'SELECT u.id, u.prefix, u.first_name, u.last_name, u.username, u.email,
                   u.role_id, u.allow_login, u.is_active, u.cmmsn_percent,
                   u.max_sales_discount_percent, u.selected_contacts, u.location_ids_json,
                   u.more_info_json, u.bank_details_json, u.hrm_details_json,
                   r.name AS role_name, r.display_name AS role_display_name
            FROM users u
            LEFT JOIN roles r ON r.id = u.role_id
            WHERE u.business_id = :biz AND u.user_type = "admin_staff"';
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
    $users = array_map(fn(array $u) => UserModel::sanitize($u), $stmt->fetchAll());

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
    $roleId    = !empty($input['role_id']) ? (int) $input['role_id'] : null;

    if ($firstName === '' || $email === '') {
        Response::error('First name and email are required.', 422);
    }
    if ($allowLogin && ($username === '' || strlen($password) < 6)) {
        Response::error('Username and password (min 6 chars) are required when login is allowed.', 422);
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

    $stmt = $pdo->prepare(
        'INSERT INTO users (
            business_id, role_id, user_type, prefix, first_name, last_name,
            username, email, password, language, allow_login, is_active,
            cmmsn_percent, max_sales_discount_percent, selected_contacts,
            location_ids_json, more_info_json, bank_details_json, hrm_details_json
         ) VALUES (
            :biz, :role_id, "admin_staff", :prefix, :first_name, :last_name,
            :username, :email, :password, :lang, :allow_login, :is_active,
            :cmmsn, :max_disc, :sel_contacts,
            :loc_ids, :more_info, :bank, :hrm
         )'
    );
    $stmt->execute([
        ':biz'          => $businessId,
        ':role_id'      => $roleId,
        ':prefix'       => trim((string) ($input['prefix'] ?? '')),
        ':first_name'   => $firstName,
        ':last_name'    => trim((string) ($input['last_name'] ?? '')),
        ':username'     => $username,
        ':email'        => $email,
        ':password'     => $hash,
        ':lang'         => ($input['language'] ?? 'bn') === 'en' ? 'en' : 'bn',
        ':allow_login'  => $allowLogin,
        ':is_active'    => isset($input['is_active']) ? ((int) $input['is_active'] ? 1 : 0) : 1,
        ':cmmsn'        => (float) ($input['cmmsn_percent'] ?? 0),
        ':max_disc'     => isset($input['max_sales_discount_percent']) && $input['max_sales_discount_percent'] !== ''
            ? (float) $input['max_sales_discount_percent'] : null,
        ':sel_contacts' => !empty($input['selected_contacts']) ? 1 : 0,
        ':loc_ids'      => json_encode(array_values(array_map('intval', (array) ($input['location_ids'] ?? [])))),
        ':more_info'    => json_encode((array) ($input['more_info'] ?? []), JSON_UNESCAPED_UNICODE),
        ':bank'         => json_encode((array) ($input['bank_details'] ?? []), JSON_UNESCAPED_UNICODE),
        ':hrm'          => json_encode((array) ($input['hrm_details'] ?? []), JSON_UNESCAPED_UNICODE),
    ]);

    $newId = (int) $pdo->lastInsertId();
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

    $password = (string) ($input['password'] ?? '');
    if ($password !== '' && strlen($password) < 6) {
        Response::error('New password must be at least 6 characters.', 422);
    }

    $params = [
        ':role_id'      => !empty($input['role_id']) ? (int) $input['role_id'] : $existing['role_id'],
        ':prefix'       => trim((string) ($input['prefix'] ?? $existing['prefix'] ?? '')),
        ':first_name'   => $firstName,
        ':last_name'    => trim((string) ($input['last_name'] ?? $existing['last_name'] ?? '')),
        ':username'     => $username,
        ':email'        => $email,
        ':allow_login'  => isset($input['allow_login']) ? ((int) $input['allow_login'] ? 1 : 0) : (int) $existing['allow_login'],
        ':is_active'    => isset($input['is_active']) ? ((int) $input['is_active'] ? 1 : 0) : (int) $existing['is_active'],
        ':cmmsn'        => (float) ($input['cmmsn_percent'] ?? $existing['cmmsn_percent']),
        ':max_disc'     => isset($input['max_sales_discount_percent']) && $input['max_sales_discount_percent'] !== ''
            ? (float) $input['max_sales_discount_percent'] : null,
        ':sel_contacts' => isset($input['selected_contacts']) ? ((int) $input['selected_contacts'] ? 1 : 0) : (int) $existing['selected_contacts'],
        ':loc_ids'      => json_encode(array_values(array_map('intval', (array) ($input['location_ids'] ?? [])))),
        ':more_info'    => json_encode((array) ($input['more_info'] ?? []), JSON_UNESCAPED_UNICODE),
        ':bank'         => json_encode((array) ($input['bank_details'] ?? []), JSON_UNESCAPED_UNICODE),
        ':hrm'          => json_encode((array) ($input['hrm_details'] ?? []), JSON_UNESCAPED_UNICODE),
        ':id'           => $id,
    ];

    $pwdSql = '';
    if ($password !== '') {
        $pwdSql = ', password = :password';
        $params[':password'] = password_hash($password, PASSWORD_BCRYPT);
    }

    $pdo->prepare(
        "UPDATE users SET
            role_id = :role_id, prefix = :prefix, first_name = :first_name, last_name = :last_name,
            username = :username, email = :email, allow_login = :allow_login, is_active = :is_active,
            cmmsn_percent = :cmmsn, max_sales_discount_percent = :max_disc, selected_contacts = :sel_contacts,
            location_ids_json = :loc_ids, more_info_json = :more_info, bank_details_json = :bank, hrm_details_json = :hrm
            {$pwdSql}
         WHERE id = :id"
    )->execute($params);

    Response::json(['user' => UserModel::sanitize(UserModel::findById($id))]);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'user.delete');
    $id = (int) ($_GET['id'] ?? 0);

    if ($id <= 0 || $id === (int) $authUser['id']) {
        Response::error('Cannot delete your own active admin account.', 422);
    }

    $stmt = $pdo->prepare('DELETE FROM users WHERE id = :id AND business_id = :biz AND user_type = "admin_staff"');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);

    if ($stmt->rowCount() === 0) {
        Response::error('User not found.', 404);
    }

    Response::json(['message' => 'User deleted successfully.']);
}

Response::error('Method not allowed.', 405);

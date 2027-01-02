<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$input    = Response::requestJson();
$username = trim((string) ($input['username'] ?? $input['email'] ?? ''));
$password = (string) ($input['password'] ?? '');

if ($username === '' || $password === '') {
    Response::error('Username and password are required.', 422, [
        'username' => $username === '' ? 'Required' : null,
        'password' => $password === '' ? 'Required' : null,
    ]);
}

$user = UserModel::findByLogin($username);
if (!$user || !password_verify($password, $user['password'])) {
    Response::error('Invalid username or password.', 401);
}

if (!(int) $user['is_active'] || !(int) $user['allow_login']) {
    Response::error('Account is inactive or login is disabled.', 403);
}

$roleNames = $user['role_names'] ?? [];
$staffRoles = array_diff($roleNames, ['customer', 'investor']);
if (empty($staffRoles) && !empty($roleNames)) {
    Response::error('Forbidden: customer/investor-only accounts cannot sign into Admin Panel.', 403);
}

$plainToken = bin2hex(random_bytes(32));
$tokenHash  = hash('sha256', $plainToken);
$ttlHours   = (int) Config::get('TOKEN_TTL_HOURS', '24');
$expiresAt  = date('Y-m-d H:i:s', time() + ($ttlHours * 3600));

$pdo = Database::connection();
$pdo->prepare(
    'INSERT INTO personal_access_tokens (user_id, token_hash, guard_scope, expires_at)
     VALUES (:user_id, :token_hash, :scope, :expires_at)'
)->execute([
    ':user_id'    => $user['id'],
    ':token_hash' => $tokenHash,
    ':scope'      => 'admin',
    ':expires_at' => $expiresAt,
]);

// Record login in activity_logs (mirrors observed site audit behavior)
$pdo->prepare(
    'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
     VALUES (:biz, :uid, :subj, :sid, :act, :desc)'
)->execute([
    ':biz'  => $user['business_id'],
    ':uid'  => $user['id'],
    ':subj' => 'App\\User',
    ':sid'  => $user['id'],
    ':act'  => 'লগইন',
    ':desc' => 'Admin logged in via SunamShop API',
]);

$permissions = UserModel::permissionsForRole(
    $user['role_id'] ? (int) $user['role_id'] : null,
    $user['role_name'] ?? null,
    (int) $user['id']
);
$context = UserModel::businessContext((int) $user['business_id']);

Response::json([
    'token'       => $plainToken,
    'expires_at'  => $expiresAt,
    'user'        => UserModel::sanitize($user),
    'permissions' => $permissions,
    'business'    => $context['business'],
    'locations'   => $context['locations'],
]);

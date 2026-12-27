<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$input    = Response::requestJson();
$login    = trim((string) ($input['login'] ?? $input['username'] ?? $input['phone'] ?? ''));
$password = (string) ($input['password'] ?? '');

if ($login === '' || $password === '') {
    Response::error('Phone/Username/Email and password are required.', 422);
}

$pdo = Database::connection();
InvestorService::enforceRateLimit($pdo, 'user_portal_login', 20, 600);

$user = UserModel::findByLogin($login);
if (!$user) {
    Response::error('Invalid credentials.', 401);
}

if (!(int) $user['is_active'] || !(int) $user['allow_login']) {
    Response::error('Account is inactive or login is disabled.', 403);
}

$lockStmt = $pdo->prepare('SELECT (locked_until IS NOT NULL AND locked_until > NOW()) FROM users WHERE id = :id LIMIT 1');
$lockStmt->execute([':id' => (int) $user['id']]);
if ((int) $lockStmt->fetchColumn() === 1) {
    Response::error('Too many failed attempts. Account is temporarily locked for 15 minutes.', 423);
}

// Block unapproved lead-only accounts from signing into the User Portal
$roleNames = (array) ($user['role_names'] ?? []);
if (!in_array('customer', $roleNames, true) && in_array('investor', $roleNames, true)) {
    $leadChk = $pdo->prepare('SELECT status FROM investors WHERE user_id = :uid ORDER BY id DESC LIMIT 1');
    $leadChk->execute([':uid' => (int) $user['id']]);
    if ((string) $leadChk->fetchColumn() === 'lead') {
        Response::error('Your inquiry is awaiting admin review. Login is not enabled yet.', 403);
    }
}

if (!password_verify($password, (string) $user['password'])) {
    $attempts = ((int) ($user['failed_login_attempts'] ?? 0)) + 1;
    if ($attempts >= 5) {
        $pdo->prepare(
            'UPDATE users
             SET failed_login_attempts = :attempts,
                 locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE),
                 updated_at = NOW()
             WHERE id = :id'
        )->execute([':attempts' => $attempts, ':id' => (int) $user['id']]);
        Response::error('Account locked for 15 minutes due to 5 failed login attempts.', 423);
    }

    $pdo->prepare('UPDATE users SET failed_login_attempts = :attempts, updated_at = NOW() WHERE id = :id')
        ->execute([':attempts' => $attempts, ':id' => (int) $user['id']]);
    Response::error('Invalid credentials.', 401);
}

if ((int) ($user['failed_login_attempts'] ?? 0) > 0 || !empty($user['locked_until'])) {
    $pdo->prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = :id')
        ->execute([':id' => (int) $user['id']]);
}

$plainToken = bin2hex(random_bytes(32));
$tokenHash  = hash('sha256', $plainToken);
$ttlHours   = (int) Config::get('TOKEN_TTL_HOURS', '24');
$expiresAt  = date('Y-m-d H:i:s', time() + ($ttlHours * 3600));

$pdo->prepare(
    'INSERT INTO personal_access_tokens (user_id, token_hash, guard_scope, expires_at)
     VALUES (:user_id, :token_hash, :scope, :expires_at)'
)->execute([
    ':user_id'    => (int) $user['id'],
    ':token_hash' => $tokenHash,
    ':scope'      => 'user',
    ':expires_at' => $expiresAt,
]);

// Resolve linked customer contact & investor records
$cStmt = $pdo->prepare('SELECT id FROM contacts WHERE user_id = :uid LIMIT 1');
$cStmt->execute([':uid' => (int) $user['id']]);
$contactId = (int) ($cStmt->fetchColumn() ?: 0) ?: null;

$iStmt = $pdo->prepare('SELECT id FROM investors WHERE user_id = :uid LIMIT 1');
$iStmt->execute([':uid' => (int) $user['id']]);
$investorId = (int) ($iStmt->fetchColumn() ?: 0) ?: null;
$isApprovedInvestor = SalesService::isApprovedInvestorUser($pdo, (int) $user['id']);

$context = UserModel::businessContext((int) $user['business_id']);

Response::json([
    'token'                     => $plainToken,
    'expires_at'                => $expiresAt,
    'user'                      => UserModel::sanitize($user),
    'roles'                     => $user['role_names'] ?? [],
    'contact_id'                => $contactId,
    'investor_id'               => $investorId,
    'is_approved_investor'      => $isApprovedInvestor,
    'investor_discount_percent' => $isApprovedInvestor ? SalesService::INVESTOR_DISCOUNT_PERCENT : 0.0,
    'business'                  => $context['business'],
]);

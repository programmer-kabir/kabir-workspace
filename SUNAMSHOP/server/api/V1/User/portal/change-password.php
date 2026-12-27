<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('user');
$userId   = (int) $authUser['id'];
$input    = Response::requestJson();

$currentPassword = (string) ($input['current_password'] ?? '');
$newPassword     = (string) ($input['new_password'] ?? '');

if ($currentPassword === '' || strlen($newPassword) < 8) {
    Response::error('Current password and a new password (min 8 characters) are required.', 422);
}

$pdo  = Database::connection();
$stmt = $pdo->prepare('SELECT password FROM users WHERE id = :id LIMIT 1');
$stmt->execute([':id' => $userId]);
$hash = (string) ($stmt->fetchColumn() ?: '');

if ($hash === '' || !password_verify($currentPassword, $hash)) {
    Response::error('Current password is incorrect.', 422);
}

$newHash = password_hash($newPassword, PASSWORD_BCRYPT);
$pdo->prepare('UPDATE users SET password = :pw, updated_at = NOW() WHERE id = :id')
    ->execute([':pw' => $newHash, ':id' => $userId]);

// Revoke all other user portal sessions after password change (keep current active session)
$authHeader = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
$currentTokenHash = '';
if (preg_match('/^Bearer\s+(.+)$/i', $authHeader, $m)) {
    $currentTokenHash = hash('sha256', trim($m[1]));
}
if ($currentTokenHash !== '') {
    $pdo->prepare("DELETE FROM personal_access_tokens WHERE user_id = :uid AND guard_scope = 'user' AND token_hash <> :th")
        ->execute([':uid' => $userId, ':th' => $currentTokenHash]);
} else {
    $pdo->prepare("DELETE FROM personal_access_tokens WHERE user_id = :uid AND guard_scope = 'user'")
        ->execute([':uid' => $userId]);
}

Response::json(['message' => 'Password changed successfully.']);

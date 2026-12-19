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

if ($currentPassword === '' || strlen($newPassword) < 6) {
    Response::error('Current password and a new password (min 6 characters) are required.', 422);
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

Response::json(['message' => 'Password changed successfully.']);

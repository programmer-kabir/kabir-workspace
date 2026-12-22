<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$user  = AuthMiddleware::requireAuth('admin');
$input = Response::requestJson();

$current = (string) ($input['current_password'] ?? '');
$next    = (string) ($input['new_password'] ?? '');
$confirm = (string) ($input['confirm_password'] ?? '');

if ($current === '' || $next === '' || $next !== $confirm || strlen($next) < 6) {
    Response::error('Invalid password inputs (minimum 6 chars and confirmation must match).', 422);
}

if (!password_verify($current, $user['password'])) {
    Response::error('Current password is incorrect.', 422);
}

$pdo = Database::connection();
$pdo->prepare('UPDATE users SET password = :hash WHERE id = :id')
    ->execute([
        ':hash' => password_hash($next, PASSWORD_BCRYPT),
        ':id'   => $user['id'],
    ]);

Response::json(['message' => 'Password updated successfully.']);

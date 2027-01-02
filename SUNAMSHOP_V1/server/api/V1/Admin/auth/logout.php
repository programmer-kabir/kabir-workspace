<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$user = AuthMiddleware::requireAuth('admin');
$pdo  = Database::connection();

$pdo->prepare('DELETE FROM personal_access_tokens WHERE id = :id')
    ->execute([':id' => $user['current_token_id']]);

Response::json(['message' => 'Logged out successfully.']);

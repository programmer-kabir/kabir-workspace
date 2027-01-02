<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('user');
$pdo      = Database::connection();

if (!empty($authUser['current_token_id'])) {
    $pdo->prepare('DELETE FROM personal_access_tokens WHERE id = :id')
        ->execute([':id' => (int) $authUser['current_token_id']]);
}

Response::json(['message' => 'Logged out successfully.']);

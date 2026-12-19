<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$user        = AuthMiddleware::requireAuth('admin');
$permissions = $user['permissions'];
unset($user['permissions'], $user['current_token_id']);

$context = UserModel::businessContext((int) $user['business_id']);

Response::json([
    'user'        => UserModel::sanitize($user),
    'permissions' => $permissions,
    'business'    => $context['business'],
    'locations'   => $context['locations'],
]);

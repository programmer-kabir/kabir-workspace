<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$user     = AuthMiddleware::requireAuth('admin');
$input    = Response::requestJson();
$language = (string) ($input['language'] ?? 'bn');

if (!in_array($language, ['bn', 'en'], true)) {
    Response::error('Unsupported language. Allowed: bn, en.', 422);
}

$pdo = Database::connection();
$pdo->prepare('UPDATE users SET language = :lang WHERE id = :id')
    ->execute([':lang' => $language, ':id' => $user['id']]);

Response::json(['language' => $language]);

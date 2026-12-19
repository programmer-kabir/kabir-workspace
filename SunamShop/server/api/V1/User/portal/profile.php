<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('user');
$userId   = (int) $authUser['id'];
$input    = Response::requestJson();
$pdo      = Database::connection();

$firstName = trim((string) ($input['first_name'] ?? ''));
$lastName  = trim((string) ($input['last_name'] ?? ''));
$email     = trim((string) ($input['email'] ?? ''));
$phone     = trim((string) ($input['phone'] ?? ''));
$language  = in_array($input['language'] ?? '', ['bn', 'en'], true) ? $input['language'] : 'bn';

if ($firstName === '') {
    Response::error('First name is required.', 422);
}

if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    Response::error('Invalid email address.', 422);
}

$pdo->prepare(
    'UPDATE users
     SET first_name = :fn,
         last_name = :ln,
         email = :em,
         phone = :ph,
         language = :lang,
         updated_at = NOW()
     WHERE id = :id'
)->execute([
    ':fn'   => $firstName,
    ':ln'   => $lastName !== '' ? $lastName : null,
    ':em'   => $email !== '' ? $email : null,
    ':ph'   => $phone !== '' ? $phone : null,
    ':lang' => $language,
    ':id'   => $userId,
]);

$updated = UserModel::findById($userId);

Response::json([
    'message' => 'Profile updated successfully.',
    'user'    => $updated ? UserModel::sanitize($updated) : null,
]);

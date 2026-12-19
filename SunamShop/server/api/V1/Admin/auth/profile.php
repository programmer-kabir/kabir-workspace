<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$user   = AuthMiddleware::requireAuth('admin');

if ($method === 'GET') {
    unset($user['permissions'], $user['current_token_id']);
    Response::json(['user' => UserModel::sanitize($user)]);
}

if ($method !== 'POST' && $method !== 'PUT') {
    Response::error('Method not allowed.', 405);
}

$input = Response::requestJson();

$firstName = trim((string) ($input['first_name'] ?? $user['first_name']));
if ($firstName === '') {
    Response::error('First name is required.', 422, ['first_name' => 'Required']);
}

$prefix   = isset($input['prefix']) ? trim((string) $input['prefix']) : $user['prefix'];
$lastName = isset($input['last_name']) ? trim((string) $input['last_name']) : $user['last_name'];
$email    = isset($input['email']) ? trim((string) $input['email']) : $user['email'];
$language = isset($input['language']) && in_array($input['language'], ['bn', 'en'], true)
    ? $input['language']
    : $user['language'];

$moreInfo = is_array($input['more_info'] ?? null)
    ? $input['more_info']
    : (json_decode((string) ($user['more_info_json'] ?? '{}'), true) ?: []);

$bankDetails = is_array($input['bank_details'] ?? null)
    ? $input['bank_details']
    : (json_decode((string) ($user['bank_details_json'] ?? '{}'), true) ?: []);

$photoPath = $user['profile_photo'];
if (!empty($_FILES['profile_photo']['tmp_name'])) {
    $maxBytes = (int) Config::get('MAX_UPLOAD_BYTES', '20971520');
    if ((int) $_FILES['profile_photo']['size'] > $maxBytes) {
        Response::error('Profile photo exceeds 20 MB limit.', 422);
    }
    $ext = strtolower(pathinfo((string) $_FILES['profile_photo']['name'], PATHINFO_EXTENSION));
    if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
        Response::error('Unsupported image format.', 422);
    }
    $uploadDir = dirname(__DIR__, 4) . '/public/uploads/avatars';
    if (!is_dir($uploadDir)) {
        mkdir($uploadDir, 0755, true);
    }
    $filename = 'avatar_' . $user['id'] . '_' . time() . '.' . $ext;
    if (move_uploaded_file($_FILES['profile_photo']['tmp_name'], $uploadDir . '/' . $filename)) {
        $photoPath = 'uploads/avatars/' . $filename;
    }
}

$pdo = Database::connection();
$pdo->beginTransaction();
try {
    $pdo->prepare(
        'UPDATE users
         SET prefix = :prefix, first_name = :first_name, last_name = :last_name,
             email = :email, language = :language, profile_photo = :photo
         WHERE id = :id'
    )->execute([
        ':prefix'     => $prefix,
        ':first_name' => $firstName,
        ':last_name'  => $lastName,
        ':email'      => $email,
        ':language'   => $language,
        ':photo'      => $photoPath,
        ':id'         => $user['id'],
    ]);

    $pdo->prepare(
        'INSERT INTO staff_profiles (user_id, more_info_json, bank_details_json)
         VALUES (:uid, :more_info, :bank)
         ON DUPLICATE KEY UPDATE
            more_info_json = VALUES(more_info_json),
            bank_details_json = VALUES(bank_details_json)'
    )->execute([
        ':uid'       => $user['id'],
        ':more_info' => json_encode($moreInfo, JSON_UNESCAPED_UNICODE),
        ':bank'      => json_encode($bankDetails, JSON_UNESCAPED_UNICODE),
    ]);

    $pdo->commit();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    throw $e;
}

$updated = UserModel::findById((int) $user['id']);
Response::json([
    'message' => 'Profile updated successfully.',
    'user'    => UserModel::sanitize($updated),
]);

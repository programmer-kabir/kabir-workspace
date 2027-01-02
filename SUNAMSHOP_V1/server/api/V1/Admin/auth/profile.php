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

$oldPhoto = $user['profile_photo'] ?? null;
$photoPath = $oldPhoto;
$newPhotoUploaded = null;
if (isset($_FILES['profile_photo']) && is_array($_FILES['profile_photo'])) {
    $pf  = $_FILES['profile_photo'];
    $err = (int) ($pf['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($err !== UPLOAD_ERR_NO_FILE) {
        if ($err !== UPLOAD_ERR_OK) {
            Response::error('Profile photo upload failed (check file size limit).', 422);
        }
        $maxBytes = (int) Config::get('MAX_UPLOAD_BYTES', '20971520');
        $size     = (int) ($pf['size'] ?? 0);
        $tmp      = (string) ($pf['tmp_name'] ?? '');
        if ($size <= 0 || $size > $maxBytes) {
            Response::error('Profile photo must be between 1 byte and 20 MB.', 422);
        }
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            Response::error('Invalid profile photo upload.', 422);
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime  = $finfo->file($tmp) ?: '';
        $extMap = [
            'image/jpeg' => 'jpg',
            'image/png'  => 'png',
            'image/webp' => 'webp',
            'image/gif'  => 'gif',
        ];
        if (!isset($extMap[$mime])) {
            Response::error('Unsupported image format (use JPG, PNG, WEBP, or GIF).', 422);
        }
        $uploadDir = ImageService::publicRoot() . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'avatars';
        if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
            Response::error('Unable to create avatars upload folder.', 500);
        }
        $filename = 'avatar_' . $user['id'] . '_' . time() . '_' . bin2hex(random_bytes(3)) . '.' . $extMap[$mime];
        if (!move_uploaded_file($tmp, $uploadDir . DIRECTORY_SEPARATOR . $filename)) {
            Response::error('Failed to store profile photo.', 500);
        }
        $newPhotoUploaded = 'uploads/avatars/' . $filename;
        $photoPath        = $newPhotoUploaded;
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
    if ($newPhotoUploaded !== null) {
        ImageService::deleteRelativeFile($newPhotoUploaded);
    }
    throw $e;
}

if ($newPhotoUploaded !== null && !empty($oldPhoto) && $oldPhoto !== $newPhotoUploaded) {
    ImageService::deleteRelativeFile((string) $oldPhoto);
}

$updated = UserModel::findById((int) $user['id']);
Response::json([
    'message' => 'Profile updated successfully.',
    'user'    => UserModel::sanitize($updated),
]);

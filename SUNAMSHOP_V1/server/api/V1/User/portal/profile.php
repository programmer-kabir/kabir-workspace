<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('user');
$userId   = (int) $authUser['id'];
$input    = $_POST !== [] ? $_POST : Response::requestJson();
$pdo      = Database::connection();

$firstName = trim((string) ($input['first_name'] ?? ''));
$lastName  = trim((string) ($input['last_name'] ?? ''));
$email     = trim((string) ($input['email'] ?? ''));
$rawPhone  = trim((string) ($input['phone'] ?? ''));
$phone     = $rawPhone !== '' ? InvestorService::normalizeBdPhone($rawPhone) : '';
$language  = in_array($input['language'] ?? '', ['bn', 'en'], true) ? $input['language'] : 'bn';

if ($firstName === '') {
    Response::error('First name is required.', 422);
}

if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    Response::error('Invalid email address.', 422);
}

if ($phone !== '' && preg_match('/^01[3-9]\d{8}$/', $phone) !== 1) {
    Response::error('Invalid Bangladeshi mobile number.', 422);
}

if ($email !== '') {
    $emChk = $pdo->prepare('SELECT id FROM users WHERE email = :em AND id <> :id LIMIT 1');
    $emChk->execute([':em' => $email, ':id' => $userId]);
    if ($emChk->fetchColumn()) {
        Response::error('This email address is already in use by another account.', 409);
    }
}

if ($phone !== '') {
    $phChk = $pdo->prepare('SELECT id FROM users WHERE phone = :ph AND id <> :id LIMIT 1');
    $phChk->execute([':ph' => $phone, ':id' => $userId]);
    if ($phChk->fetchColumn()) {
        Response::error('This mobile number is already in use by another account.', 409);
    }
}

$kycDir = InvestorService::kycDocsPath();
$newPhotoFile = null;
$removePhoto = !empty($input['remove_photo']) && (string) $input['remove_photo'] !== '0';
$oldPhotoFile = (string) ($authUser['profile_photo'] ?? '');

if (!$removePhoto && !empty($_FILES['profile_photo']) && ($_FILES['profile_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
    try {
        $newPhotoFile = InvestorService::sanitizeAndStoreImage($_FILES['profile_photo'], $kycDir);
    } catch (RuntimeException $e) {
        Response::error($e->getMessage(), 422);
    }
}

try {
    $sql = 'UPDATE users
            SET first_name = :fn,
                last_name = :ln,
                email = :em,
                phone = :ph,
                language = :lang';
    $params = [
        ':fn'   => $firstName,
        ':ln'   => $lastName !== '' ? $lastName : null,
        ':em'   => $email !== '' ? $email : null,
        ':ph'   => $phone !== '' ? $phone : null,
        ':lang' => $language,
        ':id'   => $userId,
    ];

    if ($newPhotoFile !== null) {
        $sql .= ', profile_photo = :photo';
        $params[':photo'] = $newPhotoFile;
    } elseif ($removePhoto) {
        $sql .= ', profile_photo = NULL';
    }

    $sql .= ', updated_at = NOW() WHERE id = :id';
    $pdo->prepare($sql)->execute($params);

    if (($newPhotoFile !== null && $oldPhotoFile !== '' && $oldPhotoFile !== $newPhotoFile) || ($removePhoto && $oldPhotoFile !== '')) {
        if (str_starts_with($oldPhotoFile, 'uploads/')) {
            ImageService::deleteRelativeFile($oldPhotoFile);
        } else {
            $oldPath = $kycDir . DIRECTORY_SEPARATOR . basename($oldPhotoFile);
            if (is_file($oldPath)) {
                @unlink($oldPath);
            }
        }
    }
} catch (Throwable $e) {
    if ($newPhotoFile !== null) {
        InvestorService::cleanupFiles([$kycDir . DIRECTORY_SEPARATOR . $newPhotoFile]);
    }
    error_log('User profile update error: ' . $e->getMessage());
    Response::error('Failed to update profile. Please try again.', 500);
}

$updated = UserModel::findById($userId);

Response::json([
    'message' => 'Profile updated successfully.',
    'user'    => $updated ? UserModel::sanitize($updated) : null,
]);

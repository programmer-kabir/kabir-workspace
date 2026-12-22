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
$phone     = trim((string) ($input['phone'] ?? ''));
$language  = in_array($input['language'] ?? '', ['bn', 'en'], true) ? $input['language'] : 'bn';

if ($firstName === '') {
    Response::error('First name is required.', 422);
}

if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    Response::error('Invalid email address.', 422);
}

$kycDir = InvestorService::kycDocsPath();
$newPhotoFile = null;
$oldPhotoFile = (string) ($authUser['profile_photo'] ?? '');

if (!empty($_FILES['profile_photo']) && ($_FILES['profile_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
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
    }

    $sql .= ', updated_at = NOW() WHERE id = :id';
    $pdo->prepare($sql)->execute($params);

    if ($newPhotoFile !== null && $oldPhotoFile !== '' && $oldPhotoFile !== $newPhotoFile) {
        $oldPath = $kycDir . DIRECTORY_SEPARATOR . basename($oldPhotoFile);
        if (is_file($oldPath)) {
            @unlink($oldPath);
        }
    }
} catch (Throwable $e) {
    if ($newPhotoFile !== null) {
        InvestorService::cleanupFiles([$kycDir . DIRECTORY_SEPARATOR . $newPhotoFile]);
    }
    Response::error($e->getMessage(), 500);
}

$updated = UserModel::findById($userId);

Response::json([
    'message' => 'Profile updated successfully.',
    'user'    => $updated ? UserModel::sanitize($updated) : null,
]);

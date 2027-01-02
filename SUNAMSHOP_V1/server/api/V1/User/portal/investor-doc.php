<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('user');
$userId   = (int) $authUser['id'];
$type     = trim((string) ($_GET['type'] ?? 'slip'));
$payId    = (int) ($_GET['payment_id'] ?? 0);

$pdo = Database::connection();

if ($type === 'profile_photo') {
    $stmt = $pdo->prepare('SELECT profile_photo FROM users WHERE id = :uid LIMIT 1');
    $stmt->execute([':uid' => $userId]);
    $filename = (string) ($stmt->fetchColumn() ?: '');
    if ($filename === '') {
        Response::error('Profile photo not found.', 404);
    }

    $isPublicUpload = str_starts_with($filename, 'uploads/');
    $baseDir = $isPublicUpload ? ImageService::publicRoot() : InvestorService::kycDocsPath();
    $realBase = realpath($baseDir);
    $candidate = $isPublicUpload
        ? ($baseDir . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, ltrim($filename, '/')))
        : ($baseDir . DIRECTORY_SEPARATOR . basename($filename));
    $realTarget = realpath($candidate);
    $expectedPrefix = $isPublicUpload
        ? ($realBase . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR)
        : ($realBase . DIRECTORY_SEPARATOR);
    if (
        $realBase === false ||
        $realTarget === false ||
        !str_starts_with($realTarget, $expectedPrefix) ||
        !is_file($realTarget)
    ) {
        Response::error('Profile photo file missing.', 404);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($realTarget) ?: 'image/jpeg';
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
        Response::error('Unsupported file type.', 403);
    }

    header('Content-Type: ' . $mime);
    header('Content-Length: ' . (string) filesize($realTarget));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    readfile($realTarget);
    exit;
}

if ($type === 'slip') {
    if ($payId > 0) {
        $stmt = $pdo->prepare(
            'SELECT p.slip_file
             FROM investor_payments p
             INNER JOIN investors i ON i.id = p.investor_id
             WHERE p.id = :pid AND i.user_id = :uid
             LIMIT 1'
        );
        $stmt->execute([':pid' => $payId, ':uid' => $userId]);
    } else {
        $stmt = $pdo->prepare(
            'SELECT p.slip_file
             FROM investor_payments p
             INNER JOIN investors i ON i.id = p.investor_id
             WHERE i.user_id = :uid
             ORDER BY p.id DESC
             LIMIT 1'
        );
        $stmt->execute([':uid' => $userId]);
    }
    $filename = (string) ($stmt->fetchColumn() ?: '');
    if ($filename === '') {
        Response::error('Payment slip not found.', 404);
    }

    $baseDir = InvestorService::kycDocsPath();
    $realBase = realpath($baseDir);
    $realTarget = realpath($baseDir . DIRECTORY_SEPARATOR . basename($filename));
    if (
        $realBase === false ||
        $realTarget === false ||
        !str_starts_with($realTarget, $realBase . DIRECTORY_SEPARATOR) ||
        !is_file($realTarget)
    ) {
        Response::error('Payment slip file missing.', 404);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($realTarget) ?: 'application/octet-stream';
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], true)) {
        Response::error('Unsupported file type.', 403);
    }

    header('Content-Type: ' . $mime);
    header('Content-Length: ' . (string) filesize($realTarget));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, max-age=300');
    readfile($realTarget);
    exit;
}

Response::error('Unsupported document type.', 422);

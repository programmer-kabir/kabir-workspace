<?php

declare(strict_types=1);

$user = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($user, ['investor.view', 'investor.manage']);

if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$pdo = Database::connection();
$investorId = (int) ($_GET['investor_id'] ?? 0);
$docType = trim((string) ($_GET['doc_type'] ?? ''));

$allowedDocs = ['nid_front', 'nid_back', 'investor_photo', 'slip', 'signature'];
if ($investorId <= 0 || !in_array($docType, $allowedDocs, true)) {
    Response::error('Invalid document request.', 400);
}

$filename = '';
$baseDir = InvestorService::kycDocsPath();

if ($docType === 'slip') {
    $stmt = $pdo->prepare('SELECT slip_file FROM investor_payments WHERE investor_id = :iid ORDER BY id DESC LIMIT 1');
    $stmt->execute([':iid' => $investorId]);
    $filename = (string) ($stmt->fetchColumn() ?: '');
} else {
    $col = match ($docType) {
        'nid_front'      => 'nid_front',
        'nid_back'       => 'nid_back',
        'investor_photo' => 'investor_photo',
        'signature'      => 'signature_file',
    };
    if ($docType === 'signature') {
        $baseDir = InvestorService::signaturesPath();
    }
    $stmt = $pdo->prepare("SELECT {$col} AS doc_file FROM investors WHERE id = :iid LIMIT 1");
    $stmt->execute([':iid' => $investorId]);
    $filename = (string) ($stmt->fetchColumn() ?: '');
}

if ($filename === '') {
    Response::error('Document not uploaded.', 404);
}

$safeName = basename($filename);
$realBase = realpath($baseDir);
$realTarget = realpath($baseDir . DIRECTORY_SEPARATOR . $safeName);

if (
    $realBase === false ||
    $realTarget === false ||
    !str_starts_with($realTarget, $realBase . DIRECTORY_SEPARATOR) ||
    !is_file($realTarget)
) {
    Response::error('Document file not found.', 404);
}

$finfo = new finfo(FILEINFO_MIME_TYPE);
$mime = $finfo->file($realTarget) ?: 'application/octet-stream';
if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
    Response::error('Unsupported file type.', 403);
}

header('Content-Type: ' . $mime);
header('Content-Length: ' . (string) filesize($realTarget));
header('Content-Disposition: inline; filename="' . $docType . '-' . $investorId . '"');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, no-store');
readfile($realTarget);
exit;

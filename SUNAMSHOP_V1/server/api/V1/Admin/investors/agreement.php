<?php

declare(strict_types=1);

$user   = AuthMiddleware::requireAuth('admin');
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo    = Database::connection();

$baseDir = InvestorService::serverRoot() . DIRECTORY_SEPARATOR . 'private_storage' . DIRECTORY_SEPARATOR . 'agreements';
$fileName = 'company-agreement.pdf';
$targetPath = $baseDir . DIRECTORY_SEPARATOR . $fileName;

function agreementHasPerm(array $user, string $perm): bool
{
    $perms = $user['permissions'] ?? [];
    return in_array('*', $perms, true) || in_array($perm, $perms, true);
}

function agreementResolveExisting(string $baseDir, string $fileName): ?string
{
    $realBase = realpath($baseDir);
    $realTarget = realpath($baseDir . DIRECTORY_SEPARATOR . $fileName);
    if (
        $realBase === false ||
        $realTarget === false ||
        !str_starts_with($realTarget, $realBase . DIRECTORY_SEPARATOR) ||
        !is_file($realTarget)
    ) {
        return null;
    }
    return $realTarget;
}

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($user, ['agreement.view', 'agreement.manage']);
    $mode = strtolower(trim((string) ($_GET['mode'] ?? 'meta')));
    $realFile = agreementResolveExisting($baseDir, $fileName);

    if ($mode === 'meta') {
        $canManage = agreementHasPerm($user, 'agreement.manage');
        if ($realFile === null) {
            Response::json([
                'exists'     => false,
                'filename'   => $fileName,
                'size_bytes' => 0,
                'updated_at' => null,
                'mime_type'  => null,
                'can_manage' => $canManage,
            ]);
        }

        $mtime = filemtime($realFile);
        Response::json([
            'exists'     => true,
            'filename'   => $fileName,
            'size_bytes' => (int) filesize($realFile),
            'updated_at' => $mtime ? date('Y-m-d H:i:s', $mtime) : null,
            'mime_type'  => 'application/pdf',
            'can_manage' => $canManage,
        ]);
    }

    if ($realFile === null) {
        Response::error('Company agreement PDF not found on server.', 404);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($realFile) ?: 'application/octet-stream';
    if ($mime !== 'application/pdf') {
        Response::error('Stored file is not a valid PDF.', 403);
    }

    $disposition = $mode === 'download' ? 'attachment' : 'inline';
    $downloadName = $mode === 'download' ? 'SUNAMSHOP-Company-Agreement.pdf' : $fileName;

    header('Content-Type: application/pdf');
    header('Content-Length: ' . (string) filesize($realFile));
    header('Content-Disposition: ' . $disposition . '; filename="' . $downloadName . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    readfile($realFile);
    exit;
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($user, 'agreement.manage');

    if (!isset($_FILES['agreement_pdf']) || !is_array($_FILES['agreement_pdf'])) {
        Response::error('Please choose a PDF file to upload.', 422);
    }

    $file = $_FILES['agreement_pdf'];
    $errCode = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($errCode !== UPLOAD_ERR_OK) {
        $msg = match ($errCode) {
            UPLOAD_ERR_INI_SIZE, UPLOAD_ERR_FORM_SIZE => 'Uploaded PDF exceeds server size limit.',
            UPLOAD_ERR_NO_FILE => 'No PDF file was uploaded.',
            default => 'Failed to receive uploaded file.',
        };
        Response::error($msg, 422);
    }

    $maxBytes = (int) Config::get('MAX_UPLOAD_BYTES', '20971520');
    $size = (int) ($file['size'] ?? 0);
    if ($size <= 0 || $size > $maxBytes) {
        $maxMb = round($maxBytes / (1024 * 1024), 1);
        Response::error("PDF size must be between 1 byte and {$maxMb} MB.", 422);
    }

    $origName = (string) ($file['name'] ?? '');
    $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
    if ($ext !== 'pdf') {
        Response::error('Only .pdf files are allowed.', 422);
    }

    $tmpUpload = (string) ($file['tmp_name'] ?? '');
    if ($tmpUpload === '' || !is_uploaded_file($tmpUpload)) {
        Response::error('Invalid uploaded file source.', 422);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($tmpUpload) ?: '';
    if ($mime !== 'application/pdf') {
        Response::error('Uploaded file MIME type must be application/pdf.', 422);
    }

    $fh = fopen($tmpUpload, 'rb');
    $magic = $fh ? fread($fh, 5) : '';
    if ($fh) {
        fclose($fh);
    }
    if ($magic !== '%PDF-') {
        Response::error('Uploaded file is not a valid PDF document.', 422);
    }

    if (!is_dir($baseDir) && !mkdir($baseDir, 0755, true) && !is_dir($baseDir)) {
        Response::error('Unable to create private agreements directory.', 500);
    }

    $realBase = realpath($baseDir);
    if ($realBase === false) {
        Response::error('Private agreements directory is inaccessible.', 500);
    }

    $existed = is_file($targetPath);
    $tmpDest = $realBase . DIRECTORY_SEPARATOR . 'company-agreement-' . bin2hex(random_bytes(6)) . '.tmp';
    if (!move_uploaded_file($tmpUpload, $tmpDest)) {
        Response::error('Failed to store uploaded PDF on server.', 500);
    }

    @chmod($tmpDest, 0644);
    if (!@rename($tmpDest, $realBase . DIRECTORY_SEPARATOR . $fileName)) {
        @unlink($tmpDest);
        Response::error('Failed to replace existing agreement PDF.', 500);
    }

    try {
        InvestorService::writeAuditLog($pdo, (int) $user['id'], $existed ? 'agreement_replaced' : 'agreement_uploaded', null, [
            'filename'      => $fileName,
            'original_name' => mb_substr(basename($origName), 0, 150),
            'size_bytes'    => $size,
        ]);
    } catch (Throwable) {
        // Non-blocking audit log
    }

    $finalPath = $realBase . DIRECTORY_SEPARATOR . $fileName;
    $mtime = filemtime($finalPath);

    Response::json([
        'message'    => $existed ? 'Company agreement replaced successfully.' : 'Company agreement uploaded successfully.',
        'exists'     => true,
        'filename'   => $fileName,
        'size_bytes' => (int) filesize($finalPath),
        'updated_at' => $mtime ? date('Y-m-d H:i:s', $mtime) : null,
        'mime_type'  => 'application/pdf',
        'can_manage' => true,
    ]);
}

Response::error('Method not allowed.', 405);

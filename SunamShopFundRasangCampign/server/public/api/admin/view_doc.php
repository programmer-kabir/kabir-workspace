<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('GET');

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, false);

    $investorId = (int) ($_GET['investor_id'] ?? 0);
    $docType = trim((string) ($_GET['doc_type'] ?? ''));
    $paymentId = (int) ($_GET['payment_id'] ?? 0);

    $allowedDocs = ['nid_front', 'nid_back', 'investor_photo', 'slip', 'signature'];
    if ($investorId <= 0 || !in_array($docType, $allowedDocs, true)) {
        json_error('Invalid document request.', 400);
    }

    $isSuper = ($admin['role'] ?? '') === 'super_admin';
    if (!$isSuper && $docType !== 'investor_photo') {
        json_error('এই ডকুমেন্টটি শুধুমাত্র সুপার অ্যাডমিনের জন্য সংরক্ষিত।', 403);
    }

    $filename = '';
    $baseDir = KYC_DOCS_PATH;

    if ($docType === 'slip') {
        if ($paymentId > 0) {
            $stmt = $pdo->prepare('SELECT slip_file FROM payments WHERE id = :pid AND investor_id = :iid LIMIT 1');
            $stmt->execute([':pid' => $paymentId, ':iid' => $investorId]);
        } else {
            $stmt = $pdo->prepare('SELECT slip_file FROM payments WHERE investor_id = :iid ORDER BY id DESC LIMIT 1');
            $stmt->execute([':iid' => $investorId]);
        }
        $filename = (string) ($stmt->fetchColumn() ?: '');
    } else {
        $col = match ($docType) {
            'nid_front'      => 'nid_front',
            'nid_back'       => 'nid_back',
            'investor_photo' => 'investor_photo',
            'signature'      => 'signature_file',
        };
        if ($docType === 'signature') {
            $baseDir = SIGNATURES_PATH;
        }
        $stmt = $pdo->prepare("SELECT {$col} AS doc_file, added_by_admin_id FROM investors WHERE id = :iid LIMIT 1");
        $stmt->execute([':iid' => $investorId]);
        $row = $stmt->fetch();
        if ($row && !$isSuper && (int) ($row['added_by_admin_id'] ?? 0) !== (int) $admin['id']) {
            json_error('আপনি শুধুমাত্র আপনার নিজের যুক্ত করা লিডের ছবি দেখতে পারবেন।', 403);
        }
        $filename = (string) ($row['doc_file'] ?? '');
    }

    if ($filename === '') {
        json_error('Document not uploaded.', 404);
    }

    // Strictly prevent path traversal via basename() + realpath() containment check
    $safeName = basename($filename);
    $realBase = realpath($baseDir);
    $realTarget = realpath($baseDir . DIRECTORY_SEPARATOR . $safeName);

    if (
        $realBase === false ||
        $realTarget === false ||
        !str_starts_with($realTarget, $realBase . DIRECTORY_SEPARATOR) ||
        !is_file($realTarget)
    ) {
        json_error('Document file not found.', 404);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($realTarget) ?: 'application/octet-stream';
    if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
        json_error('Unsupported stored file type.', 403);
    }

    header('Content-Type: ' . $mime);
    header('Content-Length: ' . (string) filesize($realTarget));
    header('Content-Disposition: inline; filename="' . $docType . '-' . $investorId . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    readfile($realTarget);
} catch (Throwable $e) {
    error_log('Admin view_doc error: ' . $e->getMessage());
    json_error('Unable to load document.', 500);
}

<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

function contactDocsPublicRoot(): string
{
    return ImageService::publicRoot();
}

function contactDocsVerifyOwnership(PDO $pdo, int $businessId, int $contactId): array
{
    $stmt = $pdo->prepare('SELECT id, type FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $contactId, ':biz' => $businessId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        Response::error('Contact not found.', 404);
    }
    return $row;
}

if ($method === 'GET') {
    $contactId = (int) ($_GET['contact_id'] ?? 0);
    if ($contactId <= 0) {
        Response::error('contact_id is required.', 422);
    }
    $contact = contactDocsVerifyOwnership($pdo, $businessId, $contactId);
    PermissionMiddleware::requireAnyPermission(
        $authUser,
        $contact['type'] === 'supplier'
            ? ['supplier.view']
            : ($contact['type'] === 'both' ? ['customer.view', 'supplier.view'] : ['customer.view'])
    );

    $nameExpr = UserModel::nameExpr('u');
    $stmt = $pdo->prepare(
        "SELECT d.id, d.contact_id, d.title, d.note, d.file_path, d.file_name, d.created_at,
                {$nameExpr} AS created_by_name
         FROM contact_documents d
         LEFT JOIN users u ON u.id = d.created_by
         WHERE d.business_id = :biz AND d.contact_id = :cid
         ORDER BY d.id DESC"
    );
    $stmt->execute([':biz' => $businessId, ':cid' => $contactId]);

    Response::json(['documents' => $stmt->fetchAll(PDO::FETCH_ASSOC)]);
}

if ($method === 'POST') {
    $isMultipart = !empty($_POST) || !empty($_FILES);
    $input = $isMultipart ? $_POST : Response::requestJson();
    $contactId = (int) ($input['contact_id'] ?? 0);
    $title = trim((string) ($input['title'] ?? ''));
    $note = trim((string) ($input['note'] ?? ''));

    if ($contactId <= 0 || $title === '') {
        Response::error('contact_id and title are required.', 422);
    }

    $contact = contactDocsVerifyOwnership($pdo, $businessId, $contactId);
    PermissionMiddleware::requireAnyPermission(
        $authUser,
        $contact['type'] === 'supplier'
            ? ['supplier.update']
            : ($contact['type'] === 'both' ? ['customer.update', 'supplier.update'] : ['customer.update'])
    );

    $filePath = null;
    $origName = null;
    if (isset($_FILES['file']) && is_array($_FILES['file'])) {
        $f = $_FILES['file'];
        $err = (int) ($f['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($err !== UPLOAD_ERR_NO_FILE) {
            if ($err !== UPLOAD_ERR_OK) {
                Response::error('File upload failed (check size limit).', 422);
            }
            $size = (int) ($f['size'] ?? 0);
            $tmp = (string) ($f['tmp_name'] ?? '');
            if ($size <= 0 || $size > 10 * 1024 * 1024) {
                Response::error('Document size must be between 1 byte and 10 MB.', 422);
            }
            if ($tmp === '' || !is_uploaded_file($tmp)) {
                Response::error('Invalid uploaded file source.', 422);
            }
            $finfo = new finfo(FILEINFO_MIME_TYPE);
            $mime = $finfo->file($tmp) ?: '';
            $extMap = [
                'application/pdf' => 'pdf',
                'image/jpeg'      => 'jpg',
                'image/png'       => 'png',
                'image/webp'      => 'webp',
            ];
            if (!isset($extMap[$mime])) {
                Response::error('Only PDF, JPG, PNG, or WEBP files are allowed.', 422);
            }

            $publicRoot = contactDocsPublicRoot();
            $dir = $publicRoot . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'contacts' . DIRECTORY_SEPARATOR . 'docs';
            if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
                Response::error('Unable to create documents folder.', 500);
            }
            $fname = 'cdoc_' . $businessId . '_' . $contactId . '_' . bin2hex(random_bytes(6)) . '.' . $extMap[$mime];
            if (!move_uploaded_file($tmp, $dir . DIRECTORY_SEPARATOR . $fname)) {
                Response::error('Failed to save uploaded document.', 500);
            }
            $filePath = 'uploads/contacts/docs/' . $fname;
            $origName = mb_substr(basename((string) ($f['name'] ?? $fname)), 0, 200);
        }
    }

    try {
        $pdo->prepare(
            'INSERT INTO contact_documents (business_id, contact_id, title, note, file_path, file_name, created_by)
             VALUES (:biz, :cid, :title, :note, :fp, :fn, :uid)'
        )->execute([
            ':biz'   => $businessId,
            ':cid'   => $contactId,
            ':title' => mb_substr($title, 0, 200),
            ':note'  => $note !== '' ? $note : null,
            ':fp'    => $filePath,
            ':fn'    => $origName,
            ':uid'   => (int) $authUser['id'],
        ]);
    } catch (Throwable $e) {
        if ($filePath !== null) {
            ImageService::deleteRelativeFile($filePath);
        }
        throw $e;
    }

    Response::json(['id' => (int) $pdo->lastInsertId(), 'message' => 'Document/note saved successfully.'], 201);
}

if ($method === 'DELETE') {
    $docId = (int) ($_GET['id'] ?? 0);
    if ($docId <= 0) {
        Response::error('Document id is required.', 422);
    }

    $stmt = $pdo->prepare('SELECT id, contact_id, file_path FROM contact_documents WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $docId, ':biz' => $businessId]);
    $doc = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$doc) {
        Response::error('Document not found.', 404);
    }

    $contact = contactDocsVerifyOwnership($pdo, $businessId, (int) $doc['contact_id']);
    PermissionMiddleware::requireAnyPermission(
        $authUser,
        $contact['type'] === 'supplier'
            ? ['supplier.update']
            : ($contact['type'] === 'both' ? ['customer.update', 'supplier.update'] : ['customer.update'])
    );

    $pdo->prepare('DELETE FROM contact_documents WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $docId, ':biz' => $businessId]);

    if (!empty($doc['file_path'])) {
        $baseDir = realpath(contactDocsPublicRoot() . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'contacts' . DIRECTORY_SEPARATOR . 'docs');
        $target = realpath(contactDocsPublicRoot() . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, ltrim((string) $doc['file_path'], '/')));
        if ($baseDir !== false && $target !== false && str_starts_with($target, $baseDir . DIRECTORY_SEPARATOR) && is_file($target)) {
            @unlink($target);
        }
    }

    Response::json(['message' => 'Document deleted successfully.']);
}

Response::error('Method not allowed.', 405);

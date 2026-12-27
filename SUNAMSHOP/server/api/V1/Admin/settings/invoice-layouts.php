<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

$allowedDesigns = ['classic', 'elegant', 'detailed', 'columnize_taxes', 'slim', 'slim2'];

if ($method === 'GET') {
    $id = (int) ($_GET['id'] ?? 0);
    if ($id > 0) {
        $stmt = $pdo->prepare('SELECT * FROM invoice_layouts WHERE id = :id AND business_id = :biz LIMIT 1');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Invoice layout not found.', 404);
        }
        $row['settings'] = is_string($row['settings_json'])
            ? (json_decode($row['settings_json'], true) ?? [])
            : [];
        Response::json(['layout' => $row]);
    }

    $stmt = $pdo->prepare('SELECT * FROM invoice_layouts WHERE business_id = :biz ORDER BY is_default DESC, id ASC');
    $stmt->execute([':biz' => $businessId]);
    $rows = array_map(function (array $r): array {
        $r['settings'] = is_string($r['settings_json']) ? (json_decode($r['settings_json'], true) ?? []) : [];
        return $r;
    }, $stmt->fetchAll());
    Response::json(['layouts' => $rows]);
}

if ($method === 'POST' || $method === 'PUT') {
    $input = Response::requestJson();
    if (!empty($_POST['payload']) && is_string($_POST['payload'])) {
        $decoded = json_decode($_POST['payload'], true);
        if (is_array($decoded)) {
            $input = $decoded;
        }
    }

    $id        = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name      = trim((string) ($input['name'] ?? ''));
    $design    = in_array($input['design'] ?? '', $allowedDesigns, true) ? $input['design'] : 'classic';
    $isDefault = !empty($input['is_default']) ? 1 : 0;

    if ($name === '') {
        Response::error('Layout name is required.', 422);
    }

    $existing = null;
    $existingSettings = [];
    if ($id > 0) {
        $exStmt = $pdo->prepare('SELECT * FROM invoice_layouts WHERE id = :id AND business_id = :biz LIMIT 1');
        $exStmt->execute([':id' => $id, ':biz' => $businessId]);
        $existing = $exStmt->fetch(PDO::FETCH_ASSOC);
        if (!$existing) {
            Response::error('Invoice layout not found.', 404);
        }
        $existingSettings = is_string($existing['settings_json'] ?? null)
            ? (json_decode($existing['settings_json'], true) ?? [])
            : [];
    }

    $uploadLayoutImg = static function (string $field, string $prefix, int $maxBytes): ?string {
        if (!isset($_FILES[$field]) || !is_array($_FILES[$field])) {
            return null;
        }
        $file = $_FILES[$field];
        $err  = (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($err === UPLOAD_ERR_NO_FILE) {
            return null;
        }
        if ($err !== UPLOAD_ERR_OK) {
            Response::error("Upload failed for {$field} (check file size).", 422);
        }
        $size = (int) ($file['size'] ?? 0);
        $tmp  = (string) ($file['tmp_name'] ?? '');
        if ($size <= 0 || $size > $maxBytes) {
            Response::error("File {$field} exceeds allowed size limit.", 422);
        }
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            Response::error("Invalid upload for {$field}.", 422);
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($tmp) ?: '';
        $extMap = [
            'image/jpeg' => 'jpg',
            'image/png'  => 'png',
            'image/webp' => 'webp',
            'image/gif'  => 'gif',
        ];
        if (!isset($extMap[$mime])) {
            Response::error("Unsupported image format for {$field} (use JPG, PNG, WEBP, or GIF).", 422);
        }
        $dir = ImageService::publicRoot() . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'logos';
        if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
            Response::error('Unable to create logos upload folder.', 500);
        }
        $fname = $prefix . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extMap[$mime];
        if (!move_uploaded_file($tmp, $dir . DIRECTORY_SEPARATOR . $fname)) {
            Response::error("Failed to store {$field} image.", 500);
        }
        return 'uploads/logos/' . $fname;
    };

    $newUploads = [];
    $logoPath       = $uploadLayoutImg('logo', 'layout_logo', 2 * 1024 * 1024);
    if ($logoPath) $newUploads[] = $logoPath;
    $letterheadPath = $uploadLayoutImg('letterhead', 'layout_lh', 2 * 1024 * 1024);
    if ($letterheadPath) $newUploads[] = $letterheadPath;
    $watermarkPath  = $uploadLayoutImg('watermark', 'layout_wm', 2 * 1024 * 1024);
    if ($watermarkPath) $newUploads[] = $watermarkPath;

    $incomingSettings = is_array($input['settings'] ?? null) ? $input['settings'] : [];
    $mergedSettings   = array_merge($existingSettings, $incomingSettings);
    $oldFilesToDelete = [];

    $removeLogo = !$logoPath && !empty($input['remove_logo']);
    if ($logoPath && !empty($existing['logo'])) {
        $oldFilesToDelete[] = (string) $existing['logo'];
    } elseif ($removeLogo && !empty($existing['logo'])) {
        $oldFilesToDelete[] = (string) $existing['logo'];
    }
    if ($letterheadPath) {
        if (!empty($existingSettings['letterhead_path'])) $oldFilesToDelete[] = (string) $existingSettings['letterhead_path'];
        $mergedSettings['letterhead_path'] = $letterheadPath;
    } elseif (!empty($input['remove_letterhead'])) {
        if (!empty($existingSettings['letterhead_path'])) $oldFilesToDelete[] = (string) $existingSettings['letterhead_path'];
        $mergedSettings['letterhead_path'] = '';
    }
    if ($watermarkPath) {
        if (!empty($existingSettings['watermark_path'])) $oldFilesToDelete[] = (string) $existingSettings['watermark_path'];
        $mergedSettings['watermark_path'] = $watermarkPath;
    } elseif (!empty($input['remove_watermark'])) {
        if (!empty($existingSettings['watermark_path'])) $oldFilesToDelete[] = (string) $existingSettings['watermark_path'];
        $mergedSettings['watermark_path'] = '';
    }

    try {
        $savedId = Database::transaction(function (PDO $db) use ($id, $businessId, $name, $design, $isDefault, $input, $existing, $logoPath, $removeLogo, $mergedSettings): int {
            if ($isDefault) {
                $db->prepare('UPDATE invoice_layouts SET is_default = 0 WHERE business_id = :biz')
                   ->execute([':biz' => $businessId]);
            }

            $params = [
                ':name'   => $name,
                ':design' => $design,
                ':header' => array_key_exists('header_text', $input) ? (string) ($input['header_text'] ?? '') : (string) ($existing['header_text'] ?? ''),
                ':footer' => array_key_exists('footer_text', $input) ? (string) ($input['footer_text'] ?? '') : (string) ($existing['footer_text'] ?? ''),
                ':slogo'  => array_key_exists('show_logo', $input) ? (!empty($input['show_logo']) ? 1 : 0) : (int) ($existing['show_logo'] ?? 0),
                ':sbiz'   => array_key_exists('show_business_name', $input) ? (!empty($input['show_business_name']) ? 1 : 0) : (int) ($existing['show_business_name'] ?? 0),
                ':sloc'   => array_key_exists('show_location_name', $input) ? (!empty($input['show_location_name']) ? 1 : 0) : (int) ($existing['show_location_name'] ?? 1),
                ':scust'  => array_key_exists('show_customer', $input) ? (!empty($input['show_customer']) ? 1 : 0) : (int) ($existing['show_customer'] ?? 1),
                ':spay'   => array_key_exists('show_payment_info', $input) ? (!empty($input['show_payment_info']) ? 1 : 0) : (int) ($existing['show_payment_info'] ?? 1),
                ':sqr'    => array_key_exists('show_qr_code', $input) ? (!empty($input['show_qr_code']) ? 1 : 0) : (int) ($existing['show_qr_code'] ?? 0),
                ':sjson'  => json_encode($mergedSettings, JSON_UNESCAPED_UNICODE),
                ':def'    => $isDefault,
            ];

            if ($id > 0) {
                $nextLogoSql = $removeLogo ? 'NULL' : 'COALESCE(:logo, logo)';
                $execParams = array_merge($params, [':id' => $id, ':biz' => $businessId]);
                if (!$removeLogo) {
                    $execParams[':logo'] = $logoPath;
                }
                $db->prepare(
                    "UPDATE invoice_layouts SET
                        name = :name, design = :design, header_text = :header, footer_text = :footer,
                        logo = {$nextLogoSql}, show_logo = :slogo, show_business_name = :sbiz,
                        show_location_name = :sloc, show_customer = :scust, show_payment_info = :spay,
                        show_qr_code = :sqr, settings_json = :sjson, is_default = :def
                     WHERE id = :id AND business_id = :biz"
                )->execute($execParams);
                return $id;
            }

            $db->prepare(
                'INSERT INTO invoice_layouts (
                    business_id, name, design, header_text, footer_text, logo,
                    show_logo, show_business_name, show_location_name, show_customer,
                    show_payment_info, show_qr_code, settings_json, is_default
                 ) VALUES (
                    :biz, :name, :design, :header, :footer, :logo,
                    :slogo, :sbiz, :sloc, :scust, :spay, :sqr, :sjson, :def
                 )'
            )->execute(array_merge($params, [':biz' => $businessId, ':logo' => $logoPath]));
            return (int) $db->lastInsertId();
        });
    } catch (Throwable $e) {
        foreach ($newUploads as $nu) {
            ImageService::deleteRelativeFile($nu);
        }
        throw $e;
    }

    foreach ($oldFilesToDelete as $oldPath) {
        ImageService::deleteRelativeFile($oldPath);
    }

    Response::json(['id' => $savedId, 'message' => 'Invoice layout saved.'], $id > 0 ? 200 : 201);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $chk = $pdo->prepare('SELECT is_default, logo, settings_json FROM invoice_layouts WHERE id = :id AND business_id = :biz LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    $row = $chk->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        Response::error('Invoice layout not found.', 404);
    }
    if ((int) $row['is_default'] === 1) {
        Response::error('Cannot delete the default invoice layout.', 422);
    }
    $inUse = $pdo->prepare(
        'SELECT COUNT(*) FROM business_locations WHERE business_id = :biz AND (invoice_layout_id = :l1 OR sale_invoice_layout_id = :l2)'
    );
    $inUse->execute([':biz' => $businessId, ':l1' => $id, ':l2' => $id]);
    if ((int) $inUse->fetchColumn() > 0) {
        Response::error('Cannot delete a layout currently assigned to a business location.', 422);
    }
    $pdo->prepare('DELETE FROM invoice_layouts WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);

    if (!empty($row['logo'])) ImageService::deleteRelativeFile((string) $row['logo']);
    $sJson = is_string($row['settings_json'] ?? null) ? (json_decode($row['settings_json'], true) ?? []) : [];
    if (!empty($sJson['letterhead_path'])) ImageService::deleteRelativeFile((string) $sJson['letterhead_path']);
    if (!empty($sJson['watermark_path'])) ImageService::deleteRelativeFile((string) $sJson['watermark_path']);

    Response::json(['message' => 'Invoice layout deleted.']);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

$authUser = AuthMiddleware::requireAuth('admin');
$method   = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action   = trim((string) ($_GET['action'] ?? ''));

$deleteCategoryFile = static function (?string $relativePath): void {
    $clean = ltrim(str_replace('\\', '/', trim((string) $relativePath)), '/');
    if ($clean === '' || !str_starts_with($clean, 'uploads/categories/')) {
        return;
    }
    $publicRoot = realpath(ImageService::publicRoot());
    if (!$publicRoot) {
        return;
    }
    $full = $publicRoot . DIRECTORY_SEPARATOR . str_replace('/', DIRECTORY_SEPARATOR, $clean);
    if (is_file($full)) {
        @unlink($full);
    }
};

// Dedicated multipart image upload / remove endpoint (keeps JSON PUT / drag-and-drop intact)
if ($method === 'POST' && $action === 'image') {
    PermissionMiddleware::requirePermission($authUser, 'category.manage');
    $pdo        = Database::connection();
    $businessId = (int) $authUser['business_id'];
    $id         = (int) ($_GET['id'] ?? $_POST['id'] ?? 0);

    if ($id <= 0) {
        Response::error('Category ID is required.', 422);
    }

    $stmt = $pdo->prepare('SELECT id, image FROM categories WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        Response::error('Category not found.', 404);
    }

    $oldImage    = !empty($row['image']) ? (string) $row['image'] : null;
    $removeImage = !empty($_POST['remove_image']) && (string) $_POST['remove_image'] === '1';

    if ($removeImage) {
        $upd = $pdo->prepare('UPDATE categories SET image = NULL WHERE id = :id AND business_id = :biz');
        $upd->execute([':id' => $id, ':biz' => $businessId]);
        $deleteCategoryFile($oldImage);
        Response::json(['id' => $id, 'image' => null, 'message' => 'Category image removed.']);
    }

    if (empty($_FILES['image']) || !is_array($_FILES['image'])) {
        Response::error('No image file uploaded.', 422);
    }

    $file = $_FILES['image'];
    if ((int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        Response::error('Image upload failed.', 422);
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    $size    = (int) ($file['size'] ?? 0);
    if ($size <= 0 || $size > 2 * 1024 * 1024) {
        Response::error('Image must be smaller than 2MB.', 422);
    }

    $finfo = finfo_open(FILEINFO_MIME_TYPE);
    $mime  = $finfo ? (string) finfo_file($finfo, $tmpPath) : '';
    if ($finfo) {
        finfo_close($finfo);
    }

    $allowed = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
    ];
    if (!isset($allowed[$mime]) || @getimagesize($tmpPath) === false) {
        Response::error('Only valid JPG, PNG, or WebP images are allowed.', 422);
    }

    $uploadDir = ImageService::publicRoot() . '/uploads/categories';
    if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0755, true)) {
        Response::error('Unable to create category upload folder.', 500);
    }

    $token   = bin2hex(random_bytes(5));
    $ext     = $allowed[$mime];
    $saved   = false;
    $newFile = "cat_{$id}_{$token}.{$ext}";

    // Use GD resize + WebP optimization when available; otherwise safe direct move
    if (function_exists('imagecreatetruecolor') && function_exists('imagewebp')) {
        $src = null;
        if ($mime === 'image/jpeg' && function_exists('imagecreatefromjpeg')) {
            $src = @imagecreatefromjpeg($tmpPath);
        } elseif ($mime === 'image/png' && function_exists('imagecreatefrompng')) {
            $src = @imagecreatefrompng($tmpPath);
        } elseif ($mime === 'image/webp' && function_exists('imagecreatefromwebp')) {
            $src = @imagecreatefromwebp($tmpPath);
        }
        if ($src) {
            $origW = imagesx($src);
            $origH = imagesy($src);
            $maxDim = 800;
            $scale  = min(1.0, $maxDim / max(1, max($origW, $origH)));
            $newW   = max(1, (int) round($origW * $scale));
            $newH   = max(1, (int) round($origH * $scale));
            $dst    = imagecreatetruecolor($newW, $newH);
            if ($dst) {
                imagealphablending($dst, false);
                imagesavealpha($dst, true);
                $trans = imagecolorallocatealpha($dst, 255, 255, 255, 127);
                imagefilledrectangle($dst, 0, 0, $newW, $newH, $trans);
                imagecopyresampled($dst, $src, 0, 0, 0, 0, $newW, $newH, $origW, $origH);
                $newFile = "cat_{$id}_{$token}.webp";
                $saved   = @imagewebp($dst, $uploadDir . '/' . $newFile, 84);
                imagedestroy($dst);
            }
            imagedestroy($src);
        }
    }

    if (!$saved) {
        $newFile = "cat_{$id}_{$token}.{$ext}";
        $saved   = @move_uploaded_file($tmpPath, $uploadDir . '/' . $newFile);
    }

    if (!$saved) {
        Response::error('Failed to store category image.', 500);
    }

    $relativePath = 'uploads/categories/' . $newFile;
    $upd = $pdo->prepare('UPDATE categories SET image = :img WHERE id = :id AND business_id = :biz');
    $upd->execute([':img' => $relativePath, ':id' => $id, ':biz' => $businessId]);

    $deleteCategoryFile($oldImage);

    Response::json([
        'id'      => $id,
        'image'   => $relativePath,
        'message' => 'Category image uploaded.',
    ]);
}

// Clean up stored image file when deleting a category
if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'category.manage');
    $pdo        = Database::connection();
    $businessId = (int) $authUser['business_id'];
    $id         = (int) ($_GET['id'] ?? 0);
    if ($id > 0) {
        $chk = $pdo->prepare('SELECT image FROM categories WHERE id = :id AND business_id = :biz LIMIT 1');
        $chk->execute([':id' => $id, ':biz' => $businessId]);
        $existingImg = $chk->fetchColumn();
        if (is_string($existingImg) && $existingImg !== '') {
            $del = $pdo->prepare('DELETE FROM categories WHERE id = :id AND business_id = :biz');
            $del->execute([':id' => $id, ':biz' => $businessId]);
            if ($del->rowCount() > 0) {
                $deleteCategoryFile($existingImg);
                Response::json(['message' => 'Deleted successfully.']);
            }
        }
    }
}

CatalogCrud::handleSimpleCrud(
    $authUser,
    'category.manage',
    'categories',
    'categories',
    [
        'name'          => 'string',
        'short_code'    => 'string',
        'parent_id'     => 'int',
        'category_type' => 'string',
        'description'   => 'string',
    ],
    ['name'],
    ['product.view', 'product.create', 'pos.create', 'pos.view', 'sell.create', 'sell.view', 'report.view']
);

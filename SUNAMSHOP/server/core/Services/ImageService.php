<?php

declare(strict_types=1);

class ImageService
{
    public static function publicRoot(): string
    {
        $base = dirname(__DIR__, 2);
        if (is_dir($base . '/public_html')) {
            return $base . '/public_html';
        }
        if (is_dir($base . '/public')) {
            return $base . '/public';
        }
        if (!empty($_SERVER['DOCUMENT_ROOT']) && is_dir((string) $_SERVER['DOCUMENT_ROOT'])) {
            return rtrim((string) $_SERVER['DOCUMENT_ROOT'], '/\\');
        }
        return $base . '/public';
    }

    private static function slugify(string $text): string
    {
        $slug = strtolower(trim($text));
        $slug = preg_replace('/[^a-z0-9]+/', '-', $slug) ?? '';
        $slug = trim($slug, '-');
        return $slug !== '' ? substr($slug, 0, 40) : 'item';
    }

    /**
     * Converts an uploaded product image into organized WebP main (max 800px)
     * and thumbnail (max 300px) files inside uploads/products/{id}/.
     */
    public static function processProductImage(string $relativePath, int $productId, string $productName): string
    {
        if ($relativePath === '' || $productId <= 0) {
            return $relativePath;
        }

        $root    = self::publicRoot();
        $srcPath = $root . '/' . ltrim($relativePath, '/');
        if (!is_file($srcPath) || !function_exists('imagewebp')) {
            return $relativePath;
        }

        $info = @getimagesize($srcPath);
        if (!$info || empty($info[2])) {
            return $relativePath;
        }

        $srcImg = match ($info[2]) {
            IMAGETYPE_JPEG => @imagecreatefromjpeg($srcPath),
            IMAGETYPE_PNG  => @imagecreatefrompng($srcPath),
            IMAGETYPE_WEBP => @imagecreatefromwebp($srcPath),
            IMAGETYPE_GIF  => @imagecreatefromgif($srcPath),
            default        => null,
        };

        if (!$srcImg) {
            return $relativePath;
        }

        $slug      = self::slugify($productName);
        $targetDir = $root . '/uploads/products/' . $productId;
        if (!is_dir($targetDir)) {
            @mkdir($targetDir, 0775, true);
        }

        $mainName  = "product-{$productId}-{$slug}.webp";
        $thumbName = "product-{$productId}-{$slug}-thumb.webp";

        self::saveResizedWebp($srcImg, $targetDir . '/' . $mainName, 800, 80);
        self::saveResizedWebp($srcImg, $targetDir . '/' . $thumbName, 300, 75);

        imagedestroy($srcImg);

        // Keep original file renamed by product title inside target folder
        $newRel = "uploads/products/{$productId}/{$mainName}";
        if (realpath($srcPath) !== realpath($targetDir . '/' . $mainName)) {
            $ext = strtolower(pathinfo($srcPath, PATHINFO_EXTENSION) ?: 'jpg');
            $origPath = $targetDir . "/original-{$productId}-{$slug}.{$ext}";
            if (realpath($srcPath) !== realpath($origPath)) {
                @rename($srcPath, $origPath);
            }
        }

        return $newRel;
    }

    /**
     * Downloads an image from an http/https URL into uploads/products/ for processing.
     */
    public static function downloadFromUrl(string $url, int $businessId): ?string
    {
        $url = trim($url);
        if (!preg_match('#^https?://#i', $url)) {
            return null;
        }
        $host = parse_url($url, PHP_URL_HOST);
        if (!is_string($host) || $host === '') {
            return null;
        }
        // SSRF guard: resolve host and block loopback/private/reserved IP ranges
        $ips = @gethostbynamel($host) ?: [];
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            $ips = [$host];
        }
        if (empty($ips)) {
            return null;
        }
        foreach ($ips as $ip) {
            if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                return null;
            }
        }
        $maxBytes = 5 * 1024 * 1024;
        $ctx = stream_context_create([
            'http' => ['timeout' => 10, 'follow_location' => 0, 'user_agent' => 'SunamShop/1.0'],
            'ssl'  => ['verify_peer' => true, 'verify_peer_name' => true],
        ]);
        $bytes = @file_get_contents($url, false, $ctx, 0, $maxBytes + 1);
        if ($bytes === false || strlen($bytes) < 64 || strlen($bytes) > $maxBytes) {
            return null;
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->buffer($bytes) ?: '';
        $extMap = [
            'image/jpeg' => 'jpg',
            'image/png'  => 'png',
            'image/webp' => 'webp',
            'image/gif'  => 'gif',
        ];
        if (!isset($extMap[$mime])) {
            return null;
        }
        $root = self::publicRoot();
        $dir  = $root . '/uploads/products';
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }
        $rel = "uploads/products/url_{$businessId}_" . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extMap[$mime];
        if (@file_put_contents($root . '/' . $rel, $bytes) === false) {
            return null;
        }
        return $rel;
    }

    private static function saveResizedWebp(\GdImage $src, string $destPath, int $maxDim, int $quality): void
    {
        $w = imagesx($src);
        $h = imagesy($src);
        if ($w <= 0 || $h <= 0) {
            return;
        }

        if ($w > $maxDim || $h > $maxDim) {
            $ratio = min($maxDim / $w, $maxDim / $h);
            $newW  = max(1, (int) round($w * $ratio));
            $newH  = max(1, (int) round($h * $ratio));
            $dst   = imagecreatetruecolor($newW, $newH);
            imagealphablending($dst, false);
            imagesavealpha($dst, true);
            imagecopyresampled($dst, $src, 0, 0, 0, 0, $newW, $newH, $w, $h);
            @imagewebp($dst, $destPath, $quality);
            imagedestroy($dst);
        } else {
            imagepalettetotruecolor($src);
            imagealphablending($src, true);
            imagesavealpha($src, true);
            @imagewebp($src, $destPath, $quality);
        }
    }

    public static function deleteRelativeFile(?string $relativePath): void
    {
        $rel = ltrim(str_replace('\\', '/', trim((string) $relativePath)), '/');
        if ($rel === '' || str_contains($rel, '..') || !str_starts_with($rel, 'uploads/')) {
            return;
        }
        $root = realpath(self::publicRoot());
        $full = realpath(self::publicRoot() . '/' . $rel);
        if ($root !== false && $full !== false && str_starts_with($full, $root . DIRECTORY_SEPARATOR) && is_file($full)) {
            @unlink($full);
        }
    }

    public static function deleteProductFolder(int $productId): void
    {
        if ($productId <= 0) {
            return;
        }
        $dir = self::publicRoot() . '/uploads/products/' . $productId;
        if (!is_dir($dir)) {
            return;
        }
        $files = @scandir($dir) ?: [];
        foreach ($files as $f) {
            if ($f !== '.' && $f !== '..') {
                @unlink($dir . '/' . $f);
            }
        }
        @rmdir($dir);
    }

    /**
     * Converts an uploaded contact/supplier image into a resized WebP (max 400px)
     * inside uploads/contacts/ named by contact name.
     */
    public static function processContactImage(
        string $tmpPath,
        int $businessId,
        string $contactName,
        string $origName = 'photo.jpg'
    ): ?string {
        if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
            return null;
        }
        $root = self::publicRoot();
        $dir  = $root . '/uploads/contacts';
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }

        $slug = self::slugify($contactName !== '' ? $contactName : 'contact');
        $ts   = time() . '_' . bin2hex(random_bytes(2));

        $info = @getimagesize($tmpPath);
        if ($info && !empty($info[2]) && function_exists('imagewebp')) {
            $srcImg = match ($info[2]) {
                IMAGETYPE_JPEG => @imagecreatefromjpeg($tmpPath),
                IMAGETYPE_PNG  => @imagecreatefrompng($tmpPath),
                IMAGETYPE_WEBP => @imagecreatefromwebp($tmpPath),
                IMAGETYPE_GIF  => @imagecreatefromgif($tmpPath),
                default        => null,
            };
            if ($srcImg) {
                $fname = "contact-{$businessId}-{$slug}-{$ts}.webp";
                self::saveResizedWebp($srcImg, $dir . '/' . $fname, 400, 80);
                imagedestroy($srcImg);
                if (is_file($dir . '/' . $fname)) {
                    return 'uploads/contacts/' . $fname;
                }
            }
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($tmpPath) ?: '';
        $imgMimes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
        if (!isset($imgMimes[$mime]) || (filesize($tmpPath) ?: 0) > 10 * 1024 * 1024) {
            return null;
        }
        $fname = "contact-{$businessId}-{$slug}-{$ts}.{$imgMimes[$mime]}";
        if (@move_uploaded_file($tmpPath, $dir . '/' . $fname)) {
            return 'uploads/contacts/' . $fname;
        }
        return null;
    }

    /**
     * Stores one or more uploaded purchase memo files (images converted to WebP max 1200px, PDFs kept as-is)
     * inside uploads/purchases/{txId}/. Returns relative paths.
     */
    public static function processPurchaseDocuments(array $filesField, int $txId): array
    {
        if ($txId <= 0 || empty($filesField['tmp_name'])) {
            return [];
        }
        $root = self::publicRoot();
        $dir  = $root . '/uploads/purchases/' . $txId;
        if (!is_dir($dir)) {
            @mkdir($dir, 0775, true);
        }

        $tmpNames = is_array($filesField['tmp_name']) ? $filesField['tmp_name'] : [$filesField['tmp_name']];
        $errors   = is_array($filesField['error'] ?? null) ? $filesField['error'] : [$filesField['error'] ?? UPLOAD_ERR_OK];
        $sizes    = is_array($filesField['size'] ?? null) ? $filesField['size'] : [$filesField['size'] ?? 0];
        $maxBytes = (int) Config::get('MAX_UPLOAD_BYTES', '20971520');
        $finfo    = new finfo(FILEINFO_MIME_TYPE);
        $imgMimes = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
        $saved    = [];

        foreach ($tmpNames as $idx => $tmpPath) {
            if ((int) ($errors[$idx] ?? UPLOAD_ERR_OK) !== UPLOAD_ERR_OK) {
                continue;
            }
            $size = (int) ($sizes[$idx] ?? 0);
            if ($size <= 0 || $size > $maxBytes || !is_string($tmpPath) || $tmpPath === '' || !is_uploaded_file($tmpPath)) {
                continue;
            }
            $mime    = $finfo->file($tmpPath) ?: '';
            $pageNum = count($saved) + 1;
            $ts      = time() . '_' . bin2hex(random_bytes(2));

            if ($mime === 'application/pdf') {
                $fname = "memo-{$pageNum}-{$ts}.pdf";
                if (@move_uploaded_file($tmpPath, $dir . '/' . $fname)) {
                    $saved[] = "uploads/purchases/{$txId}/{$fname}";
                }
                continue;
            }

            if (!isset($imgMimes[$mime])) {
                continue;
            }

            $info = @getimagesize($tmpPath);
            if ($info && !empty($info[2]) && function_exists('imagewebp')) {
                $srcImg = match ($info[2]) {
                    IMAGETYPE_JPEG => @imagecreatefromjpeg($tmpPath),
                    IMAGETYPE_PNG  => @imagecreatefrompng($tmpPath),
                    IMAGETYPE_WEBP => @imagecreatefromwebp($tmpPath),
                    IMAGETYPE_GIF  => @imagecreatefromgif($tmpPath),
                    default        => null,
                };
                if ($srcImg) {
                    $fname = "memo-{$pageNum}-{$ts}.webp";
                    self::saveResizedWebp($srcImg, $dir . '/' . $fname, 1200, 82);
                    imagedestroy($srcImg);
                    if (is_file($dir . '/' . $fname)) {
                        $saved[] = "uploads/purchases/{$txId}/{$fname}";
                        continue;
                    }
                }
            }

            $fname = "memo-{$pageNum}-{$ts}.{$imgMimes[$mime]}";
            if (@move_uploaded_file($tmpPath, $dir . '/' . $fname)) {
                $saved[] = "uploads/purchases/{$txId}/{$fname}";
            }
        }

        return $saved;
    }
}

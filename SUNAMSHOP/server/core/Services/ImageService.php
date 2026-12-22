<?php

declare(strict_types=1);

class ImageService
{
    private static function publicRoot(): string
    {
        return dirname(__DIR__, 2) . '/public';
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

        // Remove original unoptimized upload if it's outside the target folder
        $newRel = "uploads/products/{$productId}/{$mainName}";
        if (realpath($srcPath) !== realpath($targetDir . '/' . $mainName)) {
            @unlink($srcPath);
        }

        return $newRel;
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
}

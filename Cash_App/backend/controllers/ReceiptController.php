<?php
/**
 * My Cash — Protected Receipt Upload & Authorized Download Controller
 */

class ReceiptController
{
    private const MIME_TO_EXT = [
        'image/jpeg' => 'jpg',
        'image/png' => 'png',
        'image/webp' => 'webp',
    ];

    public static function upload(array $config, array $user): never
    {
        if (empty($_FILES['receipt']) || !is_array($_FILES['receipt'])) {
            Response::error('কোনো রসিদের ছবি পাওয়া যায়নি', null, 422);
        }

        $file = $_FILES['receipt'];
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            Response::error('ছবি আপলোডে সমস্যা হয়েছে', ['upload_error' => $file['error']], 422);
        }

        $maxBytes = (int) ($config['upload']['max_bytes'] ?? 5 * 1024 * 1024);
        if ((int) $file['size'] <= 0 || (int) $file['size'] > $maxBytes) {
            Response::error('ছবির সাইজ সর্বোচ্চ ৫ মেগাবাইট হতে পারবে', null, 422);
        }

        $tmpPath = $file['tmp_name'];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = $finfo ? finfo_file($finfo, $tmpPath) : '';
        if ($finfo) {
            finfo_close($finfo);
        }

        if (!isset(self::MIME_TO_EXT[$mime])) {
            Response::error('শুধু JPG, PNG অথবা WEBP ছবি আপলোড করা যাবে', null, 422);
        }

        $ext = self::MIME_TO_EXT[$mime];
        $dir = $config['upload']['receipts_dir'];
        if (!is_dir($dir) && !mkdir($dir, 0755, true) && !is_dir($dir)) {
            Response::error('আপলোড ফোল্ডার তৈরি করা যায়নি', null, 500);
        }

        $userId = (int) $user['id'];
        $filename = sprintf('%d_%s.%s', $userId, bin2hex(random_bytes(12)), $ext);
        $destPath = $dir . DIRECTORY_SEPARATOR . $filename;

        if (!move_uploaded_file($tmpPath, $destPath)) {
            Response::error('ফাইল সংরক্ষণ করা যায়নি', null, 500);
        }

        Response::success('রসিদের ছবি আপলোড হয়েছে', [
            'receipt_filename' => $filename,
        ], 201);
    }

    public static function show(array $config, array $user, string $filename): never
    {
        $safeName = basename($filename);
        if (!preg_match('/^(\d+)_[a-f0-9]+\.(jpg|png|webp)$/', $safeName, $matches)) {
            Response::error('অবৈধ ফাইল নাম', null, 400);
        }

        $ownerId = (int) $matches[1];
        if ($ownerId !== (int) $user['id']) {
            Response::error('এই রসিদ দেখার অনুমতি আপনার নেই', null, 403);
        }

        $fullPath = $config['upload']['receipts_dir'] . DIRECTORY_SEPARATOR . $safeName;
        if (!is_file($fullPath)) {
            Response::error('রসিদের ছবি পাওয়া যায়নি', null, 404);
        }

        $ext = $matches[2];
        $mime = array_search($ext, self::MIME_TO_EXT, true) ?: 'application/octet-stream';

        header('Content-Type: ' . $mime);
        header('Content-Length: ' . filesize($fullPath));
        header('Cache-Control: private, max-age=86400');
        readfile($fullPath);
        exit;
    }
}

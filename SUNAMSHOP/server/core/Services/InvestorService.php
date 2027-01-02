<?php

declare(strict_types=1);

use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QROutputInterface;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Mpdf\Config\ConfigVariables;
use Mpdf\Config\FontVariables;
use Mpdf\Mpdf;

if (!function_exists('e')) {
    function e(?string $value): string
    {
        return htmlspecialchars($value ?? '', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}

/**
 * Shared service for the 100-Family Investor & Share Module (ERP Admin + Investor Portal).
 */
final class InvestorService
{
    public static function serverRoot(): string
    {
        return dirname(__DIR__, 2);
    }

    public static function kycDocsPath(): string
    {
        return self::serverRoot() . DIRECTORY_SEPARATOR . 'private_storage' . DIRECTORY_SEPARATOR . 'kyc_docs';
    }

    public static function signaturesPath(): string
    {
        return self::serverRoot() . DIRECTORY_SEPARATOR . 'private_storage' . DIRECTORY_SEPARATOR . 'signatures';
    }

    public static function mpdfTmpPath(): string
    {
        return self::serverRoot() . DIRECTORY_SEPARATOR . 'private_storage' . DIRECTORY_SEPARATOR . 'mpdf_tmp';
    }

    public static function templatesPath(): string
    {
        return self::serverRoot() . DIRECTORY_SEPARATOR . 'templates';
    }

    public static function fontsPath(): string
    {
        return self::serverRoot() . DIRECTORY_SEPARATOR . 'resources' . DIRECTORY_SEPARATOR . 'fonts';
    }

    public static function ensureComposerLoaded(): void
    {
        static $loaded = false;
        if ($loaded) {
            return;
        }
        $autoload = self::serverRoot() . DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR . 'autoload.php';
        if (is_file($autoload)) {
            require_once $autoload;
        }
        $loaded = true;
    }

    // -------------------------------------------------------------------------
    // Portal Session, CSRF & JSON Helpers (Investor Portal Contract)
    // -------------------------------------------------------------------------

    public static function initInvestorSession(): void
    {
        if (PHP_SAPI === 'cli' || session_status() === PHP_SESSION_ACTIVE) {
            return;
        }

        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['SERVER_PORT'] ?? null) === '443')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

        $appEnv = (string) Config::get('APP_ENV', 'local');
        $cookieSecure = ($appEnv === 'production') ? true : $isHttps;

        ini_set('session.use_strict_mode', '1');
        ini_set('session.use_only_cookies', '1');

        session_name('SUNAMSHOP_SESSID');
        $sameSite = (string) Config::get('SESSION_COOKIE_SAMESITE', 'Lax');
        if (!in_array($sameSite, ['Lax', 'Strict', 'None'], true)) {
            $sameSite = 'Lax';
        }
        if ($sameSite === 'None') {
            $cookieSecure = true;
        }

        session_set_cookie_params([
            'lifetime' => 0,
            'path'     => '/',
            'domain'   => (string) Config::get('SESSION_COOKIE_DOMAIN', ''),
            'secure'   => $cookieSecure,
            'httponly' => true,
            'samesite' => $sameSite,
        ]);

        session_start();
    }

    public static function getCsrfToken(): string
    {
        self::initInvestorSession();
        if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
            $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf_token'];
    }

    public static function verifyCsrfToken(?string $token = null): void
    {
        self::initInvestorSession();
        $sessionToken = $_SESSION['csrf_token'] ?? '';
        $provided = $token
            ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)
            ?? ($_POST['csrf_token'] ?? '');

        if (!is_string($sessionToken) || $sessionToken === '' || !is_string($provided) || !hash_equals($sessionToken, $provided)) {
            self::jsonError('Invalid or missing CSRF token. Please refresh and try again.', 403);
        }
    }

    public static function requireMethod(string $method): void
    {
        if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== strtoupper($method)) {
            self::jsonError('Method not allowed.', 405);
        }
    }

    public static function jsonResponse(array $data, int $status = 200): never
    {
        http_response_code($status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store, no-cache, must-revalidate');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function jsonError(string $message, int $status = 400, array $extra = []): never
    {
        self::jsonResponse(array_merge(['ok' => false, 'error' => $message], $extra), $status);
    }

    public static function requireInvestorAuth(): int
    {
        self::initInvestorSession();
        $investorId = $_SESSION['investor_id'] ?? null;
        if (is_int($investorId) && $investorId > 0) {
            return $investorId;
        }

        // Fallback: support Bearer token auth from the User Portal (cards, certificates, contracts)
        $authHeader = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if ($authHeader === '' && function_exists('getallheaders')) {
            $headers = getallheaders();
            $authHeader = (string) ($headers['Authorization'] ?? $headers['authorization'] ?? '');
        }
        if (preg_match('/^Bearer\s+(.+)$/i', $authHeader)) {
            $authUser = AuthMiddleware::requireAuth('user');
            $pdo = Database::connection();
            $stmt = $pdo->prepare(
                "SELECT id FROM investors
                 WHERE user_id = :uid
                 ORDER BY FIELD(status, 'approved', 'pending', 'rejected', 'expired', 'lead'), id DESC
                 LIMIT 1"
            );
            $stmt->execute([':uid' => (int) $authUser['id']]);
            $foundId = (int) ($stmt->fetchColumn() ?: 0);
            if ($foundId > 0) {
                return $foundId;
            }
        }

        self::jsonError('Authentication required.', 401);
    }

    public static function getClientIp(): string
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
        return filter_var($ip, FILTER_VALIDATE_IP) !== false ? $ip : '0.0.0.0';
    }

    public static function enforceRateLimit(PDO $pdo, string $actionKey, int $maxAttempts, int $windowSeconds): void
    {
        $ip = self::getClientIp();

        $upsert = $pdo->prepare(
            'INSERT INTO investor_rate_limits (ip_address, action_key, attempts, window_start)
             VALUES (:ip, :action_key, 1, NOW())
             ON DUPLICATE KEY UPDATE
               attempts = IF(TIMESTAMPDIFF(SECOND, window_start, NOW()) >= :win_reset, 1, attempts + 1),
               window_start = IF(TIMESTAMPDIFF(SECOND, window_start, NOW()) >= :win_stamp, NOW(), window_start)'
        );
        $upsert->execute([
            ':ip'         => $ip,
            ':action_key' => $actionKey,
            ':win_reset'  => $windowSeconds,
            ':win_stamp'  => $windowSeconds,
        ]);

        $check = $pdo->prepare(
            'SELECT attempts FROM investor_rate_limits WHERE ip_address = :ip AND action_key = :action_key LIMIT 1'
        );
        $check->execute([':ip' => $ip, ':action_key' => $actionKey]);
        $attempts = (int) ($check->fetchColumn() ?: 0);

        if ($attempts > $maxAttempts) {
            self::jsonError('Too many requests. Please wait a few minutes before trying again.', 429);
        }
    }

    // -------------------------------------------------------------------------
    // Normalization, Identity Uniqueness, File Security & Audit Logs
    // -------------------------------------------------------------------------

    public static function normalizeBdDigits(string $value): string
    {
        return strtr($value, [
            '০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4',
            '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9',
        ]);
    }

    public static function normalizeBdPhone(string $phone): string
    {
        $clean = preg_replace('/[\s\-]+/', '', self::normalizeBdDigits(trim($phone))) ?? '';
        if (str_starts_with($clean, '+8801')) {
            $clean = substr($clean, 3);
        } elseif (str_starts_with($clean, '8801') && strlen($clean) === 13) {
            $clean = substr($clean, 2);
        }
        return $clean;
    }

    public static function normalizeNidNumber(string $nid): string
    {
        return preg_replace('/[\s\-]+/', '', self::normalizeBdDigits(trim($nid))) ?? '';
    }

    public static function ensureInvestorUser(PDO $pdo, array $data, bool $allowExistingUser = true): int
    {
        $phone      = trim((string) ($data['phone'] ?? ''));
        $email      = trim((string) ($data['email'] ?? ''));
        $fullName   = trim((string) ($data['full_name'] ?? 'Investor'));
        $password   = (string) ($data['password_hash'] ?? '');
        $photo      = trim((string) ($data['profile_photo'] ?? ''));
        $allowLogin = array_key_exists('allow_login', $data) ? ((int) $data['allow_login'] ? 1 : 0) : 1;

        $userId = 0;
        $matchClauses = [];
        $matchParams = [];
        if ($phone !== '') {
            $matchClauses[] = 'phone = :p';
            $matchParams[':p'] = $phone;
        }
        if ($email !== '') {
            $matchClauses[] = 'email = :e';
            $matchParams[':e'] = $email;
        }
        if ($matchClauses !== []) {
            $stmt = $pdo->prepare(
                'SELECT id FROM users WHERE ' . implode(' OR ', $matchClauses) . ' LIMIT 1'
            );
            $stmt->execute($matchParams);
            $userId = (int) ($stmt->fetchColumn() ?: 0);
        }

        if ($userId > 0 && !$allowExistingUser) {
            throw new RuntimeException('এই মোবাইল নম্বর বা ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে লগইন করুন অথবা অ্যাডমিনের সাথে যোগাযোগ করুন।', 409);
        }

        if ($userId <= 0) {
            $uname = $phone !== '' ? $phone : ('inv_' . time() . '_' . bin2hex(random_bytes(3)));
            $pwd   = $password !== '' ? $password : password_hash(bin2hex(random_bytes(24)), PASSWORD_DEFAULT);
            $ins   = $pdo->prepare(
                'INSERT INTO users (business_id, first_name, username, phone, email, password, profile_photo, allow_login, is_active)
                 VALUES (1, :fn, :un, :ph, :em, :pw, :ph_img, :allow_login, 1)'
            );
            $ins->execute([
                ':fn'          => $fullName,
                ':un'          => $uname,
                ':ph'          => $phone !== '' ? $phone : null,
                ':em'          => $email !== '' ? $email : null,
                ':pw'          => $pwd,
                ':ph_img'      => $photo !== '' ? $photo : null,
                ':allow_login' => $allowLogin,
            ]);
            $userId = (int) $pdo->lastInsertId();
        }

        $roleId = (int) ($pdo->query("SELECT id FROM roles WHERE name = 'investor' LIMIT 1")->fetchColumn() ?: 0);
        if ($roleId > 0) {
            $pdo->prepare('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (:uid, :rid)')
                ->execute([':uid' => $userId, ':rid' => $roleId]);
        }

        // Every investor in the system must also have the `customer` role and a linked `contacts` profile
        UserModel::ensureCustomerAccess($pdo, $userId, [
            'business_id' => 1,
            'first_name'  => $fullName,
            'phone'       => $phone,
            'email'       => $email,
            'address'     => trim((string) ($data['address'] ?? '')),
        ]);

        return $userId;
    }

    public static function findDuplicateIdentityMessage(PDO $pdo, string $phone, string $nidNumber = '', int $excludeInvestorId = 0, string $email = ''): ?string
    {
        $orParts = ['u.phone = :phone'];
        $params = [
            ':exclude_id' => $excludeInvestorId,
            ':phone'      => $phone,
        ];
        if ($nidNumber !== '') {
            $orParts[] = 'k.nid_number = :nid_val';
            $params[':nid_val'] = $nidNumber;
        }
        $cleanEmail = trim($email);
        if ($cleanEmail !== '') {
            $orParts[] = 'u.email = :email_val';
            $params[':email_val'] = $cleanEmail;
        }

        $stmt = $pdo->prepare(
            'SELECT i.id, u.first_name AS full_name, i.status, u.phone, u.email, k.nid_number
             FROM investors i
             INNER JOIN users u ON u.id = i.user_id
             LEFT JOIN investor_kyc k ON k.investor_id = i.id
             WHERE i.id != :exclude_id
               AND (' . implode(' OR ', $orParts) . ')
             LIMIT 1'
        );
        $stmt->execute($params);

        $dup = $stmt->fetch();
        if (!$dup) {
            return null;
        }

        if ($dup['phone'] === $phone && $nidNumber !== '' && $dup['nid_number'] === $nidNumber) {
            return "এই মোবাইল নম্বর ও এনআইডি নম্বরটি ইতিমধ্যে অন্য একটি রেকর্ডে ({$dup['full_name']}) ব্যবহৃত হয়েছে।";
        }
        if ($dup['phone'] === $phone) {
            return "এই মোবাইল নম্বরটি ইতিমধ্যে অন্য একটি রেকর্ডে ({$dup['full_name']}) ব্যবহৃত হয়েছে।";
        }
        if ($cleanEmail !== '' && strcasecmp((string) ($dup['email'] ?? ''), $cleanEmail) === 0) {
            return "এই ইমেইল ঠিকানাটি ইতিমধ্যে অন্য একটি রেকর্ডে ({$dup['full_name']}) ব্যবহৃত হয়েছে।";
        }
        return "এই এনআইডি নম্বরটি ইতিমধ্যে অন্য একটি রেকর্ডে ({$dup['full_name']}) ব্যবহৃত হয়েছে।";
    }

    public static function sanitizeAndStoreImage(array $file, string $destDir, int $maxBytes = 3145728): string
    {
        if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new RuntimeException('File upload failed or no file was provided.');
        }

        $tmpPath = $file['tmp_name'] ?? '';
        if (!is_string($tmpPath) || $tmpPath === '' || !is_uploaded_file($tmpPath)) {
            throw new RuntimeException('Invalid uploaded file reference.');
        }

        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > $maxBytes) {
            throw new RuntimeException('Uploaded image must be between 1 byte and 3MB.');
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->file($tmpPath);
        $allowed = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        if (!is_string($mime) || !isset($allowed[$mime])) {
            throw new RuntimeException('Only JPG, PNG, or WEBP images are allowed.');
        }

        $imgInfo = @getimagesize($tmpPath);
        if ($imgInfo === false) {
            throw new RuntimeException('Corrupted or invalid image data.');
        }

        [$width, $height] = $imgInfo;
        if ($width < 50 || $height < 50 || $width > 8000 || $height > 8000) {
            throw new RuntimeException('Image dimensions must be between 50x50 and 8000x8000 pixels.');
        }

        if (!is_dir($destDir) && !mkdir($destDir, 0750, true) && !is_dir($destDir)) {
            throw new RuntimeException('Unable to prepare storage directory.');
        }

        $ext = $allowed[$mime];
        $filename = bin2hex(random_bytes(16)) . '.' . $ext;
        $targetPath = rtrim($destDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $filename;

        $gdFn = match ($mime) {
            'image/jpeg' => 'imagecreatefromjpeg',
            'image/png'  => 'imagecreatefrompng',
            'image/webp' => 'imagecreatefromwebp',
        };
        if (!function_exists($gdFn)) {
            if (!move_uploaded_file($tmpPath, $targetPath) || !is_file($targetPath)) {
                throw new RuntimeException('Failed to store uploaded image.');
            }
            @chmod($targetPath, 0640);
            return $filename;
        }

        $image = @$gdFn($tmpPath);
        if (!$image) {
            throw new RuntimeException('Failed to decode image.');
        }

        $saved = false;
        if ($mime === 'image/jpeg') {
            $saved = imagejpeg($image, $targetPath, 88);
        } elseif ($mime === 'image/png') {
            imagealphablending($image, false);
            imagesavealpha($image, true);
            $saved = imagepng($image, $targetPath, 6);
        } else {
            imagealphablending($image, false);
            imagesavealpha($image, true);
            $saved = imagewebp($image, $targetPath, 88);
        }

        imagedestroy($image);

        if (!$saved || !is_file($targetPath)) {
            throw new RuntimeException('Failed to store sanitized image.');
        }

        @chmod($targetPath, 0640);
        return $filename;
    }

    public static function sanitizeAndStoreSignaturePng(string $dataUri, string $destDir, int $maxDecodedBytes = 524288): string
    {
        $prefix = 'data:image/png;base64,';
        if (!str_starts_with($dataUri, $prefix)) {
            throw new RuntimeException('Digital signature must be a valid PNG image.');
        }

        $rawBase64 = substr($dataUri, strlen($prefix));
        $binary = base64_decode($rawBase64, true);
        if ($binary === false || strlen($binary) === 0 || strlen($binary) > $maxDecodedBytes) {
            throw new RuntimeException('Digital signature is empty or exceeds size limit.');
        }

        $info = @getimagesizefromstring($binary);
        if ($info === false || ($info[2] ?? 0) !== IMAGETYPE_PNG) {
            throw new RuntimeException('Digital signature is not a valid PNG stream.');
        }

        [$width, $height] = $info;
        if ($width < 20 || $height < 20 || $width > 3000 || $height > 3000) {
            throw new RuntimeException('Digital signature dimensions are out of bounds.');
        }

        $img = @imagecreatefromstring($binary);
        if (!$img) {
            throw new RuntimeException('Unable to decode digital signature.');
        }

        if (!is_dir($destDir) && !mkdir($destDir, 0750, true) && !is_dir($destDir)) {
            imagedestroy($img);
            throw new RuntimeException('Unable to prepare signature storage.');
        }

        $filename = bin2hex(random_bytes(16)) . '.png';
        $targetPath = rtrim($destDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $filename;

        imagealphablending($img, false);
        imagesavealpha($img, true);
        $saved = imagepng($img, $targetPath, 6);
        imagedestroy($img);

        if (!$saved || !is_file($targetPath)) {
            throw new RuntimeException('Failed to store digital signature.');
        }

        @chmod($targetPath, 0640);
        return $filename;
    }

    public static function cleanupFiles(array $paths): void
    {
        foreach ($paths as $path) {
            if (is_string($path) && is_file($path)) {
                @unlink($path);
            }
        }
    }

    public static function writeAuditLog(PDO $pdo, ?int $adminId, string $action, ?int $targetInvestorId, array $details = []): void
    {
        $stmt = $pdo->prepare(
            'INSERT INTO investor_audit_logs (admin_id, action, target_investor_id, details, ip_address)
             VALUES (:admin_id, :action, :target_investor_id, :details, :ip_address)'
        );
        $stmt->execute([
            ':admin_id'           => $adminId,
            ':action'             => $action,
            ':target_investor_id' => $targetInvestorId,
            ':details'            => $details !== [] ? json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
            ':ip_address'         => PHP_SAPI === 'cli' ? '127.0.0.1' : self::getClientIp(),
        ]);
    }

    // -------------------------------------------------------------------------
    // 100-Slot Concurrency Locking & Public Summary
    // -------------------------------------------------------------------------

    public static function expireOverduePendingSlots(PDO $pdo, bool $logToAudit = false): int
    {
        $selectStmt = $pdo->query(
            "SELECT id FROM investors WHERE status = 'pending' AND expires_at <= NOW()"
        );
        $ids = $selectStmt->fetchAll(PDO::FETCH_COLUMN);

        if ($ids === []) {
            return 0;
        }

        $placeholders = implode(',', array_fill(0, count($ids), '?'));

        $updateInvestors = $pdo->prepare(
            "UPDATE investors SET status = 'expired', updated_at = NOW()
             WHERE id IN ({$placeholders}) AND status = 'pending'"
        );
        $updateInvestors->execute($ids);
        $expiredCount = $updateInvestors->rowCount();

        $updatePayments = $pdo->prepare(
            "UPDATE investor_payments SET payment_status = 'expired'
             WHERE investor_id IN ({$placeholders}) AND payment_status = 'pending_verification'"
        );
        $updatePayments->execute($ids);

        if ($logToAudit && $expiredCount > 0) {
            foreach ($ids as $investorId) {
                self::writeAuditLog($pdo, null, 'auto_expire_slot', (int) $investorId, [
                    'reason' => '24-hour reservation window elapsed',
                ]);
            }
        }

        return $expiredCount;
    }

    public static function lockAndSyncSlotState(PDO $pdo): array
    {
        if (!$pdo->inTransaction()) {
            throw new LogicException('lockAndSyncSlotState() must be called inside a transaction.');
        }

        $settingsStmt = $pdo->query(
            'SELECT id, target_amount, total_slots, per_slot_amount, bank_info, bkash_info, registration_status
             FROM investor_settings WHERE id = 1 FOR UPDATE'
        );
        $settings = $settingsStmt->fetch();
        if (!$settings) {
            throw new RuntimeException('Investor settings row (id=1) is missing.');
        }

        self::expireOverduePendingSlots($pdo, false);

        $counts = $pdo->query(
            "SELECT
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_slots,
                SUM(CASE WHEN status = 'pending' AND expires_at > NOW() THEN 1 ELSE 0 END) AS active_pending_slots,
                SUM(CASE WHEN status = 'lead' THEN 1 ELSE 0 END) AS lead_count
             FROM investors"
        )->fetch();

        $totalSlots = (int) $settings['total_slots'];
        $approved = (int) ($counts['approved_slots'] ?? 0);
        $activePending = (int) ($counts['active_pending_slots'] ?? 0);
        $leadCount = (int) ($counts['lead_count'] ?? 0);
        $available = max(0, $totalSlots - ($approved + $activePending));

        return [
            'settings'             => $settings,
            'total_slots'          => $totalSlots,
            'approved_slots'       => $approved,
            'active_pending_slots' => $activePending,
            'lead_count'           => $leadCount,
            'available_slots'      => $available,
        ];
    }

    public static function allocateNextSlotNumber(PDO $pdo, int $totalSlots = 100): int
    {
        if (!$pdo->inTransaction()) {
            throw new LogicException('allocateNextSlotNumber() must be called inside a transaction.');
        }

        $usedRows = $pdo->query(
            'SELECT slot_number FROM investors WHERE slot_number IS NOT NULL ORDER BY slot_number ASC'
        )->fetchAll(PDO::FETCH_COLUMN);

        $used = array_flip(array_map('intval', $usedRows));

        for ($n = 1; $n <= $totalSlots; $n++) {
            if (!isset($used[$n])) {
                return $n;
            }
        }

        throw new RuntimeException('All slots are already allocated.');
    }

    public static function formatSlotCode(int $slotNumber): string
    {
        return sprintf('SSM-%03d', $slotNumber);
    }

    public static function getPublicSlotSummary(PDO $pdo): array
    {
        $settings = $pdo->query(
            'SELECT target_amount, total_slots, per_slot_amount, daily_lead_target, bank_info, bkash_info, registration_status
             FROM investor_settings WHERE id = 1 LIMIT 1'
        )->fetch();

        if (!$settings) {
            throw new RuntimeException('Investor settings row (id=1) is missing.');
        }

        $counts = $pdo->query(
            "SELECT
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_slots,
                SUM(CASE WHEN status = 'pending' AND expires_at > NOW() THEN 1 ELSE 0 END) AS active_pending_slots,
                SUM(CASE WHEN status = 'lead' THEN 1 ELSE 0 END) AS lead_count,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected_count,
                SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) AS expired_count
             FROM investors"
        )->fetch();

        $totalSlots = (int) $settings['total_slots'];
        $perSlotAmount = (float) $settings['per_slot_amount'];
        $approved = (int) ($counts['approved_slots'] ?? 0);
        $activePending = (int) ($counts['active_pending_slots'] ?? 0);
        $leadCount = (int) ($counts['lead_count'] ?? 0);
        $available = max(0, $totalSlots - ($approved + $activePending));

        return [
            'target_amount'        => (float) $settings['target_amount'],
            'total_slots'          => $totalSlots,
            'per_slot_amount'      => $perSlotAmount,
            'daily_lead_target'    => (int) ($settings['daily_lead_target'] ?? 10),
            'approved_slots'       => $approved,
            'active_pending_slots' => $activePending,
            'lead_count'           => $leadCount,
            'rejected_count'       => (int) ($counts['rejected_count'] ?? 0),
            'expired_count'        => (int) ($counts['expired_count'] ?? 0),
            'available_slots'      => $available,
            'confirmed_amount'     => $approved * $perSlotAmount,
            'reserved_amount'      => $activePending * $perSlotAmount,
            'registration_status'  => $settings['registration_status'],
            'is_booking_open'      => ($settings['registration_status'] === 'open' && $available > 0),
            'bank_info'            => json_decode((string) $settings['bank_info'], true) ?: [],
            'bkash_info'           => json_decode((string) $settings['bkash_info'], true) ?: [],
        ];
    }

    // -------------------------------------------------------------------------
    // CRM Notes & Callback Helpers
    // -------------------------------------------------------------------------

    public static function normalizeCallbackDatetime(string $raw): ?string
    {
        $clean = trim($raw);
        if ($clean === '') {
            return null;
        }

        $tz = new DateTimeZone('Asia/Dhaka');
        $formats = ['Y-m-d\TH:i:s', 'Y-m-d\TH:i', 'Y-m-d H:i:s', 'Y-m-d H:i'];
        foreach ($formats as $fmt) {
            $dt = DateTimeImmutable::createFromFormat($fmt, $clean, $tz);
            if ($dt instanceof DateTimeImmutable) {
                $errors = DateTimeImmutable::getLastErrors();
                if (($errors['warning_count'] ?? 0) === 0 && ($errors['error_count'] ?? 0) === 0) {
                    return $dt->format('Y-m-d H:i:s');
                }
            }
        }

        return null;
    }

    public static function insertInvestorNote(
        PDO $pdo,
        int $investorId,
        ?int $adminId,
        string $noteType,
        string $callOutcome,
        string $noteText,
        ?string $callbackAt = null,
        bool $updateContactedAt = true
    ): int {
        $allowedTypes = ['note', 'call', 'face_to_face', 'callback'];
        if (!in_array($noteType, $allowedTypes, true)) {
            $noteType = 'note';
        }

        $allowedOutcomes = ['none', 'interested', 'busy', 'no_answer', 'will_pay', 'not_interested'];
        if (!in_array($callOutcome, $allowedOutcomes, true)) {
            $callOutcome = 'none';
        }

        $cleanText = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', trim($noteText)) ?? '';
        if ($cleanText === '') {
            throw new InvalidArgumentException('নোটের বিবরণ খালি রাখা যাবে না।');
        }
        if (mb_strlen($cleanText) > 2000) {
            $cleanText = mb_substr($cleanText, 0, 2000);
        }

        $ins = $pdo->prepare(
            'INSERT INTO investor_notes (investor_id, admin_id, note_type, call_outcome, note_text, callback_at)
             VALUES (:investor_id, :admin_id, :note_type, :call_outcome, :note_text, :callback_at)'
        );
        $ins->execute([
            ':investor_id'  => $investorId,
            ':admin_id'     => $adminId,
            ':note_type'    => $noteType,
            ':call_outcome' => $callOutcome,
            ':note_text'    => $cleanText,
            ':callback_at'  => $callbackAt,
        ]);
        $noteId = (int) $pdo->lastInsertId();

        return $noteId;
    }

    public static function completePendingCallbacksOnResolution(PDO $pdo, int $investorId): void
    {
        // Callback summary columns were removed from `investors`; history remains in `investor_notes`.
    }

    // -------------------------------------------------------------------------
    // Documents: Certificates, Digital Contracts, QR & Membership Card PNG/PDF
    // -------------------------------------------------------------------------

    public static function buildVerifyUrl(string $slotCode, string $verificationHash): string
    {
        $base = rtrim((string) Config::get('INVESTOR_APP_URL', 'http://127.0.0.1:8081'), '/');
        return $base . '/verify?code=' . rawurlencode($slotCode) . '&hash=' . rawurlencode($verificationHash);
    }

    public static function generateQrPngBinary(string $data, int $scale = 6): string
    {
        self::ensureComposerLoaded();
        $options = new QROptions([
            'outputType'    => QROutputInterface::GDIMAGE_PNG,
            'outputBase64'  => false,
            'eccLevel'      => EccLevel::M,
            'scale'         => $scale,
            'quietzoneSize' => 2,
        ]);

        return (new QRCode($options))->render($data);
    }

    public static function generateQrSvgBinary(string $data, int $scale = 6): string
    {
        self::ensureComposerLoaded();
        $options = new QROptions([
            'outputType'    => QROutputInterface::MARKUP_SVG,
            'outputBase64'  => false,
            'eccLevel'      => EccLevel::M,
            'scale'         => $scale,
            'quietzoneSize' => 2,
            'svgUseCss'     => false,
        ]);

        return (new QRCode($options))->render($data);
    }

    public static function generateQrDataUri(string $data, int $scale = 6): string
    {
        if (extension_loaded('gd')) {
            return 'data:image/png;base64,' . base64_encode(self::generateQrPngBinary($data, $scale));
        }

        return 'data:image/svg+xml;base64,' . base64_encode(self::generateQrSvgBinary($data, $scale));
    }

    public static function resolveBengaliFontFiles(): array
    {
        $fontsDir = self::fontsPath();
        $candidates = [
            ['regular' => 'SolaimanLipi.ttf', 'bold' => 'SolaimanLipi.ttf'],
            ['regular' => 'Nikosh.ttf', 'bold' => 'Nikosh.ttf'],
            ['regular' => 'HindSiliguri-Regular.ttf', 'bold' => 'HindSiliguri-Bold.ttf'],
        ];

        foreach ($candidates as $pair) {
            $regPath = $fontsDir . DIRECTORY_SEPARATOR . $pair['regular'];
            $boldPath = $fontsDir . DIRECTORY_SEPARATOR . $pair['bold'];
            if (is_file($regPath)) {
                return [
                    'regular_name' => $pair['regular'],
                    'bold_name'    => is_file($boldPath) ? $pair['bold'] : $pair['regular'],
                    'regular_path' => $regPath,
                    'bold_path'    => is_file($boldPath) ? $boldPath : $regPath,
                ];
            }
        }

        throw new RuntimeException('No Bengali TTF font found in server/resources/fonts/.');
    }

    public static function createMpdfInstance(array $overrides = []): Mpdf
    {
        self::ensureComposerLoaded();
        $tmpDir = self::mpdfTmpPath();
        if (!is_dir($tmpDir)) {
            @mkdir($tmpDir, 0775, true);
        }
        if (!is_dir($tmpDir) || !is_writable($tmpDir)) {
            $tmpDir = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'sunamshop_mpdf_tmp';
            if (!is_dir($tmpDir) && !@mkdir($tmpDir, 0775, true) && !is_dir($tmpDir)) {
                throw new RuntimeException('Unable to initialize mPDF temporary directory.');
            }
        }

        $fonts = self::resolveBengaliFontFiles();
        $defaultConfig = (new ConfigVariables())->getDefaults();
        $defaultFontConfig = (new FontVariables())->getDefaults();

        $config = array_merge([
            'mode'             => 'utf-8',
            'format'           => 'A4',
            'tempDir'          => $tmpDir,
            'fontDir'          => array_merge($defaultConfig['fontDir'], [self::fontsPath()]),
            'fontdata'         => $defaultFontConfig['fontdata'] + [
                'bengali' => [
                    'R'      => $fonts['regular_name'],
                    'B'      => $fonts['bold_name'],
                    'useOTL' => 0xFF,
                ],
            ],
            'default_font'     => 'bengali',
            'autoScriptToLang' => false,
            'autoLangToFont'   => false,
        ], $overrides);

        return new Mpdf($config);
    }

    public static function fetchApprovedInvestorForDocument(PDO $pdo, int $investorId, bool $requireCompleteKyc = false): array
    {
        $stmt = $pdo->prepare(
            "SELECT i.*,
                    inv_u.first_name AS full_name,
                    inv_u.phone,
                    inv_u.email,
                    inv_u.profile_photo AS investor_photo,
                    k.nid_number,
                    k.nid_front,
                    k.nid_back,
                    k.signature_file,
                    k.nominee_name,
                    k.nominee_relation,
                    k.nominee_nid_phone,
                    k.verification_hash,
                    TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))) AS approved_by_name,
                    p.amount AS paid_amount,
                    p.payment_method,
                    p.transaction_id,
                    p.verified_at,
                    s.per_slot_amount AS setting_per_slot_amount,
                    s.total_slots AS setting_total_slots,
                    s.target_amount AS setting_target_amount
             FROM investors i
             LEFT JOIN users inv_u ON inv_u.id = i.user_id
             LEFT JOIN investor_kyc k ON k.investor_id = i.id
             LEFT JOIN users u ON u.id = i.approved_by
             LEFT JOIN investor_payments p ON p.investor_id = i.id AND p.payment_status = 'verified'
             LEFT JOIN investor_settings s ON s.id = 1
             WHERE i.id = :id AND i.status = 'approved'
             ORDER BY p.id DESC
             LIMIT 1"
        );
        $stmt->execute([':id' => $investorId]);
        $row = $stmt->fetch();

        if (!$row || empty($row['slot_code']) || empty($row['verification_hash'])) {
            self::jsonError('শুধুমাত্র অনুমোদিত (Approved) ইনভেস্টররাই এই অফিশিয়াল ডকুমেন্ট ডাউনলোড করতে পারবেন।', 403);
        }

        if ($requireCompleteKyc && (empty($row['nid_number']) || empty($row['nominee_name']))) {
            self::jsonError('KYC তথ্য অসম্পূর্ণ রয়েছে (KYC Pending)। এনআইডি ও নমিনির তথ্য জমা দেওয়ার পর এই ডকুমেন্টটি ডাউনলোড করা যাবে।', 422);
        }

        return $row;
    }

    public static function loadSignatureDataUri(string $signatureFile): string
    {
        $safeName = basename($signatureFile);
        if ($safeName === '') {
            return '';
        }
        $path = self::signaturesPath() . DIRECTORY_SEPARATOR . $safeName;
        if (!is_file($path)) {
            return '';
        }
        $bytes = file_get_contents($path);
        if ($bytes === false) {
            return '';
        }
        return 'data:image/png;base64,' . base64_encode($bytes);
    }

    public static function gdReorderBengaliText(string $text): string
    {
        $expanded = str_replace(["\u{09CB}", "\u{09CC}"], ["\u{09C7}\u{09BE}", "\u{09C7}\u{09D7}"], $text);
        $cluster = '(?:[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}](?:\x{09CD}[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}\x{200C}\x{200D}]*)*)';
        return (string) preg_replace('/(' . $cluster . ')([\x{09BF}\x{09C7}\x{09C8}])/u', '$2$1', $expanded);
    }

    public static function renderMembershipCardPng(array $investor, string $verifyUrl): string
    {
        $w = 1000;
        $h = 600;
        $card = imagecreatetruecolor($w, $h);

        $bgDark = imagecolorallocate($card, 6, 46, 36);
        $bgAccent = imagecolorallocate($card, 10, 72, 55);
        $gold = imagecolorallocate($card, 245, 196, 81);
        $emerald = imagecolorallocate($card, 52, 211, 153);
        $white = imagecolorallocate($card, 255, 255, 255);
        $muted = imagecolorallocate($card, 180, 210, 198);
        $qrBoxBg = imagecolorallocate($card, 255, 255, 255);

        imagefilledrectangle($card, 0, 0, $w, $h, $bgDark);
        imagefilledrectangle($card, 0, 0, $w, 125, $bgAccent);
        imagefilledrectangle($card, 0, 122, $w, 127, $gold);

        $fonts = self::resolveBengaliFontFiles();
        $fontRegular = $fonts['regular_path'];
        $fontBold = $fonts['bold_path'];

        imagettftext($card, 26, 0, 48, 58, $white, $fontBold, 'SUNAMSHOP.COM');
        imagettftext($card, 14, 0, 48, 92, $gold, $fontRegular, 'SUPPLYLINK BANGLADESH LTD.  |  FOUNDER INVESTOR CARD');
        imagettftext($card, 18, 0, 700, 68, $emerald, $fontBold, 'VERIFIED INVESTOR');

        imagettftext($card, 14, 0, 48, 185, $muted, $fontRegular, 'FOUNDER SLOT ID');
        imagettftext($card, 34, 0, 48, 232, $gold, $fontBold, (string) $investor['slot_code']);

        imagettftext($card, 14, 0, 48, 290, $muted, $fontRegular, 'INVESTOR NAME');
        $displayName = mb_strimwidth((string) $investor['full_name'], 0, 32, '...');
        imagettftext($card, 22, 0, 48, 328, $white, $fontBold, self::gdReorderBengaliText($displayName));

        $perSlotVal = (float) ($investor['setting_per_slot_amount'] ?? $investor['paid_amount'] ?? 20000);
        imagettftext($card, 14, 0, 48, 382, $muted, $fontRegular, 'INVESTMENT & PROFIT SHARE');
        imagettftext($card, 17, 0, 48, 418, $white, $fontBold, 'BDT ' . number_format($perSlotVal, 0) . '  •  Phase 1 (80:20) / Phase 2 (60:40)');

        imagettftext($card, 14, 0, 48, 470, $muted, $fontRegular, 'MOBILE & STATUS');
        imagettftext($card, 16, 0, 48, 504, $emerald, $fontBold, (string) $investor['phone'] . '  •  VERIFIED & ACTIVE');

        imagettftext($card, 12, 0, 48, 560, $muted, $fontRegular, 'Scan QR code at Sunamshop.com counter to verify founder investor membership.');

        $qrX = 685;
        $qrY = 175;
        $qrSize = 265;
        imagefilledrectangle($card, $qrX - 15, $qrY - 15, $qrX + $qrSize + 15, $qrY + $qrSize + 55, $qrBoxBg);

        $qrBinary = self::generateQrPngBinary($verifyUrl, 8);
        $qrImg = @imagecreatefromstring($qrBinary);
        if ($qrImg) {
            imagecopyresampled($card, $qrImg, $qrX, $qrY, 0, 0, $qrSize, $qrSize, imagesx($qrImg), imagesy($qrImg));
            imagedestroy($qrImg);
        }

        $darkText = imagecolorallocate($card, 15, 23, 42);
        imagettftext($card, 13, 0, $qrX + 42, $qrY + $qrSize + 34, $darkText, $fontBold, 'SCAN TO VERIFY');

        ob_start();
        imagepng($card, null, 6);
        $pngBytes = (string) ob_get_clean();
        imagedestroy($card);

        return $pngBytes;
    }

    public static function renderMembershipCardSvg(array $investor, string $verifyUrl): string
    {
        $slotCode    = e((string) ($investor['slot_code'] ?? ''));
        $displayName = e(mb_strimwidth((string) ($investor['full_name'] ?? ''), 0, 32, '...'));
        $perSlotVal  = (float) ($investor['setting_per_slot_amount'] ?? $investor['paid_amount'] ?? 20000);
        $shareText   = e('BDT ' . number_format($perSlotVal, 0) . '  •  Phase 1 (80:20) / Phase 2 (60:40)');
        $phoneText   = e((string) ($investor['phone'] ?? '') . '  •  VERIFIED & ACTIVE');
        $qrUri       = 'data:image/svg+xml;base64,' . base64_encode(self::generateQrSvgBinary($verifyUrl, 8));

        return <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="600" viewBox="0 0 1000 600">
  <rect width="1000" height="600" fill="#062e24"/>
  <rect width="1000" height="125" fill="#0a4837"/>
  <rect y="122" width="1000" height="5" fill="#f5c451"/>
  <text x="48" y="60" fill="#ffffff" font-family="Hind Siliguri, Arial, sans-serif" font-size="34" font-weight="700">SUNAMSHOP.COM</text>
  <text x="48" y="96" fill="#f5c451" font-family="Hind Siliguri, Arial, sans-serif" font-size="18">SUPPLYLINK BANGLADESH LTD.  |  FOUNDER INVESTOR CARD</text>
  <text x="952" y="72" text-anchor="end" fill="#34d399" font-family="Hind Siliguri, Arial, sans-serif" font-size="24" font-weight="700">VERIFIED INVESTOR</text>

  <text x="48" y="185" fill="#b4d2c6" font-family="Hind Siliguri, Arial, sans-serif" font-size="17">FOUNDER SLOT ID</text>
  <text x="48" y="236" fill="#f5c451" font-family="Hind Siliguri, Arial, sans-serif" font-size="44" font-weight="700">{$slotCode}</text>

  <text x="48" y="290" fill="#b4d2c6" font-family="Hind Siliguri, Arial, sans-serif" font-size="17">INVESTOR NAME</text>
  <text x="48" y="332" fill="#ffffff" font-family="Hind Siliguri, Arial, sans-serif" font-size="29" font-weight="700">{$displayName}</text>

  <text x="48" y="384" fill="#b4d2c6" font-family="Hind Siliguri, Arial, sans-serif" font-size="17">INVESTMENT &amp; PROFIT SHARE</text>
  <text x="48" y="420" fill="#ffffff" font-family="Hind Siliguri, Arial, sans-serif" font-size="22" font-weight="700">{$shareText}</text>

  <text x="48" y="472" fill="#b4d2c6" font-family="Hind Siliguri, Arial, sans-serif" font-size="17">MOBILE &amp; STATUS</text>
  <text x="48" y="508" fill="#34d399" font-family="Hind Siliguri, Arial, sans-serif" font-size="21" font-weight="700">{$phoneText}</text>

  <text x="48" y="562" fill="#b4d2c6" font-family="Hind Siliguri, Arial, sans-serif" font-size="15">Scan QR code at Sunamshop.com counter to verify founder investor membership.</text>

  <rect x="670" y="160" width="295" height="335" rx="14" fill="#ffffff"/>
  <image x="685" y="175" width="265" height="265" href="{$qrUri}"/>
  <text x="817" y="476" text-anchor="middle" fill="#0f172a" font-family="Hind Siliguri, Arial, sans-serif" font-size="17" font-weight="700">SCAN TO VERIFY</text>
</svg>
SVG;
    }

    public static function verifyMembershipToken(PDO $pdo, string $code, string $hash): ?array
    {
        $code = strtoupper(trim($code));
        $hash = strtolower(trim($hash));

        if (preg_match('/^SSM-\d{3,4}$/', $code) !== 1 || preg_match('/^[a-f0-9]{64}$/', $hash) !== 1) {
            return null;
        }

        $stmt = $pdo->prepare(
            'SELECT i.slot_code, u.first_name AS full_name, k.verification_hash, i.status, i.approved_at, s.per_slot_amount
             FROM investors i
             LEFT JOIN users u ON u.id = i.user_id
             LEFT JOIN investor_kyc k ON k.investor_id = i.id
             JOIN investor_settings s ON s.id = 1
             WHERE i.slot_code = :code
             LIMIT 1'
        );
        $stmt->execute([':code' => $code]);
        $row = $stmt->fetch();

        if (
            !$row ||
            $row['status'] !== 'approved' ||
            empty($row['verification_hash']) ||
            !hash_equals((string) $row['verification_hash'], $hash)
        ) {
            return null;
        }

        return [
            'slot_code'    => (string) $row['slot_code'],
            'full_name'    => (string) $row['full_name'],
            'amount'       => (float) $row['per_slot_amount'],
            'discount'     => 'চুক্তি অনুযায়ী মুনাফা অংশীদারিত্ব',
            'status_label' => 'VERIFIED & ACTIVE',
            'approved_at'  => (string) ($row['approved_at'] ?? ''),
        ];
    }

    public static function streamGeneratedPdf(string $pdfBytes, string $filename): never
    {
        $disposition = (($_GET['download'] ?? '') === '1') ? 'attachment' : 'inline';
        header('Content-Type: application/pdf');
        header('Content-Disposition: ' . $disposition . '; filename="' . $filename . '"');
        header('Content-Length: ' . strlen($pdfBytes));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');
        echo $pdfBytes;
        exit;
    }

    // -------------------------------------------------------------------------
    // Portal Site Content Helpers (investor_settings.site_content)
    // -------------------------------------------------------------------------

    public static function getDefaultSiteContent(): array
    {
        return [
            'brand' => [
                'site_name'           => 'SUNAM.SHOP',
                'navbar_company'      => 'SupplyLink',
                'navbar_mobile_trust' => '১০০ পরিবার',
                'footer_brand'        => 'Sunamshop.com',
                'footer_badge'        => 'Powered by Supplylink Bangladesh Ltd.',
                'footer_tagline'      => 'সাপ্লাইলিংক বাংলাদেশ লিমিটেড (Supplylink Bangladesh Ltd.) — ১০০ পরিবারের ফাউন্ডার ইনভেস্টমেন্ট পোর্টাল',
                'copyright'           => 'Sunamshop.com • Powered by Supplylink Bangladesh Ltd. — সর্বস্বত্ব সংরক্ষিত',
            ],
            'hero' => [
                'badge'         => 'Supplylink Bangladesh Ltd. কর্তৃক পরিচালিত',
                'title'         => 'সুনামগঞ্জের ১০০ পরিবারের নিজস্ব সুপার শপ অংশীদারিত্ব',
                'description'   => 'মাত্র ৳ ২০,০০০ শেয়ারে যুক্ত হোন সুনামগঞ্জের আধুনিক কমিউনিটি সুপার শপ Sunamshop-এর ১০০ ফাউন্ডার পরিবারের তালিকায়। মোট ৳ ২০,০০,০০০ মূলধনের এই উদ্যোগে নিট মুনাফার অংশীদারিত্ব ও শপার বোনাস সুবিধা পান অফিসিয়াল চুক্তিপত্রসহ।',
                'primary_cta'   => 'আগ্রহী হিসেবে নাম লেখান',
                'secondary_cta' => 'সুবিধা ও মূলধন হিসাব দেখুন',
                'highlights'    => [
                    ['label' => 'প্রতি শেয়ার', 'value' => '৳ ২০,০০০'],
                    ['label' => 'লভ্যাংশ মডেল', 'value' => '৮০:২০ / ৬০:৪০'],
                    ['label' => 'ফিক্সড পুল', 'value' => '৫০% নিট'],
                    ['label' => 'লক-ইন মেয়াদ', 'value' => '২ বছর'],
                ],
            ],
            'demo_card' => [
                'brand'        => 'SUNAMSHOP',
                'company'      => 'Supplylink Bangladesh Ltd.',
                'badge'        => 'ভেরিফায়েড পার্টনার',
                'slot_code'    => 'SSM-001',
                'full_name'    => 'ফাউন্ডার মেম্বার কার্ড',
                'share_label'  => 'শেয়ার: ৳ ২০,০০০',
                'phone'        => '017XX-XXXXXX',
                'qr_label'     => 'SAMPLE QR',
                'ledger_title' => 'মোট ফাউন্ডার পরিবার',
                'ledger_note'  => 'কনফার্মের পর QR কার্ড চালু হয়',
            ],
            'about' => [
                'title'    => 'অংশীদারিত্বের সুবিধা ও স্বচ্ছ চুক্তি কাঠামো',
                'subtitle' => 'সুনামগঞ্জের ১০০টি পরিবার নিয়ে গড়ে ওঠা এই সুপার শপের প্রতিটি বিনিয়োগ অফিসিয়াল নন-জুডিশিয়াল স্ট্যাম্প চুক্তি এবং QR ভেরিফায়েড কার্ডের মাধ্যমে সংরক্ষিত থাকবে।',
                'benefits' => [
                    [
                        'title'       => 'ফেজ-ভিত্তিক নিট মুনাফা বণ্টন (৮০:২০ / ৬০:৪০)',
                        'description' => 'ধাপ ১-এ নিট মুনাফার ৮০% (৫০% ফিক্সড + ৩০% শপার বোনাস) এবং মূলধন রিকভারির পর ধাপ ২-এ ৬০% (৫০% ফিক্সড + ১০% শপার বোনাস) ফাউন্ডার পরিবারগুলোর মধ্যে বণ্টন করা হবে।',
                    ],
                    [
                        'title'       => 'স্বচ্ছ মুনাফা ও শপার বোনাস বণ্টন',
                        'description' => 'কোম্পানির চূড়ান্ত নীতিমালা (ধারা ৯) অনুযায়ী ফ্ল্যাট ডিসকাউন্টের পরিবর্তে অনুমোদিত ফেজ-ভিত্তিক মুনাফা ও শপার বোনাস বণ্টন করা হয়।',
                    ],
                    [
                        'title'       => '২ বছর লক-ইন ও নমিনি অধিকার',
                        'description' => 'বিনিয়োগকৃত ৳ ২০,০০০ দুই বছরের জন্য শপ মূলধনে সুরক্ষিত থাকবে এবং নমিনির আইনি অধিকার চুক্তিতে উল্লেখ থাকবে।',
                    ],
                ],
            ],
            'capital' => [
                'kicker' => 'তহবিল ব্যবহারের পরিকল্পনা',
                'title'  => 'মোট ৳ ২০,০০,০০০ মূলধন বণ্টন',
                'badge'  => '১০০% স্বচ্ছ বাজেট',
                'items'  => [
                    [
                        'title'       => 'সুপার শপ পণ্য ক্রয় ও স্টক',
                        'subtitle'    => 'দৈনন্দিন গ্রোসারি ও নিত্যপ্রয়োজনীয় পণ্য',
                        'amount'      => '৳ ১২,০০,০০০',
                        'percent'     => 60,
                        'short_label' => '৬০% স্টক',
                    ],
                    [
                        'title'       => 'শপ ডেকোরেশন, র‍্যাক ও POS',
                        'subtitle'    => 'ইনটেরিয়র, ফ্রিজার ও বিলিং কাউন্টার',
                        'amount'      => '৳ ৫,০০,০০০',
                        'percent'     => 25,
                        'short_label' => '২৫% শপ',
                    ],
                    [
                        'title'       => 'জরুরি রিজার্ভ ও অপারেশন ফান্ড',
                        'subtitle'    => 'নিরাপদ ব্যাকআপ ও তাৎক্ষণিক রি-স্টকিং',
                        'amount'      => '৳ ৩,০০,০০০',
                        'percent'     => 15,
                        'short_label' => '১৫%',
                    ],
                ],
            ],
            'steps' => [
                'title'    => 'অংশীদারিত্ব কনফার্ম ও QR কার্ড চালুর ৪টি ধাপ',
                'subtitle' => 'আগে তথ্য জেনে কথা বলে নিশ্চিত হয়ে তবেই বিনিয়োগ সম্পন্ন করুন।',
                'items'    => [
                    [
                        'num'         => '০১',
                        'title'       => 'আগ্রহী ফর্ম পূরণ',
                        'description' => 'নিচের সহজ ফর্মে শুধু আপনার নাম, মোবাইল নম্বর ও ঠিকানা জমা দিন।',
                    ],
                    [
                        'num'         => '০২',
                        'title'       => 'প্রতিনিধির যোগাযোগ',
                        'description' => 'আমাদের টিম ফোনে বা সরাসরি কথা বলে শর্তাবলি বুঝিয়ে দেবেন।',
                    ],
                    [
                        'num'         => '০৩',
                        'title'       => 'অ্যাডমিন কনফার্মেশন',
                        'description' => 'NID ও ৳ ২০,০০০ পেমেন্ট যাচাইয়ের পর সুপার অ্যাডমিন স্লট কনফার্ম করবেন।',
                    ],
                    [
                        'num'         => '০৪',
                        'title'       => 'ডকুমেন্টস ও QR কার্ড',
                        'description' => 'পোর্টালে লগইন করে স্থায়ী SSM আইডি, স্ট্যাম্প চুক্তি ও QR কার্ড ডাউনলোড করুন।',
                    ],
                ],
            ],
            'authority' => [
                'kicker'         => 'প্রাতিষ্ঠানিক ব্যবস্থাপনায়',
                'company'        => 'Supplylink Bangladesh Ltd.',
                'subtitle'       => 'সাপ্লাইলিংক বাংলাদেশ লিমিটেড-এর সরাসরি পরিচালনা পর্ষদের তত্ত্বাবধানে পরিচালিত।',
                'chairman_label' => 'চেয়ারম্যান',
                'chairman_name'  => 'জনাব মো: শুকুর আলী',
                'md_label'       => 'ব্যবস্থাপনা পরিচালক',
                'md_name'        => 'জনাব শাহরিয়ার রুবেল',
            ],
            'lead_form' => [
                'badge'         => 'আগ্রহী বিনিয়োগকারী নিবন্ধন ফর্ম',
                'title'         => 'অংশ নিতে চাইলে আপনার নাম ও নম্বর দিন',
                'subtitle'      => 'এখন কোনো টাকা বা ডকুমেন্ট লাগবে না। ফর্ম পূরণ করলে আমাদের প্রতিনিধি ফোনে বিস্তারিত কথা বলে কনফার্ম করবেন।',
                'form_title'    => 'আপনার প্রাথমিক তথ্য দিন',
                'form_subtitle' => 'তারকা (*) চিহ্নিত ঘরগুলো পূরণ করা আবশ্যক — দল সরাসরি কথা বলবে',
                'submit_label'  => 'তথ্য জমা দিন',
                'footer_note'   => 'অ্যাডমিন টিম সরাসরি আপনার নম্বরে যোগাযোগ করবেন',
                'features'      => [
                    [
                        'title'       => 'এখন কোনো টাকা লাগবে না',
                        'description' => 'আগে সব কিছু জেনে বুঝে তারপর কনফার্ম করার সুযোগ',
                    ],
                    [
                        'title'       => 'সরাসরি ফোনে যোগাযোগ',
                        'description' => 'আমাদের টিম কথা বলে সকল শর্ত ও ধাপ পরিষ্কার করবে',
                    ],
                    [
                        'title'       => 'অ্যাডমিন কনফার্মের পর QR কার্ড',
                        'description' => 'স্থায়ী SSM আইডি, ৩০০ টাকার স্ট্যাম্প চুক্তিপত্র ও সার্টিফিকেট',
                    ],
                ],
            ],
        ];
    }

    private static function sanitizeContentText(mixed $value, string $fallback, int $maxLen = 500): string
    {
        if (!is_string($value) && !is_numeric($value)) {
            return $fallback;
        }
        $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', trim((string) $value)) ?? '';
        if ($clean === '') {
            return $fallback;
        }
        return mb_strlen($clean) > $maxLen ? mb_substr($clean, 0, $maxLen) : $clean;
    }

    private static function sanitizeSiteContentNode(mixed $input, mixed $default, string $key = ''): mixed
    {
        if (is_int($default)) {
            $num = is_numeric($input) ? (int) $input : $default;
            return max(0, min(100, $num));
        }

        if (is_string($default)) {
            $maxLen = in_array($key, ['description', 'subtitle', 'footer_tagline'], true) ? 800 : 250;
            return self::sanitizeContentText($input, $default, $maxLen);
        }

        if (is_array($default)) {
            $source = is_array($input) ? $input : [];
            $result = [];
            foreach ($default as $k => $defVal) {
                $inVal = $source[$k] ?? null;
                $result[$k] = self::sanitizeSiteContentNode($inVal, $defVal, is_string($k) ? $k : $key);
            }
            return $result;
        }

        return $default;
    }

    public static function mergeSiteContent(array $input): array
    {
        return self::sanitizeSiteContentNode($input, self::getDefaultSiteContent());
    }

    public static function loadSiteContent(PDO $pdo): array
    {
        try {
            $raw = $pdo->query('SELECT site_content FROM investor_settings WHERE id = 1 LIMIT 1')->fetchColumn();
            if (is_string($raw) && trim($raw) !== '') {
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) {
                    return self::mergeSiteContent($decoded);
                }
            }
        } catch (Throwable) {
        }

        return self::getDefaultSiteContent();
    }
}

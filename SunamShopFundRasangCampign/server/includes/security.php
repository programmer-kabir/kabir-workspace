<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

function is_allowed_cors_origin(string $origin, array $patterns): bool
{
    foreach ($patterns as $pattern) {
        if ($pattern === '') {
            continue;
        }
        if ($origin === $pattern) {
            return true;
        }
        // Support wildcard subdomain rules such as https://*.sunamshop.com
        if (str_contains($pattern, '*.')) {
            $regex = '#^' . str_replace('\*\.', '[a-z0-9-]+(?:\.[a-z0-9-]+)*\.', preg_quote($pattern, '#')) . '$#i';
            if (preg_match($regex, $origin) === 1) {
                return true;
            }
        }
    }
    return false;
}

/**
 * Sends CORS headers for allowed frontend dev/prod origins and handles OPTIONS preflight.
 */
function send_cors_headers(): void
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') {
        $allowedRaw = env_val('CORS_ALLOWED_ORIGINS', '');
        $allowed = array_filter(array_map('trim', explode(',', $allowedRaw)));
        if (is_allowed_cors_origin($origin, $allowed)) {
            header('Access-Control-Allow-Origin: ' . $origin);
            header('Vary: Origin');
            header('Access-Control-Allow-Credentials: true');
            header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
            header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        }
    }

    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

/**
 * Sends a JSON response and terminates execution.
 */
function json_response(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, no-cache, must-revalidate');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Sends a standardized JSON error response and terminates execution.
 */
function json_error(string $message, int $status = 400, array $extra = []): never
{
    json_response(array_merge(['ok' => false, 'error' => $message], $extra), $status);
}

/**
 * Enforces expected HTTP method on API endpoints.
 */
function require_method(string $method): void
{
    if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== strtoupper($method)) {
        json_error('Method not allowed.', 405);
    }
}

/**
 * Returns (or initializes) the session CSRF token.
 */
function get_csrf_token(): string
{
    init_secure_session();
    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

/**
 * Verifies CSRF token from X-CSRF-Token header or POST field using hash_equals().
 */
function verify_csrf_token(?string $token = null): void
{
    init_secure_session();
    $sessionToken = $_SESSION['csrf_token'] ?? '';
    $provided = $token
        ?? ($_SERVER['HTTP_X_CSRF_TOKEN'] ?? null)
        ?? ($_POST['csrf_token'] ?? '');

    if (!is_string($sessionToken) || $sessionToken === '' || !is_string($provided) || !hash_equals($sessionToken, $provided)) {
        json_error('Invalid or missing CSRF token. Please refresh and try again.', 403);
    }
}

/**
 * HTML-escapes strings safely for output rendering.
 */
function e(?string $value): string
{
    return htmlspecialchars($value ?? '', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

/**
 * Returns the validated client IP from REMOTE_ADDR.
 */
function get_client_ip(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return filter_var($ip, FILTER_VALIDATE_IP) !== false ? $ip : '0.0.0.0';
}

/**
 * Enforces IP + action rate limiting backed by the `rate_limits` table.
 */
function enforce_rate_limit(PDO $pdo, string $actionKey, int $maxAttempts, int $windowSeconds): void
{
    $ip = get_client_ip();

    $upsert = $pdo->prepare(
        'INSERT INTO rate_limits (ip_address, action_key, attempts, window_start)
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
        'SELECT attempts FROM rate_limits WHERE ip_address = :ip AND action_key = :action_key LIMIT 1'
    );
    $check->execute([':ip' => $ip, ':action_key' => $actionKey]);
    $attempts = (int) ($check->fetchColumn() ?: 0);

    if ($attempts > $maxAttempts) {
        json_error('Too many requests. Please wait a few minutes before trying again.', 429);
    }
}

/**
 * Requires an authenticated investor session (strictly isolated from admin_id).
 */
function require_investor_auth(): int
{
    init_secure_session();
    $investorId = $_SESSION['investor_id'] ?? null;
    if (!is_int($investorId) || $investorId <= 0) {
        json_error('Authentication required.', 401);
    }
    return $investorId;
}

/**
 * Requires an authenticated super admin session (strictly isolated from investor_id).
 */
function require_admin_auth(): int
{
    init_secure_session();
    $adminId = $_SESSION['admin_id'] ?? null;
    if (!is_int($adminId) || $adminId <= 0) {
        json_error('Admin authentication required.', 401);
    }
    return $adminId;
}

/**
 * Verifies an active admin record in DB and optionally enforces super_admin role.
 */
function require_admin_session_record(PDO $pdo, bool $requireSuperAdmin = false): array
{
    $adminId = require_admin_auth();
    $stmt = $pdo->prepare(
        'SELECT id, name, designation, email, role, is_active FROM admins WHERE id = :id LIMIT 1'
    );
    $stmt->execute([':id' => $adminId]);
    $admin = $stmt->fetch();

    if (!$admin || (int) $admin['is_active'] !== 1) {
        unset($_SESSION['admin_id']);
        json_error('অ্যাডমিন অ্যাকাউন্ট নিষ্ক্রিয় অথবা সেশন বৈধ নয়।', 401);
    }

    if ($requireSuperAdmin && $admin['role'] !== 'super_admin') {
        json_error('এই অ্যাকশনটি শুধুমাত্র সুপার অ্যাডমিনের জন্য সংরক্ষিত।', 403);
    }

    return $admin;
}

/**
 * Validates an uploaded image via finfo + GD re-encoding (strips EXIF & embedded payloads)
 * and stores it under a random filename in $destDir.
 *
 * @throws RuntimeException When validation or storage fails.
 */
function sanitize_and_store_image(array $file, string $destDir, int $maxBytes = 3145728): string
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

    $image = match ($mime) {
        'image/jpeg' => @imagecreatefromjpeg($tmpPath),
        'image/png'  => @imagecreatefrompng($tmpPath),
        'image/webp' => @imagecreatefromwebp($tmpPath),
    };

    if (!$image) {
        throw new RuntimeException('Failed to decode image.');
    }

    if (!is_dir($destDir) && !mkdir($destDir, 0750, true) && !is_dir($destDir)) {
        imagedestroy($image);
        throw new RuntimeException('Unable to prepare storage directory.');
    }

    $ext = $allowed[$mime];
    $filename = bin2hex(random_bytes(16)) . '.' . $ext;
    $targetPath = rtrim($destDir, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . $filename;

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

/**
 * Validates a canvas PNG data URI, re-encodes it via GD to prevent SVG/payload injection,
 * and saves it to $destDir.
 *
 * @throws RuntimeException When signature data is invalid.
 */
function sanitize_and_store_signature_png(string $dataUri, string $destDir, int $maxDecodedBytes = 524288): string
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

/**
 * Neutralizes CSV Formula Injection (=, +, -, @, tab, CR prefixes).
 */
function sanitize_csv_cell(mixed $value): string
{
    $str = (string) ($value ?? '');
    if ($str !== '' && preg_match('/^[=+\-@\t\r]/', $str) === 1) {
        return "'" . $str;
    }
    return $str;
}

/**
 * Converts Bengali numerals to ASCII digits for consistent phone/NID normalization.
 */
function normalize_bd_digits(string $value): string
{
    return strtr($value, [
        '০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4',
        '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9',
    ]);
}

/**
 * Normalizes a Bangladeshi mobile number (e.g. +88017... or 01712-345678 -> 01712345678).
 */
function normalize_bd_phone(string $phone): string
{
    $clean = preg_replace('/[\s\-]+/', '', normalize_bd_digits(trim($phone))) ?? '';
    if (str_starts_with($clean, '+8801')) {
        $clean = substr($clean, 3);
    } elseif (str_starts_with($clean, '8801') && strlen($clean) === 13) {
        $clean = substr($clean, 2);
    }
    return $clean;
}

/**
 * Normalizes an NID number (converts Bengali digits and strips spaces/hyphens).
 */
function normalize_nid_number(string $nid): string
{
    return preg_replace('/[\s\-]+/', '', normalize_bd_digits(trim($nid))) ?? '';
}

/**
 * Enforces strict uniqueness of phone and non-empty NID across ALL records in investors.
 * Rolls back an active transaction and sends a 409 JSON error if a duplicate exists.
 */
function assert_unique_investor_identity(PDO $pdo, string $phone, string $nidNumber = '', int $excludeInvestorId = 0): void
{
    if ($nidNumber !== '') {
        $stmt = $pdo->prepare(
            "SELECT id, full_name, status, phone, nid_number
             FROM investors
             WHERE id != :exclude_id
               AND (phone = :phone OR nid_number = :nid_val)
             LIMIT 1"
        );
        $stmt->execute([
            ':exclude_id' => $excludeInvestorId,
            ':phone'      => $phone,
            ':nid_val'    => $nidNumber,
        ]);
    } else {
        $stmt = $pdo->prepare(
            "SELECT id, full_name, status, phone, nid_number
             FROM investors
             WHERE id != :exclude_id
               AND phone = :phone
             LIMIT 1"
        );
        $stmt->execute([
            ':exclude_id' => $excludeInvestorId,
            ':phone'      => $phone,
        ]);
    }
    $dup = $stmt->fetch();
    if (!$dup) {
        return;
    }

    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }

    if ($dup['phone'] === $phone && $nidNumber !== '' && $dup['nid_number'] === $nidNumber) {
        json_error("এই মোবাইল নম্বর ও এনআইডি নম্বরটি ইতিমধ্যে অন্য একটি রেকর্ডে ({$dup['full_name']}) ব্যবহৃত হয়েছে।", 409);
    }
    if ($dup['phone'] === $phone) {
        json_error("এই মোবাইল নম্বরটি ইতিমধ্যে অন্য একটি রেকর্ডে ({$dup['full_name']}) ব্যবহৃত হয়েছে।", 409);
    }
    json_error("এই এনআইডি নম্বরটি ইতিমধ্যে অন্য একটি রেকর্ডে ({$dup['full_name']}) ব্যবহৃত হয়েছে।", 409);
}

/**
 * Records an action into audit_logs.
 */
function write_audit_log(PDO $pdo, ?int $adminId, string $action, ?int $targetInvestorId, array $details = []): void
{
    $stmt = $pdo->prepare(
        'INSERT INTO audit_logs (admin_id, action, target_investor_id, details, ip_address)
         VALUES (:admin_id, :action, :target_investor_id, :details, :ip_address)'
    );
    $stmt->execute([
        ':admin_id'           => $adminId,
        ':action'             => $action,
        ':target_investor_id' => $targetInvestorId,
        ':details'            => $details !== [] ? json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
        ':ip_address'         => PHP_SAPI === 'cli' ? '127.0.0.1' : get_client_ip(),
    ]);
}

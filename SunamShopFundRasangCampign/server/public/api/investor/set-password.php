<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

try {
    init_secure_session();
    $investorId = $_SESSION['pin_reset_investor_id'] ?? null;
    if (!is_int($investorId) || $investorId <= 0) {
        json_error('পিন যাচাইয়ের সেশন পাওয়া যায়নি বা মেয়াদ শেষ হয়েছে। অনুগ্রহ করে পুনরায় পিন দিন।', 401);
    }

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $newPassword = (string) ($body['new_password'] ?? '');
    $confirmPassword = (string) ($body['confirm_password'] ?? '');

    if (strlen($newPassword) < 8 || strlen($newPassword) > 128) {
        json_error('নতুন পাসওয়ার্ড কমপক্ষে ৮ ক্যারেক্টারের হতে হবে।', 422);
    }
    if ($newPassword !== $confirmPassword) {
        json_error('নতুন পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি।', 422);
    }

    $pdo = get_db();
    $stmt = $pdo->prepare(
        'UPDATE investors
         SET password_hash = :hash,
             failed_login_attempts = 0,
             locked_until = NULL,
             updated_at = NOW()
         WHERE id = :id'
    );
    $stmt->execute([
        ':hash' => password_hash($newPassword, PASSWORD_DEFAULT),
        ':id'   => $investorId,
    ]);

    write_audit_log($pdo, null, 'investor_password_reset_via_pin', $investorId);

    unset($_SESSION['pin_reset_investor_id'], $_SESSION['admin_id']);
    session_regenerate_id(true);
    $_SESSION['investor_id'] = $investorId;

    json_response([
        'ok'      => true,
        'message' => 'নতুন পাসওয়ার্ড সফলভাবে সেট হয়েছে!',
    ]);
} catch (Throwable $e) {
    error_log('Investor set-password error: ' . $e->getMessage());
    json_error('পাসওয়ার্ড আপডেট করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
}

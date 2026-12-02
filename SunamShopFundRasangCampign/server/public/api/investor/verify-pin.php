<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

try {
    $pdo = get_db();
    enforce_rate_limit($pdo, 'investor_verify_pin', 8, 900);

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $phone = preg_replace('/\s+/', '', trim((string) ($body['phone'] ?? '')));
    $pin = preg_replace('/\s+/', '', trim((string) ($body['pin'] ?? '')));

    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1 || preg_match('/^\d{6}$/', $pin) !== 1) {
        json_error('সঠিক ১১ ডিজিটের মোবাইল নম্বর এবং ৬ ডিজিটের রিসেট পিন দিন।', 422);
    }

    $stmt = $pdo->prepare(
        "SELECT id, reset_pin_hash,
                (reset_pin_expires_at IS NOT NULL AND reset_pin_expires_at > NOW()) AS pin_not_expired
         FROM investors
         WHERE phone = :phone
         ORDER BY FIELD(status, 'approved', 'pending', 'rejected', 'expired'), id DESC
         LIMIT 1"
    );
    $stmt->execute([':phone' => $phone]);
    $investor = $stmt->fetch();

    if (
        !$investor ||
        empty($investor['reset_pin_hash']) ||
        (int) $investor['pin_not_expired'] !== 1 ||
        !password_verify($pin, (string) $investor['reset_pin_hash'])
    ) {
        json_error('রিসেট পিনটি ভুল অথবা মেয়াদ শেষ হয়ে গেছে। অ্যাডমিনের কাছ থেকে নতুন পিন নিন।', 401);
    }

    // Consume one-time PIN and clear any login lockout immediately
    $consume = $pdo->prepare(
        'UPDATE investors
         SET reset_pin_hash = NULL,
             reset_pin_expires_at = NULL,
             failed_login_attempts = 0,
             locked_until = NULL,
             updated_at = NOW()
         WHERE id = :id'
    );
    $consume->execute([':id' => (int) $investor['id']]);

    init_secure_session();
    session_regenerate_id(true);
    unset($_SESSION['investor_id'], $_SESSION['admin_id']);
    $_SESSION['pin_reset_investor_id'] = (int) $investor['id'];

    json_response([
        'ok'      => true,
        'message' => 'পিন যাচাই সফল হয়েছে। অনুগ্রহ করে নতুন পাসওয়ার্ড সেট করুন।',
    ]);
} catch (Throwable $e) {
    error_log('Investor verify-pin error: ' . $e->getMessage());
    json_error('পিন যাচাই করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
}

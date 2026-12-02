<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

try {
    $pdo = get_db();
    enforce_rate_limit($pdo, 'investor_login', 15, 600);

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $phone = preg_replace('/\s+/', '', trim((string) ($body['phone'] ?? '')));
    $password = (string) ($body['password'] ?? '');

    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1 || $password === '') {
        json_error('সঠিক ১১ ডিজিটের মোবাইল নম্বর এবং পাসওয়ার্ড দিন।', 422);
    }

    $stmt = $pdo->prepare(
        "SELECT id, password_hash, status, failed_login_attempts,
                (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked
         FROM investors
         WHERE phone = :phone
         ORDER BY FIELD(status, 'approved', 'pending', 'rejected', 'expired'), id DESC
         LIMIT 1"
    );
    $stmt->execute([':phone' => $phone]);
    $investor = $stmt->fetch();

    if (!$investor) {
        json_error('মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।', 401);
    }

    if ($investor['status'] === 'lead' || (string) $investor['password_hash'] === '') {
        json_error('আপনার আবেদনটি এখনো যাচাই পর্যায়ে আছে। অ্যাডমিন কনফার্ম করার পর প্রদত্ত পিন/পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।', 403);
    }

    if ((int) $investor['is_locked'] === 1) {
        json_error('অনেকবার ভুল পাসওয়ার্ড দেওয়ায় আপনার অ্যাকাউন্ট ১৫ মিনিটের জন্য সাময়িকভাবে লক করা হয়েছে।', 423);
    }

    if (!password_verify($password, (string) $investor['password_hash'])) {
        $attempts = ((int) $investor['failed_login_attempts']) + 1;
        if ($attempts >= 5) {
            $lockStmt = $pdo->prepare(
                'UPDATE investors
                 SET failed_login_attempts = :attempts,
                     locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE),
                     updated_at = NOW()
                 WHERE id = :id'
            );
            $lockStmt->execute([':attempts' => $attempts, ':id' => (int) $investor['id']]);
            json_error('৫ বার ভুল পাসওয়ার্ড দেওয়ায় অ্যাকাউন্ট ১৫ মিনিটের জন্য লক করা হয়েছে।', 423);
        }

        $failStmt = $pdo->prepare(
            'UPDATE investors SET failed_login_attempts = :attempts, updated_at = NOW() WHERE id = :id'
        );
        $failStmt->execute([':attempts' => $attempts, ':id' => (int) $investor['id']]);
        json_error('মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।', 401);
    }

    $clearStmt = $pdo->prepare(
        'UPDATE investors SET failed_login_attempts = 0, locked_until = NULL WHERE id = :id'
    );
    $clearStmt->execute([':id' => (int) $investor['id']]);

    init_secure_session();
    session_regenerate_id(true);
    unset($_SESSION['admin_id'], $_SESSION['pin_reset_investor_id']);
    $_SESSION['investor_id'] = (int) $investor['id'];

    json_response([
        'ok'          => true,
        'investor_id' => (int) $investor['id'],
        'status'      => $investor['status'],
    ]);
} catch (Throwable $e) {
    error_log('Investor login error: ' . $e->getMessage());
    json_error('লগইন করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
}

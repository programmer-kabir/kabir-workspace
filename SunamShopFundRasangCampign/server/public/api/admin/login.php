<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

try {
    $pdo = get_db();
    enforce_rate_limit($pdo, 'admin_login', 10, 600);

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $email = trim((string) ($body['email'] ?? ''));
    $password = (string) ($body['password'] ?? '');

    if ($email === '' || filter_var($email, FILTER_VALIDATE_EMAIL) === false || $password === '') {
        json_error('সঠিক ইমেইল এবং পাসওয়ার্ড দিন।', 422);
    }

    $stmt = $pdo->prepare(
        'SELECT id, name, designation, email, role, is_active, password_hash, failed_login_attempts,
                (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked
         FROM admins
         WHERE email = :email
         LIMIT 1'
    );
    $stmt->execute([':email' => $email]);
    $admin = $stmt->fetch();

    if (!$admin) {
        json_error('ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।', 401);
    }

    if ((int) $admin['is_active'] !== 1) {
        json_error('আপনার অ্যাডমিন অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে। সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।', 403);
    }

    if ((int) $admin['is_locked'] === 1) {
        json_error('অনেকবার ভুল পাসওয়ার্ড দেওয়ায় অ্যাডমিন অ্যাকাউন্ট ১৫ মিনিটের জন্য লক করা হয়েছে।', 423);
    }

    if (!password_verify($password, (string) $admin['password_hash'])) {
        $attempts = ((int) $admin['failed_login_attempts']) + 1;
        if ($attempts >= 5) {
            $lockStmt = $pdo->prepare(
                'UPDATE admins
                 SET failed_login_attempts = :attempts,
                     locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE)
                 WHERE id = :id'
            );
            $lockStmt->execute([':attempts' => $attempts, ':id' => (int) $admin['id']]);
            json_error('৫ বার ভুল পাসওয়ার্ড দেওয়ায় অ্যাকাউন্ট ১৫ মিনিটের জন্য লক করা হয়েছে।', 423);
        }

        $failStmt = $pdo->prepare('UPDATE admins SET failed_login_attempts = :attempts WHERE id = :id');
        $failStmt->execute([':attempts' => $attempts, ':id' => (int) $admin['id']]);
        json_error('ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।', 401);
    }

    $clearStmt = $pdo->prepare('UPDATE admins SET failed_login_attempts = 0, locked_until = NULL WHERE id = :id');
    $clearStmt->execute([':id' => (int) $admin['id']]);

    init_secure_session();
    session_regenerate_id(true);
    unset($_SESSION['investor_id'], $_SESSION['pin_reset_investor_id']);
    $_SESSION['admin_id'] = (int) $admin['id'];

    write_audit_log($pdo, (int) $admin['id'], 'admin_login', null);

    json_response([
        'ok'    => true,
        'admin' => [
            'id'          => (int) $admin['id'],
            'name'        => $admin['name'],
            'designation' => $admin['designation'],
            'email'       => $admin['email'],
            'role'        => $admin['role'],
        ],
    ]);
} catch (Throwable $e) {
    error_log('Admin login error: ' . $e->getMessage());
    json_error('অ্যাডমিন লগইন করা যায়নি।', 500);
}

<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, true);
    $adminId = (int) $admin['id'];

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $investorId = (int) ($body['investor_id'] ?? 0);
    if ($investorId <= 0) {
        json_error('Invalid investor ID.', 422);
    }

    $stmt = $pdo->prepare('SELECT id, full_name, phone FROM investors WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $investorId]);
    $investor = $stmt->fetch();

    if (!$investor) {
        json_error('ইনভেস্টর পাওয়া যায়নি।', 404);
    }

    $pin = (string) random_int(100000, 999999);
    $upd = $pdo->prepare(
        'UPDATE investors
         SET reset_pin_hash = :hash,
             reset_pin_expires_at = DATE_ADD(NOW(), INTERVAL 30 MINUTE),
             updated_at = NOW()
         WHERE id = :id'
    );
    $upd->execute([
        ':hash' => password_hash($pin, PASSWORD_DEFAULT),
        ':id'   => $investorId,
    ]);

    write_audit_log($pdo, $adminId, 'admin_generate_reset_pin', $investorId);

    json_response([
        'ok'                 => true,
        'pin'                => $pin,
        'expires_in_minutes' => 30,
        'investor_name'      => $investor['full_name'],
        'investor_phone'     => $investor['phone'],
    ]);
} catch (Throwable $e) {
    error_log('Admin generate_pin error: ' . $e->getMessage());
    json_error('রিসেট পিন তৈরি করা যায়নি।', 500);
}

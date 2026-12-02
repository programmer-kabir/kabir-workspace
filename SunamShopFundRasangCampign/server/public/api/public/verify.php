<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/documents.php';

send_cors_headers();
require_method('GET');

try {
    $pdo = get_db();
    enforce_rate_limit($pdo, 'verify_qr', 30, 60);

    $code = (string) ($_GET['code'] ?? '');
    $hash = (string) ($_GET['hash'] ?? '');

    $member = verify_membership_token($pdo, $code, $hash);
    if ($member === null) {
        json_error('Invalid or Inactive Membership', 404, ['valid' => false]);
    }

    json_response([
        'ok'     => true,
        'valid'  => true,
        'member' => $member,
    ]);
} catch (Throwable $e) {
    error_log('Public verify API error: ' . $e->getMessage());
    json_error('Verification service unavailable right now.', 500);
}

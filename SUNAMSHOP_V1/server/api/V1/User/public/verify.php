<?php

declare(strict_types=1);

InvestorService::requireMethod('GET');

try {
    $pdo = Database::connection();
    InvestorService::enforceRateLimit($pdo, 'verify_qr', 30, 60);

    $code = (string) ($_GET['code'] ?? '');
    $hash = (string) ($_GET['hash'] ?? '');

    $member = InvestorService::verifyMembershipToken($pdo, $code, $hash);
    if ($member === null) {
        InvestorService::jsonError('Invalid or Inactive Membership', 404, ['valid' => false]);
    }

    InvestorService::jsonResponse([
        'ok'     => true,
        'valid'  => true,
        'member' => $member,
    ]);
} catch (Throwable $e) {
    error_log('Public verify API error: ' . $e->getMessage());
    InvestorService::jsonError('Verification service unavailable right now.', 500);
}

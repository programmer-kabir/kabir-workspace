<?php

declare(strict_types=1);

InvestorService::requireMethod('POST');
InvestorService::verifyCsrfToken();

try {
    $pdo = Database::connection();
    InvestorService::enforceRateLimit($pdo, 'investor_login', 15, 600);

    $body = Response::requestJson();
    $phone = InvestorService::normalizeBdPhone((string) ($body['phone'] ?? ''));
    $password = (string) ($body['password'] ?? '');

    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1 || $password === '') {
        InvestorService::jsonError('সঠিক ১১ ডিজিটের মোবাইল নম্বর এবং পাসওয়ার্ড দিন।', 422);
    }

    $stmt = $pdo->prepare(
        "SELECT i.id, i.user_id, u.password AS password_hash, i.status, u.failed_login_attempts,
                (u.locked_until IS NOT NULL AND u.locked_until > NOW()) AS is_locked
         FROM investors i
         INNER JOIN users u ON u.id = i.user_id
         WHERE u.phone = :phone
         ORDER BY FIELD(i.status, 'approved', 'pending', 'rejected', 'expired', 'lead'), i.id DESC
         LIMIT 1"
    );
    $stmt->execute([':phone' => $phone]);
    $investor = $stmt->fetch();

    if (!$investor) {
        InvestorService::jsonError('মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।', 401);
    }

    if ($investor['status'] === 'lead' || (string) $investor['password_hash'] === '') {
        InvestorService::jsonError('আপনার আবেদনটি এখনো যাচাই পর্যায়ে আছে। অ্যাডমিন কনফার্ম করার পর প্রদত্ত পিন/পাসওয়ার্ড দিয়ে লগইন করতে পারবেন।', 403);
    }

    if ((int) $investor['is_locked'] === 1) {
        InvestorService::jsonError('অনেকবার ভুল পাসওয়ার্ড দেওয়ায় আপনার অ্যাকাউন্ট ১৫ মিনিটের জন্য সাময়িকভাবে লক করা হয়েছে।', 423);
    }

    if (!password_verify($password, (string) $investor['password_hash'])) {
        $attempts = ((int) $investor['failed_login_attempts']) + 1;
        if ($attempts >= 5) {
            $lockStmt = $pdo->prepare(
                'UPDATE users
                 SET failed_login_attempts = :attempts,
                     locked_until = DATE_ADD(NOW(), INTERVAL 15 MINUTE),
                     updated_at = NOW()
                 WHERE id = :id'
            );
            $lockStmt->execute([':attempts' => $attempts, ':id' => (int) $investor['user_id']]);
            InvestorService::jsonError('৫ বার ভুল পাসওয়ার্ড দেওয়ায় অ্যাকাউন্ট ১৫ মিনিটের জন্য লক করা হয়েছে।', 423);
        }

        $pdo->prepare('UPDATE users SET failed_login_attempts = :attempts, updated_at = NOW() WHERE id = :id')
            ->execute([':attempts' => $attempts, ':id' => (int) $investor['user_id']]);
        InvestorService::jsonError('মোবাইল নম্বর অথবা পাসওয়ার্ড সঠিক নয়।', 401);
    }

    $pdo->prepare('UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = :id')
        ->execute([':id' => (int) $investor['user_id']]);

    InvestorService::initInvestorSession();
    session_regenerate_id(true);
    $_SESSION['investor_id'] = (int) $investor['id'];

    InvestorService::jsonResponse([
        'ok'          => true,
        'investor_id' => (int) $investor['id'],
        'status'      => $investor['status'],
    ]);
} catch (Throwable $e) {
    error_log('Investor login error: ' . $e->getMessage());
    InvestorService::jsonError('লগইন করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
}

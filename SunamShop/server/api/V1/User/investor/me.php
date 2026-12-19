<?php

declare(strict_types=1);

InvestorService::requireMethod('GET');

try {
    $investorId = InvestorService::requireInvestorAuth();
    $pdo = Database::connection();

    InvestorService::expireOverduePendingSlots($pdo, false);

    $stmt = $pdo->prepare(
        'SELECT id, slot_number, slot_code, full_name, guardian_name, phone, email, address,
                nid_number, nominee_name, nominee_relation, nominee_nid_phone,
                verification_hash, status, reject_reason, expires_at,
                GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), expires_at)) AS seconds_remaining,
                created_at, approved_at, rejected_at
         FROM investors
         WHERE id = :id
         LIMIT 1'
    );
    $stmt->execute([':id' => $investorId]);
    $investor = $stmt->fetch();

    if (!$investor) {
        unset($_SESSION['investor_id']);
        InvestorService::jsonError('ইনভেস্টর প্রোফাইল পাওয়া যায়নি।', 401);
    }

    $payStmt = $pdo->prepare(
        'SELECT id, amount, payment_method, transaction_id, payment_status,
                verified_at, refund_note, created_at
         FROM investor_payments
         WHERE investor_id = :id
         ORDER BY id DESC'
    );
    $payStmt->execute([':id' => $investorId]);
    $payments = $payStmt->fetchAll();

    InvestorService::jsonResponse([
        'ok'         => true,
        'investor'   => $investor,
        'payments'   => $payments,
        'summary'    => InvestorService::getPublicSlotSummary($pdo),
        'csrf_token' => InvestorService::getCsrfToken(),
    ]);
} catch (Throwable $e) {
    error_log('Investor me error: ' . $e->getMessage());
    InvestorService::jsonError('ড্যাশবোর্ডের তথ্য লোড করা যায়নি।', 500);
}

<?php

declare(strict_types=1);

InvestorService::requireMethod('GET');

try {
    $investorId = InvestorService::requireInvestorAuth();
    $pdo = Database::connection();

    InvestorService::expireOverduePendingSlots($pdo, false);

    $stmt = $pdo->prepare(
        'SELECT i.id, i.slot_number, i.slot_code, u.first_name AS full_name, i.guardian_name, u.phone, u.email, i.address,
                k.nid_number, k.nominee_name, k.nominee_relation, k.nominee_nid_phone,
                k.verification_hash, i.status, i.reject_reason, i.expires_at,
                GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), i.expires_at)) AS seconds_remaining,
                i.created_at, i.approved_at, i.rejected_at
         FROM investors i
         INNER JOIN users u ON u.id = i.user_id
         LEFT JOIN investor_kyc k ON k.investor_id = i.id
         WHERE i.id = :id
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

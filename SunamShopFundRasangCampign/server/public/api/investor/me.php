<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';

send_cors_headers();
require_method('GET');

try {
    $investorId = require_investor_auth();
    $pdo = get_db();

    // Sync any overdue pending reservations so status and counters are accurate
    expire_overdue_pending_slots($pdo, false);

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
        json_error('ইনভেস্টর প্রোফাইল পাওয়া যায়নি।', 401);
    }

    $payStmt = $pdo->prepare(
        'SELECT id, amount, payment_method, transaction_id, payment_status,
                verified_at, refund_note, created_at
         FROM payments
         WHERE investor_id = :id
         ORDER BY id DESC'
    );
    $payStmt->execute([':id' => $investorId]);
    $payments = $payStmt->fetchAll();

    $summary = get_public_slot_summary($pdo);

    json_response([
        'ok'         => true,
        'investor'   => $investor,
        'payments'   => $payments,
        'summary'    => $summary,
        'csrf_token' => get_csrf_token(),
    ]);
} catch (Throwable $e) {
    error_log('Investor me error: ' . $e->getMessage());
    json_error('ড্যাশবোর্ডের তথ্য লোড করা যায়নি।', 500);
}

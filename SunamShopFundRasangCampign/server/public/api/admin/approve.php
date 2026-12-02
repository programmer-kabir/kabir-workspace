<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';
require_once dirname(__DIR__, 3) . '/includes/mailer.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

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

    $pdo->beginTransaction();
    $state = lock_and_sync_slot_state($pdo);

    $invStmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
    $invStmt->execute([':id' => $investorId]);
    $investor = $invStmt->fetch();

    if (!$investor) {
        $pdo->rollBack();
        json_error('ইনভেস্টর পাওয়া যায়নি।', 404);
    }

    if ($investor['status'] === 'expired') {
        $pdo->rollBack();
        json_error('এই আবেদনটির ২৪ ঘণ্টার মেয়াদ শেষ হয়েছে। অনুগ্রহ করে Expired ট্যাব থেকে "Re-open & Approve" ব্যবহার করুন।', 409);
    }

    if ($investor['status'] !== 'pending') {
        $pdo->rollBack();
        json_error('শুধুমাত্র Pending আবেদনই Approve করা যাবে।', 409);
    }

    if ($state['approved_slots'] >= $state['total_slots']) {
        $pdo->rollBack();
        json_error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে।', 409);
    }

    $slotNumber = allocate_next_slot_number($pdo, $state['total_slots']);
    $slotCode = format_slot_code($slotNumber);
    $verificationHash = bin2hex(random_bytes(32));

    $updInv = $pdo->prepare(
        "UPDATE investors
         SET status = 'approved',
             slot_number = :slot_number,
             slot_code = :slot_code,
             verification_hash = :verification_hash,
             approved_by = :admin_id,
             approved_at = NOW(),
             reject_reason = NULL,
             rejected_at = NULL,
             updated_at = NOW()
         WHERE id = :id"
    );
    $updInv->execute([
        ':slot_number'       => $slotNumber,
        ':slot_code'         => $slotCode,
        ':verification_hash' => $verificationHash,
        ':admin_id'          => $adminId,
        ':id'                => $investorId,
    ]);

    $updPay = $pdo->prepare(
        "UPDATE payments
         SET payment_status = 'verified',
             verified_by = :admin_id,
             verified_at = NOW()
         WHERE investor_id = :id AND payment_status = 'pending_verification'
         ORDER BY id DESC
         LIMIT 1"
    );
    $updPay->execute([':admin_id' => $adminId, ':id' => $investorId]);

    complete_pending_callbacks_on_resolution($pdo, $investorId);

    write_audit_log($pdo, $adminId, 'admin_approve_investor', $investorId, [
        'slot_code' => $slotCode,
    ]);

    $pdo->commit();

    notify_investor_decision($investor, 'approved', ['slot_code' => $slotCode]);

    json_response([
        'ok'        => true,
        'slot_code' => $slotCode,
        'message'   => "আবেদন অনুমোদিত হয়েছে! বরাদ্দকৃত স্লট: {$slotCode}",
    ]);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Admin approve error: ' . $e->getMessage());
    json_error('Approve করতে সমস্যা হয়েছে।', 500);
}

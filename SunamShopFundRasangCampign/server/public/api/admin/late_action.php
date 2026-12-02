<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';
require_once dirname(__DIR__, 3) . '/includes/mailer.php';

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
    $action = trim((string) ($body['action'] ?? ''));
    $refundNote = trim((string) ($body['refund_note'] ?? ''));

    if ($investorId <= 0 || !in_array($action, ['reopen_approve', 'mark_refund_required'], true)) {
        json_error('Invalid late verification request.', 422);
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

    if ($investor['status'] !== 'expired') {
        $pdo->rollBack();
        json_error('এই অ্যাকশনটি শুধুমাত্র Expired আবেদনের জন্য প্রযোজ্য।', 409);
    }

    if ($action === 'reopen_approve') {
        if ($state['available_slots'] <= 0) {
            $pdo->rollBack();
            json_error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে; এখন কেবল "Refund Required" মার্ক করা যাবে।', 409);
        }

        // Guard against duplicate active NID/Phone or active TX ID before reopening
        $dupInv = $pdo->prepare(
            "SELECT id FROM investors WHERE id != :id AND status IN ('pending', 'approved') AND (nid_number = :nid OR phone = :phone) LIMIT 1"
        );
        $dupInv->execute([
            ':id'    => $investorId,
            ':nid'   => $investor['nid_number'],
            ':phone' => $investor['phone'],
        ]);
        if ($dupInv->fetch()) {
            $pdo->rollBack();
            json_error('এই এনআইডি বা মোবাইল নম্বর দিয়ে ইতিমধ্যে অন্য একটি সক্রিয় স্লট রয়েছে।', 409);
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
             WHERE investor_id = :id AND payment_status IN ('pending_verification', 'expired')
             ORDER BY id DESC
             LIMIT 1"
        );
        $updPay->execute([':admin_id' => $adminId, ':id' => $investorId]);

        write_audit_log($pdo, $adminId, 'admin_late_reopen_approve', $investorId, ['slot_code' => $slotCode]);
        $pdo->commit();

        notify_investor_decision($investor, 'approved', ['slot_code' => $slotCode]);

        json_response([
            'ok'        => true,
            'slot_code' => $slotCode,
            'message'   => "এক্সপায়ার্ড আবেদন Re-open করে {$slotCode} স্লটে অ্যাপ্রুভ করা হয়েছে।",
        ]);
    }

    // mark_refund_required
    if (mb_strlen($refundNote) < 3) {
        $pdo->rollBack();
        json_error('রিফান্ড রেফারেন্স বা কারণ লিখুন।', 422);
    }

    $updPay = $pdo->prepare(
        "UPDATE payments
         SET payment_status = 'refunded',
             verified_by = :admin_id,
             verified_at = NOW(),
             refund_note = :note
         WHERE investor_id = :id
         ORDER BY id DESC
         LIMIT 1"
    );
    $updPay->execute([':admin_id' => $adminId, ':note' => $refundNote, ':id' => $investorId]);

    $updInv = $pdo->prepare(
        'UPDATE investors SET reject_reason = :reason, updated_at = NOW() WHERE id = :id'
    );
    $updInv->execute([
        ':reason' => 'স্লট পূর্ণ হওয়ায় রিফান্ড প্রক্রিয়াধীন: ' . $refundNote,
        ':id'     => $investorId,
    ]);

    write_audit_log($pdo, $adminId, 'admin_late_mark_refund', $investorId, ['refund_note' => $refundNote]);
    $pdo->commit();

    json_response([
        'ok'      => true,
        'message' => 'পেমেন্টটি Refund Required হিসেবে লগ করা হয়েছে।',
    ]);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Admin late_action error: ' . $e->getMessage());
    json_error('Late action সম্পন্ন করা যায়নি।', 500);
}

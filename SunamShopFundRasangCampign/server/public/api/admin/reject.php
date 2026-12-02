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
    $rejectReason = trim((string) ($body['reject_reason'] ?? ''));
    $refundNote = trim((string) ($body['refund_note'] ?? ''));

    if ($investorId <= 0 || mb_strlen($rejectReason) < 3) {
        json_error('বাতিলের সুনির্দিষ্ট কারণ (কমপক্ষে ৩ অক্ষর) লিখুন।', 422);
    }

    $pdo->beginTransaction();
    lock_and_sync_slot_state($pdo);

    $invStmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
    $invStmt->execute([':id' => $investorId]);
    $investor = $invStmt->fetch();

    if (!$investor) {
        $pdo->rollBack();
        json_error('ইনভেস্টর পাওয়া যায়নি।', 404);
    }

    if (!in_array($investor['status'], ['lead', 'pending'], true)) {
        $pdo->rollBack();
        json_error('শুধুমাত্র Lead অথবা Pending আবেদনই Reject করা যাবে।', 409);
    }

    $updInv = $pdo->prepare(
        "UPDATE investors
         SET status = 'rejected',
             reject_reason = :reason,
             rejected_at = NOW(),
             updated_at = NOW()
         WHERE id = :id"
    );
    $updInv->execute([':reason' => $rejectReason, ':id' => $investorId]);

    $payStatus = $refundNote !== '' ? 'refunded' : 'rejected';
    $updPay = $pdo->prepare(
        'UPDATE payments
         SET payment_status = :pstatus,
             verified_by = :admin_id,
             verified_at = NOW(),
             refund_note = :refund_note
         WHERE investor_id = :id AND payment_status = \'pending_verification\'
         ORDER BY id DESC
         LIMIT 1'
    );
    $updPay->execute([
        ':pstatus'     => $payStatus,
        ':admin_id'    => $adminId,
        ':refund_note' => $refundNote !== '' ? $refundNote : null,
        ':id'          => $investorId,
    ]);

    complete_pending_callbacks_on_resolution($pdo, $investorId);

    write_audit_log($pdo, $adminId, 'admin_reject_investor', $investorId, [
        'reason'      => $rejectReason,
        'refund_note' => $refundNote,
    ]);

    $pdo->commit();

    notify_investor_decision($investor, 'rejected', ['reason' => $rejectReason]);

    json_response([
        'ok'      => true,
        'message' => 'আবেদনটি বাতিল (Rejected) করা হয়েছে এবং স্লটটি মুক্ত হয়েছে।',
    ]);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Admin reject error: ' . $e->getMessage());
    json_error('Reject করতে সমস্যা হয়েছে।', 500);
}

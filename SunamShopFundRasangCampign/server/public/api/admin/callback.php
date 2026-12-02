<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, false);
    $adminId = (int) $admin['id'];

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $investorId = (int) ($body['investor_id'] ?? 0);
    $action = strtolower(trim((string) ($body['action'] ?? 'schedule')));
    $noteText = trim((string) ($body['note_text'] ?? ''));
    $callOutcome = strtolower(trim((string) ($body['call_outcome'] ?? 'none')));

    if (!in_array($action, ['schedule', 'done', 'cancel'], true)) {
        json_error('অবৈধ কল-ব্যাক অ্যাকশন।', 422);
    }

    $investor = require_investor_crm_access($pdo, $admin, $investorId);

    $pdo->beginTransaction();

    if ($action === 'schedule') {
        if (in_array($investor['status'], ['approved', 'rejected'], true)) {
            $pdo->rollBack();
            json_error('কনফার্মড বা বাতিল হওয়া রেকর্ডে নতুন কল-ব্যাক শিডিউল করা যাবে না। নোট যোগ করতে Notes ব্যবহার করুন।', 409);
        }

        $callbackAt = normalize_callback_datetime((string) ($body['callback_at'] ?? ''));
        if ($callbackAt === null) {
            $pdo->rollBack();
            json_error('সঠিক কল-ব্যাক তারিখ ও সময় দিন।', 422);
        }

        $upd = $pdo->prepare(
            "UPDATE investors
             SET callback_at = :cb_at,
                 callback_status = 'scheduled',
                 last_contacted_at = NOW()
             WHERE id = :id"
        );
        $upd->execute([':cb_at' => $callbackAt, ':id' => $investorId]);

        $autoText = $noteText !== '' ? $noteText : "কল-ব্যাক শিডিউল করা হয়েছে ({$callbackAt})";
        insert_investor_note($pdo, $investorId, $adminId, 'callback', $callOutcome, $autoText, $callbackAt, true);
        write_audit_log($pdo, $adminId, 'crm_schedule_callback', $investorId, [
            'callback_at' => $callbackAt,
        ]);

        $pdo->commit();
        json_response([
            'ok'              => true,
            'callback_at'     => $callbackAt,
            'callback_status' => 'scheduled',
            'message'         => 'কল-ব্যাক সময় সফলভাবে শিডিউল করা হয়েছে।',
        ]);
    }

    // 'done' or 'cancel'
    $nextStatus = $action === 'done' ? 'done' : 'cancelled';
    $upd = $pdo->prepare(
        'UPDATE investors
         SET callback_status = :cb_status,
             last_contacted_at = NOW()
         WHERE id = :id'
    );
    $upd->execute([':cb_status' => $nextStatus, ':id' => $investorId]);

    $defaultText = $nextStatus === 'done'
        ? 'শিডিউল করা কল-ব্যাক সম্পন্ন হয়েছে।'
        : 'শিডিউল করা কল-ব্যাক বাতিল করা হয়েছে।';
    insert_investor_note(
        $pdo,
        $investorId,
        $adminId,
        'callback',
        $callOutcome,
        $noteText !== '' ? $noteText : $defaultText,
        null,
        true
    );
    write_audit_log($pdo, $adminId, "crm_callback_{$nextStatus}", $investorId);

    $pdo->commit();
    json_response([
        'ok'              => true,
        'callback_status' => $nextStatus,
        'message'         => $nextStatus === 'done' ? 'কল-ব্যাক সম্পন্ন হিসেবে চিহ্নিত হয়েছে।' : 'কল-ব্যাক বাতিল করা হয়েছে।',
    ]);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('CRM callback error: ' . $e->getMessage());
    json_error('কল-ব্যাক আপডেট করা যায়নি।', 500);
}

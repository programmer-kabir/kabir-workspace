<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

$pdo = null;

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, true); // Super Admin only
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
    lock_and_sync_slot_state($pdo);

    $invStmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
    $invStmt->execute([':id' => $investorId]);
    $investor = $invStmt->fetch();

    if (!$investor) {
        $pdo->rollBack();
        json_error('ইনভেস্টর বা লিড পাওয়া যায়নি।', 404);
    }

    // Collect stored document paths to unlink only after commit succeeds
    $filesToDelete = [];
    foreach (['nid_front', 'nid_back', 'investor_photo'] as $col) {
        $name = trim((string) ($investor[$col] ?? ''));
        if ($name !== '') {
            $filesToDelete[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . basename($name);
        }
    }
    $sigName = trim((string) ($investor['signature_file'] ?? ''));
    if ($sigName !== '') {
        $filesToDelete[] = SIGNATURES_PATH . DIRECTORY_SEPARATOR . basename($sigName);
    }

    $payStmt = $pdo->prepare('SELECT slip_file FROM payments WHERE investor_id = :id');
    $payStmt->execute([':id' => $investorId]);
    foreach ($payStmt->fetchAll(PDO::FETCH_COLUMN) as $slip) {
        $slipName = trim((string) ($slip ?? ''));
        if ($slipName !== '') {
            $filesToDelete[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . basename($slipName);
        }
    }

    write_audit_log($pdo, $adminId, 'admin_delete_investor', null, [
        'deleted_investor_id' => $investorId,
        'full_name'           => $investor['full_name'],
        'phone'               => $investor['phone'],
        'slot_code'           => $investor['slot_code'],
        'previous_status'     => $investor['status'],
    ]);

    $delNotes = $pdo->prepare('DELETE FROM investor_notes WHERE investor_id = :id');
    $delNotes->execute([':id' => $investorId]);

    $delPayments = $pdo->prepare('DELETE FROM payments WHERE investor_id = :id');
    $delPayments->execute([':id' => $investorId]);

    $delInvestor = $pdo->prepare('DELETE FROM investors WHERE id = :id LIMIT 1');
    $delInvestor->execute([':id' => $investorId]);

    $pdo->commit();

    foreach (array_unique($filesToDelete) as $filePath) {
        if (is_file($filePath)) {
            @unlink($filePath);
        }
    }

    $slotNote = !empty($investor['slot_code']) ? " ({$investor['slot_code']} মুক্ত হয়েছে)" : '';
    json_response([
        'ok'      => true,
        'message' => "{$investor['full_name']}-এর রেকর্ড সম্পূর্ণভাবে মুছে ফেলা হয়েছে{$slotNote}।",
    ]);
} catch (Throwable $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Admin delete_investor error: ' . $e->getMessage());
    json_error('রেকর্ডটি মুছে ফেলা যায়নি।', 500);
}

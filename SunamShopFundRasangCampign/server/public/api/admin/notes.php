<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

send_cors_headers();

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, false);
    $adminId = (int) $admin['id'];
    $method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

    if ($method === 'GET') {
        $investorId = (int) ($_GET['investor_id'] ?? 0);
        $investor = require_investor_crm_access($pdo, $admin, $investorId);

        $stmt = $pdo->prepare(
            'SELECT n.id, n.investor_id, n.admin_id, n.note_type, n.call_outcome,
                    n.note_text, n.callback_at, n.created_at,
                    a.name AS admin_name, a.designation AS admin_designation, a.role AS admin_role
             FROM investor_notes n
             LEFT JOIN admins a ON a.id = n.admin_id
             WHERE n.investor_id = :id
             ORDER BY n.id DESC
             LIMIT 100'
        );
        $stmt->execute([':id' => $investorId]);
        $notes = $stmt->fetchAll();

        json_response([
            'ok'       => true,
            'investor' => [
                'id'                => (int) $investor['id'],
                'full_name'         => (string) $investor['full_name'],
                'phone'             => (string) $investor['phone'],
                'status'            => (string) $investor['status'],
                'source'            => (string) $investor['source'],
                'callback_at'       => $investor['callback_at'],
                'callback_status'   => (string) ($investor['callback_status'] ?? 'none'),
                'last_contacted_at' => $investor['last_contacted_at'],
                'notes_count'       => (int) ($investor['notes_count'] ?? 0),
                'lead_note'         => $investor['lead_note'],
            ],
            'notes'    => $notes,
        ]);
    }

    if ($method === 'POST') {
        verify_csrf_token();

        $raw = file_get_contents('php://input');
        $body = json_decode($raw ?: '', true);
        if (!is_array($body)) {
            $body = $_POST;
        }

        $investorId = (int) ($body['investor_id'] ?? 0);
        $investor = require_investor_crm_access($pdo, $admin, $investorId);

        $noteType = strtolower(trim((string) ($body['note_type'] ?? 'call')));
        $callOutcome = strtolower(trim((string) ($body['call_outcome'] ?? 'none')));
        $noteText = trim((string) ($body['note_text'] ?? ''));
        $rawCallbackAt = trim((string) ($body['callback_at'] ?? ''));

        if ($noteText === '' || mb_strlen($noteText) > 2000) {
            json_error('অনুগ্রহ করে ২ থেকে ২০০০ অক্ষরের মধ্যে নোট লিখুন।', 422);
        }

        $callbackAt = null;
        if ($rawCallbackAt !== '') {
            $callbackAt = normalize_callback_datetime($rawCallbackAt);
            if ($callbackAt === null) {
                json_error('কল-ব্যাক তারিখ ও সময় সঠিক ফরম্যাটে দিন।', 422);
            }
            if ($noteType === 'note') {
                $noteType = 'callback';
            }
        }

        $pdo->beginTransaction();

        $noteId = insert_investor_note(
            $pdo,
            $investorId,
            $adminId,
            $noteType,
            $callOutcome,
            $noteText,
            $callbackAt,
            true
        );

        if ($callbackAt !== null) {
            $cbUpd = $pdo->prepare(
                "UPDATE investors
                 SET callback_at = :cb_at,
                     callback_status = 'scheduled'
                 WHERE id = :id"
            );
            $cbUpd->execute([
                ':cb_at' => $callbackAt,
                ':id'    => $investorId,
            ]);
        }

        write_audit_log($pdo, $adminId, 'crm_add_note', $investorId, [
            'note_id'      => $noteId,
            'note_type'    => $noteType,
            'call_outcome' => $callOutcome,
            'callback_at'  => $callbackAt,
        ]);

        $pdo->commit();

        json_response([
            'ok'          => true,
            'note_id'     => $noteId,
            'callback_at' => $callbackAt,
            'message'     => $callbackAt !== null
                ? 'নোট ও পরবর্তী কল-ব্যাক সময় সংরক্ষণ করা হয়েছে।'
                : 'ইনভেস্টর নোট সংরক্ষণ করা হয়েছে।',
        ], 201);
    }

    json_error('Method not allowed.', 405);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('CRM notes error: ' . $e->getMessage());
    json_error('নোট সংরক্ষণ বা লোড করতে সমস্যা হয়েছে।', 500);
}

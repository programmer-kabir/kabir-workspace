<?php

declare(strict_types=1);

$user = AuthMiddleware::requireAuth('admin');
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo = Database::connection();
$adminId = (int) $user['id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($user, ['investor.view', 'investor.manage']);
    $investorId = (int) ($_GET['investor_id'] ?? 0);
    if ($investorId <= 0) {
        Response::error('Invalid investor ID.', 422);
    }

    $invStmt = $pdo->prepare('SELECT id, full_name, phone, status, callback_at, callback_status, notes_count, lead_note FROM investors WHERE id = :id LIMIT 1');
    $invStmt->execute([':id' => $investorId]);
    $investor = $invStmt->fetch();
    if (!$investor) {
        Response::error('ইনভেস্টর বা লিড পাওয়া যায়নি।', 404);
    }

    $stmt = $pdo->prepare(
        "SELECT n.id, n.investor_id, n.admin_id, n.note_type, n.call_outcome,
                n.note_text, n.callback_at, n.created_at,
                TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))) AS admin_name
         FROM investor_notes n
         LEFT JOIN users u ON u.id = n.admin_id
         WHERE n.investor_id = :id
         ORDER BY n.id DESC
         LIMIT 100"
    );
    $stmt->execute([':id' => $investorId]);

    Response::json([
        'investor' => $investor,
        'notes'    => $stmt->fetchAll(),
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($user, 'investor.manage');
    $body = Response::requestJson();
    $action = strtolower(trim((string) ($body['action'] ?? 'add')));
    $investorId = (int) ($body['investor_id'] ?? 0);

    if ($investorId <= 0) {
        Response::error('Invalid investor ID.', 422);
    }

    if ($action === 'mark_callback_done') {
        $pdo->prepare("UPDATE investors SET callback_status = 'done' WHERE id = :id")
            ->execute([':id' => $investorId]);
        Response::json(['message' => 'কল-ব্যাক সম্পন্ন হিসেবে চিহ্নিত হয়েছে।']);
    }

    $noteType = strtolower(trim((string) ($body['note_type'] ?? 'call')));
    $callOutcome = strtolower(trim((string) ($body['call_outcome'] ?? 'none')));
    $noteText = trim((string) ($body['note_text'] ?? ''));
    $rawCallbackAt = trim((string) ($body['callback_at'] ?? ''));

    if ($noteText === '' || mb_strlen($noteText) > 2000) {
        Response::error('অনুগ্রহ করে ২ থেকে ২০০০ অক্ষরের মধ্যে নোট লিখুন।', 422);
    }

    $callbackAt = null;
    if ($rawCallbackAt !== '') {
        $callbackAt = InvestorService::normalizeCallbackDatetime($rawCallbackAt);
        if ($callbackAt === null) {
            Response::error('কল-ব্যাক তারিখ ও সময় সঠিক ফরম্যাটে দিন।', 422);
        }
        if ($noteType === 'note') {
            $noteType = 'callback';
        }
    }

    $pdo->beginTransaction();
    $noteId = InvestorService::insertInvestorNote(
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
        $pdo->prepare("UPDATE investors SET callback_at = :cb_at, callback_status = 'scheduled' WHERE id = :id")
            ->execute([':cb_at' => $callbackAt, ':id' => $investorId]);
    }

    InvestorService::writeAuditLog($pdo, $adminId, 'crm_add_note', $investorId, [
        'note_id'      => $noteId,
        'note_type'    => $noteType,
        'call_outcome' => $callOutcome,
        'callback_at'  => $callbackAt,
    ]);
    $pdo->commit();

    Response::json([
        'note_id'     => $noteId,
        'callback_at' => $callbackAt,
        'message'     => 'ইনভেস্টর নোট সফলভাবে সংরক্ষণ করা হয়েছে।',
    ], 201);
}

Response::error('Method not allowed.', 405);

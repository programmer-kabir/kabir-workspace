<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$actorId    = (int) $authUser['id'];

if (!CashLedgerService::tablesReady($pdo)) {
    Response::error('Master Cashbook tables not migrated yet.', 503);
}

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage', 'account.approve']);
    if (strtolower(trim((string) ($_GET['view'] ?? ''))) === 'locks') {
        $settings = CashLedgerService::getApprovalSettings($pdo, $businessId);
        Response::json([
            'locks'             => CashLedgerService::getAllLockedDates($pdo, $businessId),
            'lock_closed_dates' => !empty($settings['lock_closed_dates']),
        ]);
    }
    $stmt = $pdo->prepare(
        "SELECT cc.*, pa.name AS account_name,
                us.first_name AS submitted_by_name,
                ua.first_name AS approved_by_name
         FROM cash_closings cc
         INNER JOIN payment_accounts pa ON pa.id = cc.account_id AND pa.business_id = cc.business_id
         LEFT JOIN users us ON us.id = cc.submitted_by
         LEFT JOIN users ua ON ua.id = cc.approved_by
         WHERE cc.business_id = :biz
         ORDER BY cc.closing_date DESC, cc.id DESC
         LIMIT 90"
    );
    $stmt->execute([':biz' => $businessId]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    $hasOpsCols = CashLedgerService::opsColumnsReady($pdo);
    foreach ($rows as &$r) {
        $r['id'] = (int) $r['id'];
        $r['account_id'] = (int) $r['account_id'];
        $r['system_balance'] = round((float) $r['system_balance'], 2);
        $r['physical_balance'] = round((float) $r['physical_balance'], 2);
        $r['variance'] = round((float) $r['variance'], 2);
        if ($hasOpsCols && !empty($r['denominations_json']) && is_string($r['denominations_json'])) {
            $decoded = json_decode($r['denominations_json'], true);
            $r['denominations'] = is_array($decoded) ? $decoded : null;
        } else {
            $r['denominations'] = null;
        }
        unset($r['denominations_json']);
    }
    unset($r);
    Response::json(['rows' => $rows]);
}

if ($method === 'POST') {
    $input  = Response::requestJson();
    $action = strtolower(trim((string) ($input['action'] ?? 'submit')));

    if ($action === 'approve' || $action === 'reject') {
        PermissionMiddleware::requirePermission($authUser, 'account.approve');
        $cid = (int) ($input['id'] ?? 0);
        if ($cid <= 0) {
            Response::error('Valid closing id is required.', 422);
        }
        $next = $action === 'approve' ? 'approved' : 'rejected';
        $upd = $pdo->prepare(
            "UPDATE cash_closings
             SET status = :st, approved_by = :aby, approved_at = NOW()
             WHERE id = :id AND business_id = :biz AND status = 'pending'"
        );
        $upd->execute([':st' => $next, ':aby' => $actorId, ':id' => $cid, ':biz' => $businessId]);
        if ($upd->rowCount() === 0) {
            Response::error('Closing record not found or already processed.', 409);
        }
        Response::json(['message' => $next === 'approved' ? 'Daily cash closing approved.' : 'Daily cash closing rejected.']);
    }

    if ($action === 'reopen') {
        PermissionMiddleware::requirePermission($authUser, 'account.approve');
        $cid    = (int) ($input['id'] ?? 0);
        $reason = mb_substr(trim((string) ($input['reason'] ?? '')), 0, 180);
        if ($cid <= 0) {
            Response::error('Valid closing id is required.', 422);
        }
        if (mb_strlen($reason) < 5) {
            Response::error('Reopen reason (min 5 characters) is required.', 422);
        }
        $actorName = trim((string) ($authUser['first_name'] ?? 'Admin'));
        $auditTag  = ' [Reopened by ' . $actorName . ' @ ' . date('Y-m-d H:i') . ' — ' . $reason . ']';
        $upd = $pdo->prepare(
            "UPDATE cash_closings
             SET status = 'rejected',
                 note = LEFT(CONCAT(COALESCE(note, ''), :tag), 255),
                 approved_by = :aby,
                 approved_at = NOW()
             WHERE id = :id AND business_id = :biz AND status = 'approved'"
        );
        $upd->execute([':tag' => $auditTag, ':aby' => $actorId, ':id' => $cid, ':biz' => $businessId]);
        if ($upd->rowCount() === 0) {
            Response::error('Approved closing record not found.', 409);
        }
        Response::json(['message' => 'Daily cash closing reopened. You may now post adjustments and close again.']);
    }

    PermissionMiddleware::requireAnyPermission($authUser, ['account.manage', 'account.approve']);
    $accountId   = (int) ($input['account_id'] ?? 0);
    $closingDate = trim((string) ($input['closing_date'] ?? date('Y-m-d')));
    $physical    = round((float) ($input['physical_balance'] ?? 0), 2);
    $note        = mb_substr(trim((string) ($input['note'] ?? '')), 0, 255);

    // Optional BDT Denomination Counter (server-side recomputation & parity check)
    $allowedDenoms = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1];
    $cleanDenoms = [];
    $denomTotal = 0.0;
    if (isset($input['denominations']) && is_array($input['denominations'])) {
        foreach ($allowedDenoms as $d) {
            $raw = $input['denominations'][(string) $d] ?? $input['denominations'][$d] ?? 0;
            $cnt = max(0, min(100000, (int) $raw));
            if ($cnt > 0) {
                $cleanDenoms[(string) $d] = $cnt;
                $denomTotal += $d * $cnt;
            }
        }
    }
    $denomJson = null;
    if (!empty($cleanDenoms)) {
        $denomTotal = round($denomTotal, 2);
        if (abs($denomTotal - $physical) > 0.009) {
            Response::error("Note counter total (৳" . number_format($denomTotal, 2) . ") does not match physical cash count (৳" . number_format($physical, 2) . ").", 422);
        }
        $physical = $denomTotal;
        $denomJson = json_encode($cleanDenoms, JSON_UNESCAPED_UNICODE);
    }
    $hasOpsCols = CashLedgerService::opsColumnsReady($pdo);

    if ($accountId <= 0 || preg_match('/^\d{4}-\d{2}-\d{2}$/', $closingDate) !== 1) {
        Response::error('Valid account and closing date (YYYY-MM-DD) are required.', 422);
    }
    AccountService::validateAccountId($pdo, $businessId, $accountId, false);

    $balStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END), 0)
         FROM account_transactions
         WHERE business_id = :biz AND account_id = :aid AND operation_date <= :ed"
    );
    $balStmt->execute([':biz' => $businessId, ':aid' => $accountId, ':ed' => $closingDate . ' 23:59:59']);
    $sysBal   = round((float) $balStmt->fetchColumn(), 2);
    $variance = round($physical - $sysBal, 2);

    $chk = $pdo->prepare(
        'SELECT id, status FROM cash_closings WHERE business_id = :biz AND account_id = :aid AND closing_date = :d LIMIT 1'
    );
    $chk->execute([':biz' => $businessId, ':aid' => $accountId, ':d' => $closingDate]);
    $ex = $chk->fetch(PDO::FETCH_ASSOC);
    if ($ex && (string) $ex['status'] === 'approved') {
        Response::error('This date is already closed and approved for the selected account.', 409);
    }
    if ($ex) {
        if ($hasOpsCols) {
            $pdo->prepare(
                "UPDATE cash_closings
                 SET system_balance = :sb, physical_balance = :pb, variance = :v, denominations_json = :dj, status = 'pending', note = :n, submitted_by = :uid, approved_by = NULL, approved_at = NULL
                 WHERE id = :id"
            )->execute([':sb' => $sysBal, ':pb' => $physical, ':v' => $variance, ':dj' => $denomJson, ':n' => $note !== '' ? $note : null, ':uid' => $actorId, ':id' => (int) $ex['id']]);
        } else {
            $pdo->prepare(
                "UPDATE cash_closings
                 SET system_balance = :sb, physical_balance = :pb, variance = :v, status = 'pending', note = :n, submitted_by = :uid, approved_by = NULL, approved_at = NULL
                 WHERE id = :id"
            )->execute([':sb' => $sysBal, ':pb' => $physical, ':v' => $variance, ':n' => $note !== '' ? $note : null, ':uid' => $actorId, ':id' => (int) $ex['id']]);
        }
        Response::json(['message' => 'Daily cash closing updated and sent for approval.', 'variance' => $variance]);
    }

    if ($hasOpsCols) {
        $pdo->prepare(
            "INSERT INTO cash_closings (business_id, account_id, closing_date, system_balance, physical_balance, variance, denominations_json, status, note, submitted_by)
             VALUES (:biz, :aid, :d, :sb, :pb, :v, :dj, 'pending', :n, :uid)"
        )->execute([
            ':biz' => $businessId, ':aid' => $accountId, ':d' => $closingDate,
            ':sb' => $sysBal, ':pb' => $physical, ':v' => $variance, ':dj' => $denomJson,
            ':n' => $note !== '' ? $note : null, ':uid' => $actorId,
        ]);
    } else {
        $pdo->prepare(
            "INSERT INTO cash_closings (business_id, account_id, closing_date, system_balance, physical_balance, variance, status, note, submitted_by)
             VALUES (:biz, :aid, :d, :sb, :pb, :v, 'pending', :n, :uid)"
        )->execute([
            ':biz' => $businessId, ':aid' => $accountId, ':d' => $closingDate,
            ':sb' => $sysBal, ':pb' => $physical, ':v' => $variance,
            ':n' => $note !== '' ? $note : null, ':uid' => $actorId,
        ]);
    }
    Response::json(['message' => 'Daily cash closing submitted for approval.', 'variance' => $variance], 201);
}

Response::error('Method not allowed.', 405);

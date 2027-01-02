<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$actorId    = (int) $authUser['id'];

if (!CashLedgerService::tablesReady($pdo)) {
    Response::error('Master Cashbook tables not migrated yet. Please run phase9_cash_ledger.sql.', 503);
}

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage', 'account.approve']);

    $status = strtolower(trim((string) ($_GET['status'] ?? 'pending')));
    if (!in_array($status, ['pending', 'approved', 'rejected', 'cancelled', 'all'], true)) {
        $status = 'pending';
    }
    $where  = 'cl.business_id = :biz';
    $params = [':biz' => $businessId];
    if ($status === 'all') {
        $where .= " AND cl.category IN ('hawlat_in','hawlat_repay','owner_in','owner_out','security_deposit','deposit','withdrawal','transfer_in','transfer_out','adjustment','other_in','other_out','expense')";
    } else {
        $where .= ' AND cl.approval_status = :st';
        $params[':st'] = $status;
    }

    $stmt = $pdo->prepare(
        "SELECT cl.*, pa.name AS account_name,
                (cl.receipt_file IS NOT NULL AND cl.receipt_file <> '') AS has_receipt,
                uc.first_name AS created_by_name,
                ua.first_name AS approved_by_name
         FROM cash_ledger cl
         INNER JOIN payment_accounts pa ON pa.id = cl.account_id AND pa.business_id = cl.business_id
         LEFT JOIN users uc ON uc.id = cl.created_by
         LEFT JOIN users ua ON ua.id = cl.approved_by
         WHERE {$where}
         ORDER BY CASE WHEN cl.approval_status = 'pending' THEN 0 ELSE 1 END ASC, cl.id DESC
         LIMIT 250"
    );
    $stmt->execute($params);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    foreach ($rows as &$r) {
        $r['id'] = (int) $r['id'];
        $r['amount'] = round((float) $r['amount'], 2);
        $r['fee_amount'] = round((float) ($r['fee_amount'] ?? 0), 2);
        $r['fee_mode'] = !empty($r['fee_mode']) ? (string) $r['fee_mode'] : null;
        $r['has_receipt'] = (bool) $r['has_receipt'];
        unset($r['receipt_file']);
    }
    unset($r);

    Response::json([
        'rows'             => $rows,
        'snapshot'         => CashLedgerService::getFundSnapshot($pdo, $businessId),
        'settings'         => CashLedgerService::getApprovalSettings($pdo, $businessId),
        'active_approvers' => CashLedgerService::countActiveApprovers($pdo, $businessId),
    ]);
}

if ($method === 'POST') {
    $input    = Response::requestJson();
    $action   = strtolower(trim((string) ($input['action'] ?? '')));
    $ledgerId = (int) ($input['ledger_id'] ?? $input['id'] ?? 0);

    if ($ledgerId <= 0) {
        Response::error('Valid ledger_id is required.', 422);
    }

    if ($action === 'approve') {
        PermissionMiddleware::requirePermission($authUser, 'account.approve');
        try {
            $res = Database::transaction(function (PDO $db) use ($businessId, $ledgerId, $actorId): array {
                return CashLedgerService::approveEntry($db, $businessId, $ledgerId, $actorId);
            });
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            if ($msg === 'NOT_FOUND') Response::error('Cash ledger entry not found.', 404);
            if ($msg === 'ALREADY_PROCESSED') Response::error('This entry has already been processed.', 409);
            if ($msg === 'SELF_APPROVAL_BLOCKED') Response::error('Maker–Checker is enabled: another approver must approve your request.', 403);
            if (str_starts_with($msg, 'INSUFFICIENT_BALANCE:')) {
                $bal = substr($msg, strlen('INSUFFICIENT_BALANCE:'));
                Response::error("Insufficient account balance (Available: ৳{$bal}).", 422);
            }
            if (str_starts_with($msg, 'DATE_LOCKED:')) {
                $lockedDate = substr($msg, strlen('DATE_LOCKED:'));
                Response::error("This account is closed & locked through {$lockedDate}. Reopen the daily close first.", 409);
            }
            throw $e;
        }
        Response::json([
            'message' => 'Entry approved and account balance updated.',
            'data'    => $res,
        ]);
    }

    if ($action === 'reject') {
        PermissionMiddleware::requirePermission($authUser, 'account.approve');
        $reason = trim((string) ($input['reason'] ?? ''));
        try {
            $res = Database::transaction(function (PDO $db) use ($businessId, $ledgerId, $actorId, $reason): array {
                return CashLedgerService::rejectEntry($db, $businessId, $ledgerId, $actorId, $reason);
            });
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            if ($msg === 'REASON_REQUIRED') Response::error('Rejection reason (min 3 characters) is required.', 422);
            if ($msg === 'NOT_FOUND') Response::error('Cash ledger entry not found.', 404);
            if ($msg === 'ALREADY_PROCESSED') Response::error('This entry has already been processed.', 409);
            throw $e;
        }
        Response::json([
            'message' => 'Entry rejected. Account balance was not changed.',
            'data'    => $res,
        ]);
    }

    if ($action === 'cancel') {
        PermissionMiddleware::requireAnyPermission($authUser, ['account.manage', 'account.approve']);
        $canApprove = PermissionMiddleware::hasPermission($authUser, 'account.approve');
        try {
            $res = Database::transaction(function (PDO $db) use ($businessId, $ledgerId, $actorId, $canApprove): array {
                return CashLedgerService::cancelEntry($db, $businessId, $ledgerId, $actorId, $canApprove);
            });
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            if ($msg === 'NOT_FOUND') Response::error('Cash ledger entry not found.', 404);
            if ($msg === 'ALREADY_PROCESSED') Response::error('Only pending entries can be cancelled.', 409);
            if ($msg === 'FORBIDDEN') Response::error('You can only cancel your own pending request.', 403);
            throw $e;
        }
        Response::json([
            'message' => 'Pending entry cancelled.',
            'data'    => $res,
        ]);
    }

    if ($action === 'reverse') {
        PermissionMiddleware::requirePermission($authUser, 'account.approve');
        $reason = trim((string) ($input['reason'] ?? ''));
        try {
            $res = Database::transaction(function (PDO $db) use ($businessId, $ledgerId, $actorId, $reason): array {
                return CashLedgerService::reverseEntry($db, $businessId, $ledgerId, $actorId, $reason);
            });
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            if ($msg === 'MIGRATION_MISSING') Response::error('Please run phase10_cash_safety.sql migration first.', 503);
            if ($msg === 'REASON_REQUIRED') Response::error('Reversal reason (min 5 characters) is required.', 422);
            if ($msg === 'NOT_FOUND') Response::error('Cash ledger entry not found.', 404);
            if ($msg === 'NOT_APPROVED') Response::error('Only approved entries can be reversed.', 422);
            if ($msg === 'MODULE_LINKED_ENTRY') Response::error('Linked Sale/Purchase/Expense/Return entries must be corrected in their own module.', 422);
            if ($msg === 'CATEGORY_LOCKED') Response::error('This category cannot be manually reversed (use Investors / Opening Balance module).', 422);
            if ($msg === 'CANNOT_REVERSE_REVERSAL') Response::error('A reversal entry cannot be reversed again.', 422);
            if ($msg === 'ALREADY_REVERSED') Response::error('This entry has already been reversed.', 409);
            if (str_starts_with($msg, 'INSUFFICIENT_BALANCE:')) {
                $bal = substr($msg, strlen('INSUFFICIENT_BALANCE:'));
                Response::error("Insufficient account balance to reverse (Available: ৳{$bal}).", 422);
            }
            throw $e;
        }
        Response::json([
            'message' => $res['reversed_count'] === 2
                ? 'Fund transfer reversed atomically on today\'s date.'
                : 'Entry reversed safely on today\'s date.',
            'data'    => $res,
        ]);
    }

    Response::error('Invalid action. Use approve, reject, cancel, or reverse.', 422);
}

Response::error('Method not allowed.', 405);

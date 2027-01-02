<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$actorId    = (int) $authUser['id'];

if (!CashLedgerService::tablesReady($pdo) || !CashLedgerService::recurringTableReady($pdo)) {
    Response::error('Recurring bills table not migrated yet. Please run phase12_cash_recurring.sql.', 503);
}

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage', 'account.approve', 'expense.manage']);

    $currentMonth = date('Y-m');
    $todayDay     = (int) date('j');

    $stmt = $pdo->prepare(
        "SELECT rb.*,
                pa.name AS account_name,
                bl.name AS location_name,
                ec.name AS category_name
         FROM cash_recurring_bills rb
         INNER JOIN payment_accounts pa ON pa.id = rb.account_id AND pa.business_id = rb.business_id
         LEFT JOIN business_locations bl ON bl.id = rb.location_id AND bl.business_id = rb.business_id
         LEFT JOIN expense_categories ec ON ec.id = rb.expense_category_id AND ec.business_id = rb.business_id
         WHERE rb.business_id = :biz
         ORDER BY rb.is_active DESC, rb.due_day ASC, rb.id ASC"
    );
    $stmt->execute([':biz' => $businessId]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $dueCount = 0;
    $paidCount = 0;
    $monthlyTotal = 0.0;
    $pendingTotal = 0.0;

    foreach ($rows as &$r) {
        $r['id'] = (int) $r['id'];
        $r['location_id'] = (int) $r['location_id'];
        $r['account_id'] = (int) $r['account_id'];
        $r['expense_category_id'] = !empty($r['expense_category_id']) ? (int) $r['expense_category_id'] : null;
        $r['default_amount'] = round((float) $r['default_amount'], 2);
        $r['due_day'] = (int) $r['due_day'];
        $r['is_active'] = (bool) $r['is_active'];
        $r['last_tx_id'] = !empty($r['last_tx_id']) ? (int) $r['last_tx_id'] : null;

        $isPaid = ($r['last_paid_month'] ?? '') === $currentMonth;
        if (!$r['is_active']) {
            $status = 'paused';
        } elseif ($isPaid) {
            $status = 'paid';
            $paidCount++;
            $monthlyTotal += $r['default_amount'];
        } else {
            $monthlyTotal += $r['default_amount'];
            $pendingTotal += $r['default_amount'];
            $diffDays = $r['due_day'] - $todayDay;
            if ($diffDays < 0) {
                $status = 'overdue';
                $dueCount++;
            } elseif ($diffDays <= 3) {
                $status = 'due_soon';
                $dueCount++;
            } else {
                $status = 'upcoming';
            }
        }
        $r['status_this_month'] = $status;
    }
    unset($r);

    Response::json([
        'rows'          => $rows,
        'current_month' => $currentMonth,
        'due_count'     => $dueCount,
        'paid_count'    => $paidCount,
        'monthly_total' => round($monthlyTotal, 2),
        'pending_total' => round($pendingTotal, 2),
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.manage', 'account.approve', 'expense.manage']);
    $input  = Response::requestJson();
    $action = strtolower(trim((string) ($input['action'] ?? 'create')));

    if ($action === 'toggle') {
        $id = (int) ($input['id'] ?? 0);
        if ($id <= 0) Response::error('Valid bill id is required.', 422);
        $upd = $pdo->prepare(
            'UPDATE cash_recurring_bills SET is_active = IF(is_active = 1, 0, 1) WHERE id = :id AND business_id = :biz'
        );
        $upd->execute([':id' => $id, ':biz' => $businessId]);
        if ($upd->rowCount() === 0) Response::error('Bill not found.', 404);
        Response::json(['message' => 'Bill status updated.']);
    }

    if ($action === 'delete') {
        $id = (int) ($input['id'] ?? 0);
        if ($id <= 0) Response::error('Valid bill id is required.', 422);
        $del = $pdo->prepare('DELETE FROM cash_recurring_bills WHERE id = :id AND business_id = :biz');
        $del->execute([':id' => $id, ':biz' => $businessId]);
        if ($del->rowCount() === 0) Response::error('Bill not found.', 404);
        Response::json(['message' => 'Recurring bill deleted. Past paid expenses remain intact.']);
    }

    if ($action === 'pay') {
        $id       = (int) ($input['id'] ?? 0);
        $payMonth = trim((string) ($input['pay_month'] ?? date('Y-m')));
        $payDate  = trim((string) ($input['pay_date'] ?? date('Y-m-d')));
        $note     = mb_substr(trim((string) ($input['note'] ?? '')), 0, 220);

        if ($id <= 0 || preg_match('/^\d{4}-\d{2}$/', $payMonth) !== 1 || preg_match('/^\d{4}-\d{2}-\d{2}$/', $payDate) !== 1) {
            Response::error('Valid bill id, pay month (YYYY-MM), and pay date (YYYY-MM-DD) are required.', 422);
        }

        try {
            $res = Database::transaction(function (PDO $db) use ($businessId, $actorId, $id, $payMonth, $payDate, $note, $input): array {
                $stmt = $db->prepare('SELECT * FROM cash_recurring_bills WHERE id = :id AND business_id = :biz LIMIT 1 FOR UPDATE');
                $stmt->execute([':id' => $id, ':biz' => $businessId]);
                $bill = $stmt->fetch(PDO::FETCH_ASSOC);
                if (!$bill) {
                    throw new RuntimeException('NOT_FOUND');
                }

                $sourceKey = "recbill:{$id}:{$payMonth}";
                $dupStmt = $db->prepare("SELECT id FROM cash_ledger WHERE business_id = :biz AND source_key = :sk AND approval_status IN ('pending','approved') LIMIT 1");
                $dupStmt->execute([':biz' => $businessId, ':sk' => $sourceKey]);
                if ($dupStmt->fetchColumn() || (($bill['last_paid_month'] ?? '') === $payMonth)) {
                    throw new RuntimeException('ALREADY_PAID_THIS_MONTH');
                }

                $amount    = isset($input['amount']) && (float) $input['amount'] > 0
                    ? round((float) $input['amount'], 2)
                    : round((float) $bill['default_amount'], 2);
                $accountId = !empty($input['account_id']) ? (int) $input['account_id'] : (int) $bill['account_id'];
                if ($amount <= 0 || $accountId <= 0) {
                    throw new RuntimeException('Valid amount and payment account are required.');
                }
                AccountService::validateAccountId($db, $businessId, $accountId, false);

                $entryDate = $payDate . ' ' . date('H:i:s');
                CashLedgerService::assertDateUnlocked($db, $businessId, $accountId, $entryDate);

                $needsApproval = CashLedgerService::requiresApproval($db, $businessId, 'expense', $amount);
                $refNo = StockService::nextReference($db, $businessId, 'expenses', 'EP');
                $title = (string) $bill['title'];
                $fullNote = trim("{$title} ({$payMonth})" . ($note !== '' ? " — {$note}" : (!empty($bill['note']) ? " — {$bill['note']}" : '')));
                $expCatId = !empty($bill['expense_category_id']) ? (int) $bill['expense_category_id'] : null;
                $locId    = (int) $bill['location_id'];

                // Verify location exists for business
                $lChk = $db->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
                $lChk->execute([':id' => $locId, ':biz' => $businessId]);
                if (!$lChk->fetchColumn()) {
                    $fallbackLoc = $db->prepare('SELECT id FROM business_locations WHERE business_id = :biz ORDER BY id ASC LIMIT 1');
                    $fallbackLoc->execute([':biz' => $businessId]);
                    $locId = (int) ($fallbackLoc->fetchColumn() ?: 0);
                }
                if ($locId <= 0) {
                    throw new RuntimeException('No active business location found.');
                }

                $db->prepare(
                    "INSERT INTO transactions (
                        business_id, location_id, type, status, payment_status,
                        ref_no, transaction_date, total_before_tax, tax_amount, final_total,
                        expense_category_id, is_recurring, additional_notes, created_by
                     ) VALUES (
                        :biz, :lid, 'expense', 'final', :pstatus,
                        :ref, :tdate, :tbt, 0.00, :ft,
                        :ecid, 1, :note, :uid
                     )"
                )->execute([
                    ':biz'     => $businessId,
                    ':lid'     => $locId,
                    ':pstatus' => $needsApproval ? 'due' : 'paid',
                    ':ref'     => $refNo,
                    ':tdate'   => $entryDate,
                    ':tbt'     => $amount,
                    ':ft'      => $amount,
                    ':ecid'    => $expCatId,
                    ':note'    => mb_substr($fullNote, 0, 255),
                    ':uid'     => $actorId,
                ]);
                $txId = (int) $db->lastInsertId();

                $db->prepare(
                    'INSERT INTO expense_lines (transaction_id, expense_category_id, sub_category_id, note, amount)
                     VALUES (:tx, :ecid, NULL, :note, :amt)'
                )->execute([
                    ':tx'   => $txId,
                    ':ecid' => $expCatId,
                    ':note' => mb_substr($fullNote, 0, 255),
                    ':amt'  => $amount,
                ]);

                $methodName = 'cash';
                $anStmt = $db->prepare('SELECT name FROM payment_accounts WHERE id = :id AND business_id = :biz LIMIT 1');
                $anStmt->execute([':id' => $accountId, ':biz' => $businessId]);
                $anLower = mb_strtolower((string) ($anStmt->fetchColumn() ?: ''), 'UTF-8');
                if (str_contains($anLower, 'bkash') || str_contains($anLower, 'বিকাশ')) $methodName = 'bkash';
                elseif (str_contains($anLower, 'nagad') || str_contains($anLower, 'নগদ')) $methodName = 'nagad';
                elseif (str_contains($anLower, 'rocket') || str_contains($anLower, 'রকেট')) $methodName = 'rocket';
                elseif (str_contains($anLower, 'bank') || str_contains($anLower, 'ব্যাংক')) $methodName = 'bank_transfer';

                $tpId = null;
                if (!$needsApproval) {
                    $db->prepare(
                        'INSERT INTO transaction_payments (business_id, transaction_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
                         VALUES (:biz, :tx, :amt, :method, :aid, :ref, :pon, :note, :uid)'
                    )->execute([
                        ':biz'    => $businessId,
                        ':tx'     => $txId,
                        ':amt'    => $amount,
                        ':method' => $methodName,
                        ':aid'    => $accountId,
                        ':ref'    => $refNo,
                        ':pon'    => $entryDate,
                        ':note'   => mb_substr($fullNote, 0, 255),
                        ':uid'    => $actorId,
                    ]);
                    $tpId = (int) $db->lastInsertId();
                }

                // Append a unique retry suffix only if an earlier attempt was rejected/cancelled
                $clKey = $sourceKey;
                $oldKey = $db->prepare("SELECT id FROM cash_ledger WHERE business_id = :biz AND source_key = :sk LIMIT 1");
                $oldKey->execute([':biz' => $businessId, ':sk' => $clKey]);
                if ($oldKey->fetchColumn()) {
                    $clKey = $sourceKey . ':' . bin2hex(random_bytes(3));
                }

                $clRes = CashLedgerService::recordEntry($db, $businessId, [
                    'direction'              => 'out',
                    'category'               => 'expense',
                    'account_id'             => $accountId,
                    'transaction_id'         => $txId,
                    'transaction_payment_id' => $tpId,
                    'source_key'             => $clKey,
                    'source_ref'             => $refNo,
                    'party_type'             => 'other',
                    'party_name'             => !empty($bill['party_name']) ? (string) $bill['party_name'] : $title,
                    'amount'                 => $amount,
                    'entry_date'             => $entryDate,
                    'payment_method'         => $methodName,
                    'note'                   => $fullNote,
                    'created_by'             => $actorId,
                    'force_status'           => $needsApproval ? 'pending' : 'approved',
                ]);

                $nextMonth = $bill['last_paid_month'];
                if ($nextMonth === null || $nextMonth === '' || $payMonth >= (string) $nextMonth) {
                    $nextMonth = $payMonth;
                }
                $db->prepare('UPDATE cash_recurring_bills SET last_paid_month = :lm, last_tx_id = :tx WHERE id = :id AND business_id = :biz')
                   ->execute([':lm' => $nextMonth, ':tx' => $txId, ':id' => $id, ':biz' => $businessId]);

                return [
                    'tx_id'           => $txId,
                    'ref_no'          => $refNo,
                    'approval_status' => $clRes['approval_status'],
                    'amount'          => $amount,
                    'pay_month'       => $payMonth,
                ];
            });
        } catch (RuntimeException $e) {
            $msg = $e->getMessage();
            if ($msg === 'NOT_FOUND') Response::error('Recurring bill not found.', 404);
            if ($msg === 'ALREADY_PAID_THIS_MONTH') Response::error("This bill is already paid or pending for {$payMonth}.", 409);
            if (str_starts_with($msg, 'DATE_LOCKED:')) {
                $ld = substr($msg, strlen('DATE_LOCKED:'));
                Response::error("This account is closed & locked through {$ld}. Reopen the closing or use a later date.", 409);
            }
            if (str_starts_with($msg, 'INSUFFICIENT_BALANCE:')) {
                $bal = substr($msg, strlen('INSUFFICIENT_BALANCE:'));
                Response::error("Insufficient account balance (Available: ৳{$bal}).", 422);
            }
            Response::error($msg, 422);
        }

        Response::json([
            'message' => $res['approval_status'] === 'pending'
                ? "Bill expense {$res['ref_no']} created and sent to Approval Queue."
                : "Bill paid ({$res['ref_no']}) and deducted from balance.",
            'data'    => $res,
        ], 201);
    }

    // Create or Update recurring bill definition
    $id         = (int) ($input['id'] ?? 0);
    $title      = mb_substr(trim((string) ($input['title'] ?? '')), 0, 120);
    $amount     = round((float) ($input['default_amount'] ?? 0), 2);
    $dueDay     = max(1, min(28, (int) ($input['due_day'] ?? 1)));
    $accountId  = (int) ($input['account_id'] ?? 0);
    $locationId = (int) ($input['location_id'] ?? 0);
    $expCatId   = !empty($input['expense_category_id']) ? (int) $input['expense_category_id'] : null;
    $partyName  = mb_substr(trim((string) ($input['party_name'] ?? '')), 0, 150);
    $note       = mb_substr(trim((string) ($input['note'] ?? '')), 0, 255);

    if ($title === '' || $amount <= 0 || $accountId <= 0 || $locationId <= 0) {
        Response::error('Title, positive amount, account, and location are required.', 422);
    }
    AccountService::validateAccountId($pdo, $businessId, $accountId, false);
    $lChk = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
    $lChk->execute([':id' => $locationId, ':biz' => $businessId]);
    if (!$lChk->fetchColumn()) Response::error('Invalid business location.', 422);

    if ($expCatId !== null) {
        $cChk = $pdo->prepare('SELECT id FROM expense_categories WHERE id = :id AND business_id = :biz LIMIT 1');
        $cChk->execute([':id' => $expCatId, ':biz' => $businessId]);
        if (!$cChk->fetchColumn()) Response::error('Invalid expense category.', 422);
    }

    if ($action === 'update' && $id > 0) {
        $upd = $pdo->prepare(
            'UPDATE cash_recurring_bills
             SET title = :t, default_amount = :amt, due_day = :dd, account_id = :aid, location_id = :lid,
                 expense_category_id = :ecid, party_name = :pn, note = :n
             WHERE id = :id AND business_id = :biz'
        );
        $upd->execute([
            ':t' => $title, ':amt' => $amount, ':dd' => $dueDay, ':aid' => $accountId, ':lid' => $locationId,
            ':ecid' => $expCatId, ':pn' => $partyName !== '' ? $partyName : null, ':n' => $note !== '' ? $note : null,
            ':id' => $id, ':biz' => $businessId,
        ]);
        Response::json(['message' => 'Recurring bill updated.']);
    }

    $pdo->prepare(
        'INSERT INTO cash_recurring_bills (business_id, location_id, expense_category_id, account_id, title, default_amount, due_day, party_name, note, created_by)
         VALUES (:biz, :lid, :ecid, :aid, :t, :amt, :dd, :pn, :n, :uid)'
    )->execute([
        ':biz' => $businessId, ':lid' => $locationId, ':ecid' => $expCatId, ':aid' => $accountId,
        ':t' => $title, ':amt' => $amount, ':dd' => $dueDay, ':pn' => $partyName !== '' ? $partyName : null,
        ':n' => $note !== '' ? $note : null, ':uid' => $actorId,
    ]);
    Response::json(['message' => 'Monthly recurring bill added.', 'id' => (int) $pdo->lastInsertId()], 201);
}

Response::error('Method not allowed.', 405);

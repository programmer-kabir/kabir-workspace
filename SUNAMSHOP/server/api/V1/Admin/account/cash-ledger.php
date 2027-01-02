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

// Serve receipt image/PDF securely (authenticated admin only)
if ($method === 'GET' && isset($_GET['receipt_id'])) {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage', 'account.approve']);
    $rid = (int) $_GET['receipt_id'];
    $stmt = $pdo->prepare('SELECT receipt_file FROM cash_ledger WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $rid, ':biz' => $businessId]);
    $fname = basename((string) ($stmt->fetchColumn() ?: ''));
    if ($fname === '') {
        Response::error('Receipt not found.', 404);
    }
    $path = CashLedgerService::receiptsPath() . DIRECTORY_SEPARATOR . $fname;
    if (!is_file($path)) {
        Response::error('Receipt file missing on server.', 404);
    }
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime  = $finfo->file($path) ?: 'application/octet-stream';
    header('Content-Type: ' . $mime);
    header('Content-Disposition: inline; filename="' . $fname . '"');
    header('X-Content-Type-Options: nosniff');
    readfile($path);
    exit;
}

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage', 'account.approve']);

    $view       = strtolower(trim((string) ($_GET['view'] ?? 'ledger')));
    $accountId       = (int) ($_GET['account_id'] ?? 0);
    $locationId      = (int) ($_GET['location_id'] ?? 0);
    $includeUnlinked = !isset($_GET['include_unlinked']) || $_GET['include_unlinked'] !== '0';
    $direction       = strtolower(trim((string) ($_GET['direction'] ?? '')));
    $category   = strtolower(trim((string) ($_GET['category'] ?? '')));
    $status     = strtolower(trim((string) ($_GET['status'] ?? 'all')));
    $startDate  = trim((string) ($_GET['start_date'] ?? ''));
    $endDate    = trim((string) ($_GET['end_date'] ?? ''));
    $search     = trim((string) ($_GET['q'] ?? ''));
    $exportCsv  = isset($_GET['export']) && $_GET['export'] === 'csv';

    if ($view === 'hawlat') {
        $summary = CashLedgerService::getHawlatSummary($pdo, $businessId);
        Response::json($summary);
    }

    if ($view === 'integrity') {
        Response::json(CashLedgerService::getIntegrityReport($pdo, $businessId));
    }

    if ($view === 'snapshot') {
        Response::json([
            'snapshot'         => CashLedgerService::getFundSnapshot($pdo, $businessId),
            'settings'         => CashLedgerService::getApprovalSettings($pdo, $businessId),
            'active_approvers' => CashLedgerService::countActiveApprovers($pdo, $businessId),
        ]);
    }

    $where  = 'cl.business_id = :biz';
    $params = [':biz' => $businessId];

    if ($accountId > 0) {
        $where .= ' AND cl.account_id = :aid';
        $params[':aid'] = $accountId;
    }
    if ($locationId > 0) {
        $where .= $includeUnlinked
            ? ' AND (t.location_id = :lid OR cl.transaction_id IS NULL)'
            : ' AND t.location_id = :lid';
        $params[':lid'] = $locationId;
    }
    if ($direction === 'in' || $direction === 'out') {
        $where .= ' AND cl.direction = :dir';
        $params[':dir'] = $direction;
    }
    if ($category !== '') {
        if ($category === 'hawlat') {
            $where .= " AND cl.category IN ('hawlat_in', 'hawlat_repay')";
        } elseif ($category === 'owner') {
            $where .= " AND cl.category IN ('owner_in', 'owner_out')";
        } elseif ($category === 'investor') {
            $where .= " AND cl.category IN ('investor_capital', 'investor_refund', 'investor_dividend')";
        } elseif ($category === 'transfer') {
            $where .= " AND cl.category IN ('transfer_in', 'transfer_out')";
        } elseif (in_array($category, CashLedgerService::ALL_CATEGORIES, true)) {
            $where .= ' AND cl.category = :cat';
            $params[':cat'] = $category;
        }
    }
    if (in_array($status, ['pending', 'approved', 'rejected', 'cancelled'], true)) {
        $where .= ' AND cl.approval_status = :st';
        $params[':st'] = $status;
    }
    if ($startDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) === 1) {
        $where .= ' AND cl.entry_date >= :sdate';
        $params[':sdate'] = $startDate . ' 00:00:00';
    }
    if ($endDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate) === 1) {
        $where .= ' AND cl.entry_date <= :edate';
        $params[':edate'] = $endDate . ' 23:59:59';
    }
    if ($search !== '') {
        $where .= ' AND (cl.source_ref LIKE :q1 OR cl.party_name LIKE :q2 OR cl.party_phone LIKE :q3 OR cl.note LIKE :q4)';
        $like = '%' . $search . '%';
        $params[':q1'] = $like;
        $params[':q2'] = $like;
        $params[':q3'] = $like;
        $params[':q4'] = $like;
    }

    $limit = $exportCsv ? 5000 : 1000;
    $hasRevCols = CashLedgerService::reversalColumnsReady($pdo);
    $hasOpsCols = CashLedgerService::opsColumnsReady($pdo);
    $revSelect  = $hasRevCols ? 'cl.reversal_of_id, cl.reversed_by_id,' : 'NULL AS reversal_of_id, NULL AS reversed_by_id,';
    $feeSelect  = $hasOpsCols ? 'cl.fee_amount, cl.fee_mode,' : '0.00 AS fee_amount, NULL AS fee_mode,';
    $sql = "SELECT cl.id, cl.direction, cl.category, cl.account_id, cl.account_tx_id,
                   {$revSelect} {$feeSelect}
                   cl.transfer_group_uuid, cl.transaction_id, cl.transaction_payment_id,
                   cl.source_ref, cl.party_type, cl.party_id, cl.party_name, cl.party_phone,
                   cl.amount, cl.entry_date, cl.due_date, cl.payment_method, cl.note,
                   (cl.receipt_file IS NOT NULL AND cl.receipt_file <> '') AS has_receipt,
                   cl.approval_status, cl.created_by, cl.approved_by, cl.approved_at, cl.reject_reason,
                   pa.name AS account_name,
                   bl.name AS location_name,
                   uc.first_name AS created_by_name,
                   ua.first_name AS approved_by_name
            FROM cash_ledger cl
            INNER JOIN payment_accounts pa ON pa.id = cl.account_id AND pa.business_id = cl.business_id
            LEFT JOIN transactions t ON t.id = cl.transaction_id
            LEFT JOIN business_locations bl ON bl.id = t.location_id
            LEFT JOIN users uc ON uc.id = cl.created_by
            LEFT JOIN users ua ON ua.id = cl.approved_by
            WHERE {$where}
            ORDER BY cl.entry_date DESC, cl.id DESC
            LIMIT {$limit}";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
    $truncated = !$exportCsv && count($rows) === 1000;

    $sumIn = 0.0;
    $sumOut = 0.0;
    $pendIn = 0.0;
    $pendOut = 0.0;
    foreach ($rows as &$r) {
        $amt = round((float) $r['amount'], 2);
        $r['id'] = (int) $r['id'];
        $r['account_id'] = (int) $r['account_id'];
        $r['transaction_id'] = !empty($r['transaction_id']) ? (int) $r['transaction_id'] : null;
        $r['transaction_payment_id'] = !empty($r['transaction_payment_id']) ? (int) $r['transaction_payment_id'] : null;
        $r['reversal_of_id'] = !empty($r['reversal_of_id']) ? (int) $r['reversal_of_id'] : null;
        $r['reversed_by_id'] = !empty($r['reversed_by_id']) ? (int) $r['reversed_by_id'] : null;
        $r['fee_amount'] = round((float) ($r['fee_amount'] ?? 0), 2);
        $r['fee_mode'] = !empty($r['fee_mode']) ? (string) $r['fee_mode'] : null;
        $r['amount'] = $amt;
        $r['has_receipt'] = (bool) $r['has_receipt'];
        $r['running_balance'] = null;
        if ($r['approval_status'] === 'approved') {
            if ($r['direction'] === 'in') {
                $sumIn += $amt;
            } else {
                $sumOut += $amt;
            }
        } elseif ($r['approval_status'] === 'pending') {
            if ($r['direction'] === 'in') {
                $pendIn += $amt;
            } else {
                $pendOut += $amt;
            }
        }
    }
    unset($r);

    // Bank-statement style Running Balance (only when no narrowing filter hides real account movements)
    $showRunningBalance = ($direction === '' && $category === '' && $search === '' && in_array($status, ['all', 'approved'], true) && $locationId === 0);
    if ($showRunningBalance && !empty($rows)) {
        $ascRows = array_reverse($rows);
        $first = $ascRows[0];
        $preWhere  = "cl.approval_status = 'approved' AND cl.business_id = :biz";
        $preParams = [':biz' => $businessId];
        if ($accountId > 0) {
            $preWhere .= ' AND cl.account_id = :aid';
            $preParams[':aid'] = $accountId;
        }
        $preParams[':fdt1'] = $first['entry_date'];
        $preParams[':fdt2'] = $first['entry_date'];
        $preParams[':fid']  = (int) $first['id'];
        $preStmt = $pdo->prepare(
            "SELECT COALESCE(SUM(CASE WHEN cl.direction = 'in' THEN cl.amount ELSE -cl.amount END), 0)
             FROM cash_ledger cl
             WHERE {$preWhere} AND (cl.entry_date < :fdt1 OR (cl.entry_date = :fdt2 AND cl.id < :fid))"
        );
        $preStmt->execute($preParams);
        $running = round((float) $preStmt->fetchColumn(), 2);

        foreach ($ascRows as &$ar) {
            if ($ar['approval_status'] === 'approved') {
                $running += $ar['direction'] === 'in' ? (float) $ar['amount'] : -(float) $ar['amount'];
                $running = round($running, 2);
                $ar['running_balance'] = $running;
            } else {
                $ar['running_balance'] = null;
            }
        }
        unset($ar);
        $rows = array_reverse($ascRows);
    }

    if ($exportCsv) {
        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="cashbook_' . date('Y-m-d') . '.csv"');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, ['ID', 'Date', 'Direction', 'Category', 'Account', 'Location', 'Method', 'Party', 'Phone', 'Ref', 'Amount', 'Running Balance', 'Status', 'Note', 'Created By', 'Approved By']);
        foreach ($rows as $r) {
            fputcsv($out, [
                $r['id'], $r['entry_date'], strtoupper((string) $r['direction']), $r['category'],
                $r['account_name'], $r['location_name'] ?? '', $r['payment_method'] ?? '',
                $r['party_name'] ?? '', $r['party_phone'] ?? '', $r['source_ref'] ?? '',
                number_format((float) $r['amount'], 2, '.', ''),
                $r['running_balance'] !== null ? number_format((float) $r['running_balance'], 2, '.', '') : '',
                strtoupper((string) $r['approval_status']),
                $r['note'] ?? '', $r['created_by_name'] ?? '', $r['approved_by_name'] ?? '',
            ]);
        }
        fclose($out);
        exit;
    }

    // Exact SQL Period Cash Statement (Opening + In - Out = Closing), NOT limited by 500-row table cap
    $hasStart = $startDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $startDate) === 1;
    $hasEnd   = $endDate !== '' && preg_match('/^\d{4}-\d{2}-\d{2}$/', $endDate) === 1;

    $psBaseWhere  = "approval_status = 'approved' AND business_id = :biz";
    $psBaseParams = [':biz' => $businessId];
    if ($accountId > 0) {
        $psBaseWhere .= ' AND account_id = :aid';
        $psBaseParams[':aid'] = $accountId;
    }

    $openingBalance = 0.0;
    if ($hasStart) {
        $opStmt = $pdo->prepare(
            "SELECT COALESCE(SUM(CASE WHEN direction = 'in' THEN amount ELSE -amount END), 0)
             FROM cash_ledger
             WHERE {$psBaseWhere} AND entry_date < :op_start"
        );
        $opStmt->execute(array_merge($psBaseParams, [':op_start' => $startDate . ' 00:00:00']));
        $openingBalance = round((float) $opStmt->fetchColumn(), 2);
    }

    $pRangeWhere  = $psBaseWhere;
    $pRangeParams = $psBaseParams;
    if ($hasStart) {
        $pRangeWhere .= ' AND entry_date >= :p_start';
        $pRangeParams[':p_start'] = $startDate . ' 00:00:00';
    }
    if ($hasEnd) {
        $pRangeWhere .= ' AND entry_date <= :p_end';
        $pRangeParams[':p_end'] = $endDate . ' 23:59:59';
    }

    // When viewing ALL accounts, exclude internal transfers from In/Out display (they net to 0)
    $xferFilter = $accountId === 0 ? " AND category NOT IN ('transfer_in', 'transfer_out')" : '';
    $pStmt = $pdo->prepare(
        "SELECT
            COALESCE(SUM(CASE WHEN direction = 'in'{$xferFilter} THEN amount ELSE 0 END), 0) AS p_in,
            COALESCE(SUM(CASE WHEN direction = 'out'{$xferFilter} THEN amount ELSE 0 END), 0) AS p_out,
            COALESCE(SUM(CASE WHEN direction = 'in' THEN amount ELSE -amount END), 0) AS p_net_exact
         FROM cash_ledger
         WHERE {$pRangeWhere}"
    );
    $pStmt->execute($pRangeParams);
    $pRow = $pStmt->fetch(PDO::FETCH_ASSOC) ?: [];
    $periodIn  = round((float) ($pRow['p_in'] ?? 0), 2);
    $periodOut = round((float) ($pRow['p_out'] ?? 0), 2);
    $periodNet = round((float) ($pRow['p_net_exact'] ?? 0), 2);
    $closingBalance = round($openingBalance + $periodNet, 2);

    Response::json([
        'rows'                 => $rows,
        'show_running_balance' => $showRunningBalance,
        'truncated'            => $truncated,
        'period_summary'       => [
            'start_date'      => $hasStart ? $startDate : null,
            'end_date'        => $hasEnd ? $endDate : null,
            'account_id'      => $accountId > 0 ? $accountId : null,
            'opening_balance' => $openingBalance,
            'cash_in'         => $periodIn,
            'cash_out'        => $periodOut,
            'net_change'      => $periodNet,
            'closing_balance' => $closingBalance,
        ],
        'filtered_summary' => [
            'approved_in'  => round($sumIn, 2),
            'approved_out' => round($sumOut, 2),
            'approved_net' => round($sumIn - $sumOut, 2),
            'pending_in'   => round($pendIn, 2),
            'pending_out'  => round($pendOut, 2),
            'count'        => count($rows),
        ],
        'snapshot'         => CashLedgerService::getFundSnapshot($pdo, $businessId),
        'hawlat'           => CashLedgerService::getHawlatSummary($pdo, $businessId),
        'settings'         => CashLedgerService::getApprovalSettings($pdo, $businessId),
        'active_approvers' => CashLedgerService::countActiveApprovers($pdo, $businessId),
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.manage', 'account.approve']);

    $input = !empty($_POST) ? $_POST : Response::requestJson();
    $action = strtolower(trim((string) ($input['action'] ?? 'entry')));

    $receiptFile = null;
    if (isset($_FILES['receipt']) && is_array($_FILES['receipt'])) {
        try {
            $receiptFile = CashLedgerService::saveReceiptUpload($_FILES['receipt']);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
        }
    }

    if ($action === 'transfer') {
        $fromId    = (int) ($input['from_account_id'] ?? 0);
        $toId      = (int) ($input['to_account_id'] ?? 0);
        $amount    = round((float) ($input['amount'] ?? 0), 2);
        $feeAmount = max(0.0, round((float) ($input['fee_amount'] ?? 0), 2));
        $feeMode   = strtolower(trim((string) ($input['fee_mode'] ?? 'from_source')));
        if (!in_array($feeMode, ['from_source', 'from_received'], true)) {
            $feeMode = 'from_source';
        }
        $eDate     = BusinessRules::normalizeDateTime((string) ($input['entry_date'] ?? ''));
        $note      = trim((string) ($input['note'] ?? 'Fund Transfer'));

        try {
            $res = Database::transaction(function (PDO $db) use ($businessId, $fromId, $toId, $amount, $eDate, $note, $actorId, $receiptFile, $feeAmount, $feeMode): array {
                return CashLedgerService::recordTransfer($db, $businessId, $fromId, $toId, $amount, $eDate, $note, $actorId, $receiptFile, 'pending', $feeAmount, $feeMode);
            });
        } catch (RuntimeException $e) {
            if ($e->getMessage() === 'FEE_EXCEEDS_AMOUNT') {
                Response::error('Transfer charge cannot be greater than or equal to the transfer amount when deducted from received.', 422);
            }
            if (str_starts_with($e->getMessage(), 'DATE_LOCKED:')) {
                $lockedDate = substr($e->getMessage(), strlen('DATE_LOCKED:'));
                Response::error("This account is closed & locked through {$lockedDate}. Reopen the daily close or use a later date.", 409);
            }
            Response::error($e->getMessage(), 422);
        }

        Response::json([
            'message' => 'Fund transfer request submitted for approval.',
            'data'    => $res,
        ], 201);
    }

    $category   = strtolower(trim((string) ($input['category'] ?? '')));
    $allowed    = CashLedgerService::MANUAL_CATEGORIES;
    if (!isset($allowed[$category])) {
        Response::error('Invalid manual cashbook category.', 422);
    }
    $direction = $allowed[$category] === 'both'
        ? (($input['direction'] ?? '') === 'in' ? 'in' : 'out')
        : $allowed[$category];

    $accountId = (int) ($input['account_id'] ?? 0);
    $amount    = round((float) ($input['amount'] ?? 0), 2);
    $entryDate = BusinessRules::normalizeDateTime((string) ($input['entry_date'] ?? ''));
    $dueDate   = trim((string) ($input['due_date'] ?? ''));
    $partyName = trim((string) ($input['party_name'] ?? ''));
    $partyPhone = trim((string) ($input['party_phone'] ?? ''));
    $sourceRef = trim((string) ($input['source_ref'] ?? ''));
    $note      = trim((string) ($input['note'] ?? ''));

    if ($accountId <= 0 || $amount <= 0) {
        Response::error('Valid payment account and positive amount are required.', 422);
    }
    if (in_array($category, ['hawlat_in', 'hawlat_repay'], true) && $partyName === '') {
        Response::error('Party name is required for Hawlat entries (কার কাছ থেকে / কাকে ফেরত).', 422);
    }
    if ($category === 'adjustment' && mb_strlen($note) < 3) {
        Response::error('Reason / note (min 3 characters) is required for adjustment entries.', 422);
    }

    $partyType = match ($category) {
        'hawlat_in', 'hawlat_repay' => 'hawlat',
        'owner_in', 'owner_out'     => 'owner',
        default                     => trim((string) ($input['party_type'] ?? 'other')) ?: 'other',
    };

    try {
        $res = Database::transaction(function (PDO $db) use (
            $businessId, $direction, $category, $accountId, $amount, $entryDate, $dueDate,
            $partyType, $partyName, $partyPhone, $sourceRef, $note, $receiptFile, $actorId
        ): array {
            return CashLedgerService::recordEntry($db, $businessId, [
                'direction'    => $direction,
                'category'     => $category,
                'account_id'   => $accountId,
                'source_ref'   => $sourceRef !== '' ? $sourceRef : null,
                'party_type'   => $partyType,
                'party_name'   => $partyName !== '' ? $partyName : null,
                'party_phone'  => $partyPhone !== '' ? $partyPhone : null,
                'amount'       => $amount,
                'entry_date'   => $entryDate,
                'due_date'     => $dueDate !== '' ? $dueDate : null,
                'note'         => $note,
                'receipt_file' => $receiptFile,
                'created_by'   => $actorId,
                'force_status' => 'pending', // All manual cashbook entries require explicit approval
            ]);
        });
    } catch (RuntimeException $e) {
        if (str_starts_with($e->getMessage(), 'DATE_LOCKED:')) {
            $lockedDate = substr($e->getMessage(), strlen('DATE_LOCKED:'));
            Response::error("This account is closed & locked through {$lockedDate}. Reopen the daily close or use a later date.", 409);
        }
        Response::error($e->getMessage(), 422);
    }

    Response::json([
        'message' => 'Entry submitted to approval queue. Balance updates after approval.',
        'data'    => $res,
    ], 201);
}

Response::error('Method not allowed.', 405);

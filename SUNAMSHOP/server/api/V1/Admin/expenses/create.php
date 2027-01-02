<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'expense.manage');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();

$locationId = (int) ($input['location_id'] ?? 0);
if ($locationId <= 0) {
    Response::error('Business location is required.', 422);
}
$locChk = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
$locChk->execute([':id' => $locationId, ':biz' => $businessId]);
if (!$locChk->fetch()) {
    Response::error('Invalid business location.', 422);
}
BusinessRules::enforceLocationAccess($authUser, $locationId);

$linesRaw = (array) ($input['lines'] ?? []);
$parsedLines = [];
$linesTotal  = 0.0;
foreach ($linesRaw as $lr) {
    $amt = max(0.0, (float) ($lr['amount'] ?? 0));
    if ($amt <= 0) {
        continue;
    }
    $linesTotal += $amt;
    $parsedLines[] = [
        'expense_category_id' => !empty($lr['expense_category_id']) ? (int) $lr['expense_category_id'] : null,
        'sub_category_id'     => !empty($lr['sub_category_id']) ? (int) $lr['sub_category_id'] : null,
        'note'                => trim((string) ($lr['note'] ?? '')),
        'amount'              => $amt,
    ];
}

// Fallback single-line amount if caller sends final_total directly without lines[]
if (empty($parsedLines) && !empty($input['final_total']) && (float) $input['final_total'] > 0) {
    $linesTotal = (float) $input['final_total'];
    $parsedLines[] = [
        'expense_category_id' => !empty($input['expense_category_id']) ? (int) $input['expense_category_id'] : null,
        'sub_category_id'     => !empty($input['expense_sub_category_id']) ? (int) $input['expense_sub_category_id'] : null,
        'note'                => trim((string) ($input['additional_notes'] ?? '')),
        'amount'              => $linesTotal,
    ];
}

if ($linesTotal <= 0) {
    Response::error('Enter at least one expense line with amount > 0.', 422);
}

// Validate tenant ownership of optional contact, expense_for user, and expense categories
if (!empty($input['contact_id'])) {
    $cChk = $pdo->prepare('SELECT id FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
    $cChk->execute([':id' => (int) $input['contact_id'], ':biz' => $businessId]);
    if (!$cChk->fetchColumn()) Response::error('Invalid contact selected.', 422);
}
if (!empty($input['expense_for'])) {
    $uChk = $pdo->prepare('SELECT id FROM users WHERE id = :id AND business_id = :biz LIMIT 1');
    $uChk->execute([':id' => (int) $input['expense_for'], ':biz' => $businessId]);
    if (!$uChk->fetchColumn()) Response::error('Invalid user selected for Expense For.', 422);
}
$ecChk = $pdo->prepare('SELECT id FROM expense_categories WHERE id = :id AND business_id = :biz LIMIT 1');
foreach ($parsedLines as $pl) {
    if ($pl['expense_category_id']) {
        $ecChk->execute([':id' => $pl['expense_category_id'], ':biz' => $businessId]);
        if (!$ecChk->fetchColumn()) Response::error('Invalid expense category.', 422);
    }
    if ($pl['sub_category_id']) {
        $ecChk->execute([':id' => $pl['sub_category_id'], ':biz' => $businessId]);
        if (!$ecChk->fetchColumn()) Response::error('Invalid expense sub-category.', 422);
    }
}

$taxId   = !empty($input['tax_id']) ? (int) $input['tax_id'] : null;
$taxRate = 0.0;
if ($taxId) {
    $tStmt = $pdo->prepare('SELECT amount FROM tax_rates WHERE id = :id AND business_id = :biz LIMIT 1');
    $tStmt->execute([':id' => $taxId, ':biz' => $businessId]);
    $taxRate = (float) ($tStmt->fetchColumn() ?: 0);
}
$taxAmount  = $linesTotal * ($taxRate / 100);
$finalTotal = $linesTotal + $taxAmount;

$txDate = BusinessRules::normalizeDateTime((string) ($input['transaction_date'] ?? ''));

$res = Database::transaction(function (PDO $db) use ($businessId, $authUser, $locationId, $parsedLines, $linesTotal, $taxId, $taxAmount, $finalTotal, $txDate, $input): array {
    $refNo = trim((string) ($input['ref_no'] ?? ''));
    if ($refNo === '') {
        $refNo = StockService::nextReference($db, $businessId, 'expenses', 'EP');
    }

    $primaryCat = $parsedLines[0]['expense_category_id'] ?? (!empty($input['expense_category_id']) ? (int) $input['expense_category_id'] : null);
    $primarySub = $parsedLines[0]['sub_category_id'] ?? (!empty($input['expense_sub_category_id']) ? (int) $input['expense_sub_category_id'] : null);

    $paidAmount = max(0.0, (float) ($input['paid_amount'] ?? 0));
    $appliedPay = min($paidAmount, $finalTotal);
    $payStatus  = $appliedPay >= ($finalTotal - 0.009) ? 'paid' : ($appliedPay > 0 ? 'partial' : 'due');

    $isRec      = !empty($input['is_recurring']) ? 1 : 0;
    $recInt     = $isRec && !empty($input['recur_interval']) ? (int) $input['recur_interval'] : null;
    $recType    = $isRec ? trim((string) ($input['recur_interval_type'] ?? 'months')) : null;
    $recRep     = $isRec && !empty($input['recur_repetitions']) ? (int) $input['recur_repetitions'] : null;

    $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status,
            contact_id, ref_no, transaction_date, total_before_tax, tax_id, tax_amount, final_total,
            expense_category_id, expense_sub_category_id, is_recurring, recur_interval, recur_interval_type, recur_repetitions,
            commission_agent, additional_notes, created_by
         ) VALUES (
            :biz, :lid, "expense", "final", :pstatus,
            :cid, :ref, :tx_date, :tbt, :tax_id, :tax_amt, :final,
            :ecid, :scid, :is_rec, :rint, :rtype, :rrep,
            :efor, :notes, :uid
         )'
    )->execute([
        ':biz'     => $businessId,
        ':lid'     => $locationId,
        ':pstatus' => $payStatus,
        ':cid'     => !empty($input['contact_id']) ? (int) $input['contact_id'] : null,
        ':ref'     => $refNo,
        ':tx_date' => $txDate,
        ':tbt'     => $linesTotal,
        ':tax_id'  => $taxId,
        ':tax_amt' => $taxAmount,
        ':final'   => $finalTotal,
        ':ecid'    => $primaryCat,
        ':scid'    => $primarySub,
        ':is_rec'  => $isRec,
        ':rint'    => $recInt,
        ':rtype'   => $recType,
        ':rrep'    => $recRep,
        ':efor'    => !empty($input['expense_for']) ? (int) $input['expense_for'] : null,
        ':notes'   => trim((string) ($input['additional_notes'] ?? '')),
        ':uid'     => $authUser['id'],
    ]);
    $txId = (int) $db->lastInsertId();

    $lineIns = $db->prepare(
        'INSERT INTO expense_lines (transaction_id, expense_category_id, sub_category_id, note, amount)
         VALUES (:tx, :ecid, :scid, :note, :amt)'
    );
    foreach ($parsedLines as $pl) {
        $lineIns->execute([
            ':tx'   => $txId,
            ':ecid' => $pl['expense_category_id'],
            ':scid' => $pl['sub_category_id'],
            ':note' => $pl['note'] !== '' ? $pl['note'] : null,
            ':amt'  => $pl['amount'],
        ]);
    }

    if ($appliedPay > 0) {
        $payMethod = strtolower(trim((string) ($input['payment_method'] ?? 'cash')));
        $allowedMethods = [
            'cash', 'card', 'bank_transfer', 'bkash', 'nagad', 'rocket', 'cheque', 'other',
            'custom_pay_1', 'custom_pay_2', 'custom_pay_3', 'custom_pay_4', 'custom_pay_5', 'custom_pay_6', 'custom_pay_7',
        ];
        if (!in_array($payMethod, $allowedMethods, true)) {
            $payMethod = 'cash';
        }
        $paidOn    = BusinessRules::normalizeDateTime((string) ($input['paid_on'] ?? ''), $txDate);
        $accountId = AccountService::resolveAccountId(
            $db,
            $businessId,
            !empty($input['account_id']) ? (int) $input['account_id'] : null,
            $locationId,
            $payMethod
        );
        $db->prepare(
            'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
             VALUES (:biz, :tx, :cid, :amt, :method, :aid, :ref, :paid_on, :note, :uid)'
        )->execute([
            ':biz'     => $businessId,
            ':tx'      => $txId,
            ':cid'     => !empty($input['contact_id']) ? (int) $input['contact_id'] : null,
            ':amt'     => $appliedPay,
            ':method'  => $payMethod,
            ':aid'     => $accountId,
            ':ref'     => StockService::nextReference($db, $businessId, 'expenses', 'EP'),
            ':paid_on' => $paidOn,
            ':note'    => trim((string) ($input['payment_note'] ?? '')),
            ':uid'     => $authUser['id'],
        ]);
        $payId = (int) $db->lastInsertId();
        $expNote = trim((string) ($input['payment_note'] ?? '')) !== '' ? trim((string) ($input['payment_note'] ?? '')) : "Expense {$refNo}";
        if (
            $accountId !== null && $accountId > 0
            && class_exists('CashLedgerService')
            && CashLedgerService::tablesReady($db)
            && CashLedgerService::requiresApproval($db, $businessId, 'expense', $appliedPay)
        ) {
            CashLedgerService::recordEntry($db, $businessId, [
                'direction'              => 'out',
                'category'               => 'expense',
                'account_id'             => $accountId,
                'transaction_id'         => $txId,
                'transaction_payment_id' => $payId,
                'source_key'             => 'tp:' . $payId,
                'source_ref'             => $refNo,
                'amount'                 => $appliedPay,
                'entry_date'             => $paidOn,
                'payment_method'         => $payMethod,
                'note'                   => $expNote,
                'created_by'             => (int) $authUser['id'],
                'force_status'           => 'pending',
            ]);
        } else {
            AccountService::recordPaymentEntry(
                $db, $businessId, $accountId, $txId, $payId, $appliedPay,
                $payMethod, 'debit', $paidOn,
                $expNote,
                (int) $authUser['id']
            );
        }

        SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], $txId, $appliedPay, $payMethod, 'expense');
    }

    $db->prepare(
        'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
         VALUES (:biz, :uid, :subj, :sid, "expense_created", :desc)'
    )->execute([
        ':biz'  => $businessId,
        ':uid'  => $authUser['id'],
        ':subj' => 'App\\Transaction',
        ':sid'  => $txId,
        ':desc' => "Expense {$refNo} total {$finalTotal}",
    ]);

    return ['id' => $txId, 'ref_no' => $refNo, 'final_total' => $finalTotal, 'payment_status' => $payStatus];
});

Response::json($res, 201);

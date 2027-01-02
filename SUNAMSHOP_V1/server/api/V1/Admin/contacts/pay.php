<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();

$contactId     = (int) ($input['contact_id'] ?? 0);
$rawAmount     = $input['amount'] ?? 0;
$amountFloat   = is_numeric($rawAmount) ? (float) $rawAmount : NAN;
$amount        = is_finite($amountFloat) ? round($amountFloat, 2) : 0.0;
$method        = strtolower(trim((string) ($input['method'] ?? 'cash'))) ?: 'cash';
$paidOn        = trim((string) ($input['paid_on'] ?? date('Y-m-d H:i:s')));
$note          = trim((string) ($input['note'] ?? ''));
$requestedSide = strtolower(trim((string) ($input['side'] ?? '')));
$explicitAccountId = !empty($input['account_id']) ? (int) $input['account_id'] : null;

$allowedMethods = [
    'cash', 'card', 'bank_transfer', 'bkash', 'nagad', 'rocket', 'cheque', 'advance', 'other',
    'custom_pay_1', 'custom_pay_2', 'custom_pay_3', 'custom_pay_4', 'custom_pay_5', 'custom_pay_6', 'custom_pay_7',
];
if (!in_array($method, $allowedMethods, true)) {
    Response::error('Invalid payment method.', 422);
}

if ($contactId <= 0 || !is_finite($amountFloat) || $amount <= 0 || $amount > 9999999999.99) {
    Response::error('Valid contact_id and positive payment amount are required.', 422);
}

if (preg_match('/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/', $paidOn, $pm) !== 1
    || !checkdate((int) $pm[2], (int) $pm[3], (int) $pm[1])
) {
    Response::error('Invalid paid_on date format (use YYYY-MM-DD or YYYY-MM-DD HH:MM:SS).', 422);
}
if (strlen($paidOn) === 10) {
    $paidOn .= ' ' . date('H:i:s');
} else {
    $hh = isset($pm[4]) ? (int) $pm[4] : 0;
    $mm = isset($pm[5]) ? (int) $pm[5] : 0;
    $ss = isset($pm[6]) ? (int) $pm[6] : 0;
    if ($hh > 23 || $mm > 59 || $ss > 59) {
        Response::error('Invalid paid_on time.', 422);
    }
    $paidOn = sprintf('%s-%s-%s %02d:%02d:%02d', $pm[1], $pm[2], $pm[3], $hh, $mm, $ss);
}

$cStmt = $pdo->prepare('SELECT id, type, is_active, opening_balance, advance_balance FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
$cStmt->execute([':id' => $contactId, ':biz' => $businessId]);
$contact = $cStmt->fetch(PDO::FETCH_ASSOC);
if (!$contact) {
    Response::error('Contact not found.', 404);
}
if (isset($contact['is_active']) && (int) $contact['is_active'] === 0) {
    Response::error('Inactive contact cannot receive payments. Activate the contact first.', 422);
}

// Only allow caller to override side when contact type is 'both'.
if ($contact['type'] === 'both') {
    $side = $requestedSide === 'supplier' ? 'supplier' : 'customer';
} else {
    $side = $contact['type'] === 'supplier' ? 'supplier' : 'customer';
}

PermissionMiddleware::requireAnyPermission(
    $authUser,
    $side === 'supplier'
        ? ['purchase.update', 'supplier.update']
        : ['sell.update', 'pos.create', 'customer.update']
);

try {
$result = Database::transaction(function (PDO $db) use ($businessId, $contactId, $contact, $side, $amount, $method, $paidOn, $note, $explicitAccountId, $authUser): array {
    $lockContact = $db->prepare('SELECT opening_balance, advance_balance FROM contacts WHERE id = :cid AND business_id = :biz FOR UPDATE');
    $lockContact->execute([':cid' => $contactId, ':biz' => $businessId]);
    $locked = $lockContact->fetch(PDO::FETCH_ASSOC) ?: ['opening_balance' => 0, 'advance_balance' => 0];
    $openingBalance = round(max(0.0, (float) ($locked['opening_balance'] ?? 0)), 2);

    $txType    = $side === 'supplier' ? 'purchase' : 'sell';
    $txStatus  = $side === 'supplier' ? 'received' : 'final';
    $refPrefix = $side === 'supplier' ? 'PP' : 'SP';

    // Lock open transactions FIFO (oldest first)
    $txStmt = $db->prepare(
        "SELECT t.id, t.invoice_no, t.ref_no, t.final_total
         FROM transactions t
         WHERE t.business_id = :biz
           AND t.contact_id = :cid
           AND t.type = :ttype
           AND t.status = :tstatus
           AND t.payment_status IN ('due', 'partial')
         ORDER BY t.transaction_date ASC, t.id ASC
         FOR UPDATE"
    );
    $txStmt->execute([
        ':biz'     => $businessId,
        ':cid'     => $contactId,
        ':ttype'   => $txType,
        ':tstatus' => $txStatus,
    ]);
    $openTxs = $txStmt->fetchAll(PDO::FETCH_ASSOC);

    $paidSumStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx');
    $isAdvanceMethod = ($method === 'advance');

    // Compute exact eligible open dues before mutating anything (avoids exit inside transaction).
    $openDueList = [];
    $totalEligibleOpen = 0.0;
    foreach ($openTxs as $tx) {
        $txId = (int) $tx['id'];
        $finalTotal = (float) $tx['final_total'];
        $paidSumStmt->execute([':tx' => $txId]);
        $alreadyPaid = (float) $paidSumStmt->fetchColumn();
        $due = round(max(0.0, $finalTotal - $alreadyPaid), 2);
        $openDueList[$txId] = ['already_paid' => $alreadyPaid, 'final_total' => $finalTotal, 'due' => $due];
        $totalEligibleOpen += $due;
    }

    $unlinkedSql = "SELECT COALESCE(SUM(amount), 0)
                    FROM transaction_payments
                    WHERE business_id = :biz AND contact_id = :cid
                      AND transaction_id IS NULL AND is_return = 0
                      AND (payment_ref_no IS NULL OR payment_ref_no NOT LIKE 'ADV-%')";
    if (($contact['type'] ?? '') === 'both') {
        $unlinkedSql .= $side === 'supplier'
            ? " AND payment_ref_no LIKE 'PP-%'"
            : " AND (payment_ref_no IS NULL OR payment_ref_no NOT LIKE 'PP-%')";
    }
    $unlinkedStmt = $db->prepare($unlinkedSql);
    $unlinkedStmt->execute([':biz' => $businessId, ':cid' => $contactId]);
    $alreadyOpeningPaid = (float) $unlinkedStmt->fetchColumn();
    $openingDue = round(max(0.0, $openingBalance - $alreadyOpeningPaid), 2);

    if ($isAdvanceMethod && $amount > round($totalEligibleOpen + $openingDue, 2) + 0.009) {
        throw new RuntimeException('ADVANCE_EXCEEDS_DUE');
    }

    $remaining = $amount;
    $allocated = 0.0;
    $settledIds = [];

    $insPayStmt = $db->prepare(
        'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
         VALUES (:biz, :tx, :cid, :amt, :method, :aid, :ref, :paid_on, :note, :uid)'
    );
    $payDirection = $side === 'supplier' ? 'debit' : 'credit';
    $resolvedPayAccountId = $isAdvanceMethod
        ? null
        : AccountService::resolveAccountId($db, $businessId, $explicitAccountId, null, $method);
    $updTxStmt = $db->prepare('UPDATE transactions SET payment_status = :ps WHERE id = :id AND business_id = :biz');

    $refChkStmt = $db->prepare('SELECT id FROM transaction_payments WHERE business_id = :biz AND payment_ref_no = :ref LIMIT 1');
    $nextPayRef = static function (string $prefix) use ($refChkStmt, $businessId): string {
        do {
            $candidate = $prefix . '-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
            $refChkStmt->execute([':biz' => $businessId, ':ref' => $candidate]);
        } while ($refChkStmt->fetchColumn());
        return $candidate;
    };

    foreach ($openTxs as $tx) {
        if ($remaining <= 0.009) {
            break;
        }
        $txId = (int) $tx['id'];
        $info = $openDueList[$txId];
        $due = $info['due'];
        if ($due <= 0.009) {
            $updTxStmt->execute([':ps' => 'paid', ':id' => $txId, ':biz' => $businessId]);
            continue;
        }

        $payHere = round(min($remaining, $due), 2);
        if ($isAdvanceMethod) {
            BusinessRules::consumeContactAdvance($db, $businessId, $contactId, $payHere);
        }

        $insPayStmt->execute([
            ':biz'     => $businessId,
            ':tx'      => $txId,
            ':cid'     => $contactId,
            ':amt'     => $payHere,
            ':method'  => $method,
            ':aid'     => $resolvedPayAccountId,
            ':ref'     => $nextPayRef($refPrefix),
            ':paid_on' => $paidOn,
            ':note'    => $note !== '' ? $note : 'Quick payment from Contacts list',
            ':uid'     => (int) $authUser['id'],
        ]);
        if (!$isAdvanceMethod && $resolvedPayAccountId !== null) {
            AccountService::recordPaymentEntry(
                $db, $businessId, $resolvedPayAccountId, $txId, (int) $db->lastInsertId(), $payHere,
                $method, $payDirection, $paidOn,
                $note !== '' ? $note : 'Quick payment from Contacts list',
                (int) $authUser['id']
            );
        }

        if (!$isAdvanceMethod && $side === 'customer' && class_exists('SalesService')) {
            SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], $txId, $payHere, $method, 'sell');
        }

        $newPaid = $info['already_paid'] + $payHere;
        $newStatus = $newPaid >= $info['final_total'] - 0.01 ? 'paid' : 'partial';
        $updTxStmt->execute([':ps' => $newStatus, ':id' => $txId, ':biz' => $businessId]);
        if ($side === 'customer' && $newStatus === 'paid') {
            RewardCreditService::maybeAwardOrderCredits($db, $businessId, $txId, (int) $authUser['id']);
        }

        $allocated += $payHere;
        $remaining = round($remaining - $payHere, 2);
        $settledIds[] = $txId;
    }

    // Apply any remaining payment against unpaid opening balance before crediting advance.
    $openingPaid = 0.0;
    if ($remaining > 0.009 && $openingDue > 0.009) {
        $payOpening = round(min($remaining, $openingDue), 2);
        if ($isAdvanceMethod) {
            BusinessRules::consumeContactAdvance($db, $businessId, $contactId, $payOpening);
        }
        $insPayStmt->execute([
            ':biz'     => $businessId,
            ':tx'      => null,
            ':cid'     => $contactId,
            ':amt'     => $payOpening,
            ':method'  => $method,
            ':aid'     => $resolvedPayAccountId,
            ':ref'     => $nextPayRef($refPrefix),
            ':paid_on' => $paidOn,
            ':note'    => $note !== '' ? $note : 'Opening balance settlement',
            ':uid'     => (int) $authUser['id'],
        ]);
        if (!$isAdvanceMethod && $resolvedPayAccountId !== null) {
            AccountService::recordPaymentEntry(
                $db, $businessId, $resolvedPayAccountId, null, (int) $db->lastInsertId(), $payOpening,
                $method, $payDirection, $paidOn,
                $note !== '' ? $note : 'Opening balance settlement',
                (int) $authUser['id']
            );
        }
        if (!$isAdvanceMethod && $side === 'customer' && class_exists('SalesService')) {
            SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], null, $payOpening, $method, 'sell');
        }
        $openingPaid = $payOpening;
        $allocated += $payOpening;
        $remaining = round($remaining - $payOpening, 2);
    }

    $addedToAdvance = 0.0;
    if ($remaining > 0.009) {
        $db->prepare('UPDATE contacts SET advance_balance = advance_balance + :adv WHERE id = :cid AND business_id = :biz')
            ->execute([':adv' => $remaining, ':cid' => $contactId, ':biz' => $businessId]);
        $insPayStmt->execute([
            ':biz'     => $businessId,
            ':tx'      => null,
            ':cid'     => $contactId,
            ':amt'     => $remaining,
            ':method'  => $method,
            ':aid'     => $resolvedPayAccountId,
            ':ref'     => $nextPayRef($side === 'supplier' ? 'ADV-PP' : 'ADV'),
            ':paid_on' => $paidOn,
            ':note'    => $note !== '' ? $note : 'Advance balance deposit',
            ':uid'     => (int) $authUser['id'],
        ]);
        if ($resolvedPayAccountId !== null) {
            AccountService::recordPaymentEntry(
                $db, $businessId, $resolvedPayAccountId, null, (int) $db->lastInsertId(), $remaining,
                $method, $payDirection, $paidOn,
                $note !== '' ? $note : 'Advance balance deposit',
                (int) $authUser['id']
            );
        }
        if ($side === 'customer' && class_exists('SalesService')) {
            SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], null, $remaining, $method, 'sell');
        }
        $addedToAdvance = $remaining;
    }

    return [
        'contact_id'            => $contactId,
        'side'                  => $side,
        'total_amount'          => $amount,
        'allocated_amount'      => round($allocated, 2),
        'opening_balance_paid'  => round($openingPaid, 2),
        'added_to_advance'      => round($addedToAdvance, 2),
        'invoices_updated'      => count($settledIds),
        'message'               => $addedToAdvance > 0
            ? 'Payment recorded! Excess amount added to advance balance.'
            : ($openingPaid > 0 ? 'Payment allocated (including opening balance).' : 'Payment allocated successfully.'),
    ];
});
} catch (RuntimeException $e) {
    if ($e->getMessage() === 'ADVANCE_EXCEEDS_DUE') {
        Response::error('Advance payment cannot exceed total open invoice + opening balance due.', 422);
    }
    throw $e;
}

Response::json($result);

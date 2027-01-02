<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('user');
$userId     = (int) $authUser['id'];
$businessId = (int) ($authUser['business_id'] ?? 1);
$pdo        = Database::connection();

$cStmt = $pdo->prepare('SELECT id, opening_balance, advance_balance FROM contacts WHERE user_id = :uid AND business_id = :biz');
$cStmt->execute([':uid' => $userId, ':biz' => $businessId]);
$contacts = $cStmt->fetchAll(PDO::FETCH_ASSOC);

$summary = [
    'opening_balance' => 0.0,
    'total_purchases' => 0.0,
    'total_returns'   => 0.0,
    'total_paid'      => 0.0,
    'advance_balance' => 0.0,
    'net_due'         => 0.0,
];
$dueInvoices = [];
$payments    = [];

if (!empty($contacts)) {
    $contactIds     = array_map(static fn(array $c): int => (int) $c['id'], $contacts);
    $inPlaceholders = implode(',', array_fill(0, count($contactIds), '?'));

    $openingBalance = array_sum(array_map(static fn(array $c): float => (float) $c['opening_balance'], $contacts));
    $advanceBalance = array_sum(array_map(static fn(array $c): float => (float) $c['advance_balance'], $contacts));

    $purchStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(final_total), 0)
         FROM transactions
         WHERE business_id = ? AND contact_id IN ({$inPlaceholders}) AND type = 'sell' AND status = 'final'"
    );
    $purchStmt->execute(array_merge([$businessId], $contactIds));
    $totalPurchases = (float) $purchStmt->fetchColumn();

    $retStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(final_total), 0)
         FROM transactions
         WHERE business_id = ? AND contact_id IN ({$inPlaceholders}) AND type = 'sell_return' AND status = 'final'"
    );
    $retStmt->execute(array_merge([$businessId], $contactIds));
    $totalReturns = (float) $retStmt->fetchColumn();

    $payAgg = $pdo->prepare(
        "SELECT COALESCE(SUM(
            CASE
                WHEN t.type = 'sell_return' THEN -tp.amount
                ELSE tp.amount
            END
         ), 0)
         FROM transaction_payments tp
         LEFT JOIN transactions t ON t.id = tp.transaction_id
         WHERE tp.business_id = ? AND (
           (t.contact_id IN ({$inPlaceholders}) AND t.type IN ('sell', 'sell_return') AND t.status = 'final')
           OR (tp.transaction_id IS NULL AND tp.contact_id IN ({$inPlaceholders}) AND tp.is_return = 0
               AND (tp.payment_ref_no IS NULL OR (tp.payment_ref_no NOT LIKE 'ADV-%' AND tp.payment_ref_no NOT LIKE 'PP-%')))
         )"
    );
    $payAgg->execute(array_merge([$businessId], $contactIds, $contactIds));
    $totalPaid = (float) $payAgg->fetchColumn();

    $netDue = max(0.0, round($openingBalance + $totalPurchases - $totalReturns - $totalPaid - $advanceBalance, 2));

    $summary = [
        'opening_balance' => round($openingBalance, 2),
        'total_purchases' => round($totalPurchases, 2),
        'total_returns'   => round($totalReturns, 2),
        'total_paid'      => round($totalPaid, 2),
        'advance_balance' => round($advanceBalance, 2),
        'net_due'         => $netDue,
    ];

    $dueStmt = $pdo->prepare(
        "SELECT * FROM (
            SELECT t.id, t.invoice_no, t.transaction_date, t.final_total, t.payment_status,
                   COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
            FROM transactions t
            WHERE t.business_id = ?
              AND t.contact_id IN ({$inPlaceholders})
              AND t.type = 'sell'
              AND t.status = 'final'
        ) d
        WHERE d.paid_amount < (d.final_total - 0.009)
        ORDER BY d.transaction_date ASC, d.id ASC"
    );
    $dueStmt->execute(array_merge([$businessId], $contactIds));
    $dueInvoices = $dueStmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($dueInvoices as &$d) {
        $d['final_total'] = round((float) $d['final_total'], 2);
        $d['paid_amount'] = round((float) $d['paid_amount'], 2);
        $d['due_amount']  = max(0.0, round($d['final_total'] - $d['paid_amount'], 2));
    }
    unset($d);

    // Match summary filter strictly (including sell_return refunds & unlinked opening-balance payments)
    $payHistStmt = $pdo->prepare(
        "SELECT tp.id, tp.amount, tp.method, tp.paid_on, tp.payment_ref_no, tp.note,
                t.id AS transaction_id, t.invoice_no, COALESCE(t.type, 'opening_payment') AS tx_type
         FROM transaction_payments tp
         LEFT JOIN transactions t ON t.id = tp.transaction_id
         WHERE tp.business_id = ? AND (
           (t.contact_id IN ({$inPlaceholders}) AND t.type IN ('sell', 'sell_return') AND t.status = 'final')
           OR (tp.transaction_id IS NULL AND tp.contact_id IN ({$inPlaceholders}) AND tp.is_return = 0
               AND (tp.payment_ref_no IS NULL OR (tp.payment_ref_no NOT LIKE 'ADV-%' AND tp.payment_ref_no NOT LIKE 'PP-%')))
         )
         ORDER BY tp.paid_on DESC, tp.id DESC
         LIMIT 100"
    );
    $payHistStmt->execute(array_merge([$businessId], $contactIds, $contactIds));
    $payments = $payHistStmt->fetchAll(PDO::FETCH_ASSOC);
}

// Only show active share payments (verified / pending) to users; refunded/reverted history stays in Admin audit
$invPayStmt = $pdo->prepare(
    "SELECT p.id, p.amount, p.payment_method, p.transaction_id, p.payment_status,
            p.created_at, p.verified_at, i.slot_code
     FROM investor_payments p
     INNER JOIN investors i ON i.id = p.investor_id
     WHERE i.user_id = :uid
       AND p.payment_status IN ('verified', 'pending_verification')
     ORDER BY p.id DESC
     LIMIT 50"
);
$invPayStmt->execute([':uid' => $userId]);
$investorPayments = $invPayStmt->fetchAll(PDO::FETCH_ASSOC);

$businessId = (int) ($authUser['business_id'] ?? 1);
$paStmt = $pdo->prepare(
    "SELECT settings_json FROM business_settings WHERE business_id = :biz AND setting_group = 'payment_accounts' LIMIT 1"
);
$paStmt->execute([':biz' => $businessId]);
$paRaw = $paStmt->fetchColumn();
$paJson = is_string($paRaw) ? (json_decode($paRaw, true) ?? []) : [];

Response::json([
    'summary'           => $summary,
    'due_invoices'      => $dueInvoices,
    'payments'          => $payments,
    'investor_payments' => $investorPayments,
    'payment_accounts'  => [
        'bkash_number' => (string) ($paJson['bkash_number'] ?? ''),
        'nagad_number' => (string) ($paJson['nagad_number'] ?? ''),
    ],
]);

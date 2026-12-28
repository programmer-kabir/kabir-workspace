<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('user');
$userId     = (int) $authUser['id'];
$businessId = (int) ($authUser['business_id'] ?? 1);
$pdo        = Database::connection();

// 1. Customer Summary (via contacts.user_id, tenant-scoped)
$cNameExpr = UserModel::nameExpr('u');
$cStmt = $pdo->prepare(
    "SELECT c.id, {$cNameExpr} AS name, u.phone AS mobile, c.opening_balance, c.advance_balance
     FROM contacts c
     INNER JOIN users u ON u.id = c.user_id
     WHERE c.user_id = :uid AND c.business_id = :biz"
);
$cStmt->execute([':uid' => $userId, ':biz' => $businessId]);
$contacts = $cStmt->fetchAll(PDO::FETCH_ASSOC);

$customerSummary = null;
$recentInvoices  = [];
$monthlySpending = [];
$topProducts     = [];

if (!empty($contacts)) {
    $contactIds     = array_map(static fn(array $c): int => (int) $c['id'], $contacts);
    $inPlaceholders = implode(',', array_fill(0, count($contactIds), '?'));

    $openingBalance = array_sum(array_map(static fn(array $c): float => (float) $c['opening_balance'], $contacts));
    $advanceBalance = array_sum(array_map(static fn(array $c): float => (float) $c['advance_balance'], $contacts));

    $invAgg = $pdo->prepare(
        "SELECT
            COUNT(*) AS total_invoices,
            COALESCE(SUM(final_total), 0) AS total_billed,
            COALESCE(SUM(investor_discount_amount), 0) AS total_investor_savings
         FROM transactions
         WHERE business_id = ?
           AND contact_id IN ({$inPlaceholders})
           AND type = 'sell'
           AND status = 'final'"
    );
    $invAgg->execute(array_merge([$businessId], $contactIds));
    $aggRow = $invAgg->fetch(PDO::FETCH_ASSOC) ?: ['total_invoices' => 0, 'total_billed' => 0, 'total_investor_savings' => 0];

    $pendStmt = $pdo->prepare(
        "SELECT COUNT(*) FROM transactions
         WHERE business_id = ?
           AND contact_id IN ({$inPlaceholders})
           AND type = 'sell'
           AND sub_type = 'online_order'
           AND status = 'draft'"
    );
    $pendStmt->execute(array_merge([$businessId], $contactIds));
    $pendingOrdersCount = (int) $pendStmt->fetchColumn();

    $retStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(final_total), 0)
         FROM transactions
         WHERE business_id = ?
           AND contact_id IN ({$inPlaceholders})
           AND type = 'sell_return'
           AND status = 'final'"
    );
    $retStmt->execute(array_merge([$businessId], $contactIds));
    $totalReturns = (float) $retStmt->fetchColumn();

    $payStmt = $pdo->prepare(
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
    $payStmt->execute(array_merge([$businessId], $contactIds, $contactIds));
    $totalPaid = (float) $payStmt->fetchColumn();

    $totalBilled = (float) $aggRow['total_billed'];
    $netDue = max(0.0, round($openingBalance + $totalBilled - $totalReturns - $totalPaid - $advanceBalance, 2));

    $customerSummary = [
        'total_invoices'         => (int) $aggRow['total_invoices'],
        'pending_orders_count'   => $pendingOrdersCount,
        'total_billed'           => round($totalBilled, 2),
        'total_investor_savings' => round((float) $aggRow['total_investor_savings'], 2),
        'total_returns'          => round($totalReturns, 2),
        'total_paid'             => round($totalPaid, 2),
        'opening_balance'        => round($openingBalance, 2),
        'advance_balance'        => round($advanceBalance, 2),
        'net_due'                => $netDue,
    ];

    $recStmt = $pdo->prepare(
        "SELECT t.id, t.invoice_no, t.transaction_date, t.status AS order_status, t.final_total,
                t.investor_discount_amount, t.payment_status,
                COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
         FROM transactions t
         WHERE t.business_id = ?
           AND t.contact_id IN ({$inPlaceholders})
           AND t.type = 'sell'
           AND (t.status = 'final' OR (t.sub_type = 'online_order' AND t.status = 'draft'))
         ORDER BY t.transaction_date DESC, t.id DESC
         LIMIT 5"
    );
    $recStmt->execute(array_merge([$businessId], $contactIds));
    $recentInvoices = $recStmt->fetchAll(PDO::FETCH_ASSOC);

    // Monthly spending (last 6 months): billed by transaction_date, paid by tp.paid_on
    $monthBillStmt = $pdo->prepare(
        "SELECT DATE_FORMAT(t.transaction_date, '%Y-%m') AS ym,
                DATE_FORMAT(t.transaction_date, '%b %Y') AS label,
                ROUND(COALESCE(SUM(t.final_total), 0), 2) AS billed
         FROM transactions t
         WHERE t.business_id = ?
           AND t.contact_id IN ({$inPlaceholders})
           AND t.type = 'sell'
           AND t.status = 'final'
         GROUP BY ym, label
         ORDER BY ym DESC
         LIMIT 6"
    );
    $monthBillStmt->execute(array_merge([$businessId], $contactIds));
    $billRows = $monthBillStmt->fetchAll(PDO::FETCH_ASSOC);

    $monthPaidStmt = $pdo->prepare(
        "SELECT DATE_FORMAT(tp.paid_on, '%Y-%m') AS ym,
                DATE_FORMAT(tp.paid_on, '%b %Y') AS label,
                ROUND(COALESCE(SUM(CASE WHEN t.type = 'sell_return' THEN -tp.amount ELSE tp.amount END), 0), 2) AS paid
         FROM transaction_payments tp
         LEFT JOIN transactions t ON t.id = tp.transaction_id
         WHERE tp.business_id = ? AND (
           (t.contact_id IN ({$inPlaceholders}) AND t.type IN ('sell', 'sell_return') AND t.status = 'final')
           OR (tp.transaction_id IS NULL AND tp.contact_id IN ({$inPlaceholders}) AND tp.is_return = 0
               AND (tp.payment_ref_no IS NULL OR (tp.payment_ref_no NOT LIKE 'ADV-%' AND tp.payment_ref_no NOT LIKE 'PP-%')))
         )
         GROUP BY ym, label
         ORDER BY ym DESC
         LIMIT 12"
    );
    $monthPaidStmt->execute(array_merge([$businessId], $contactIds, $contactIds));
    $paidMap = [];
    $labelMap = [];
    foreach ($monthPaidStmt->fetchAll(PDO::FETCH_ASSOC) as $pr) {
        $ym = (string) $pr['ym'];
        $paidMap[$ym] = (float) $pr['paid'];
        $labelMap[$ym] = (string) $pr['label'];
    }
    $billMap = [];
    foreach ($billRows as $br) {
        $ym = (string) $br['ym'];
        $billMap[$ym] = (float) $br['billed'];
        $labelMap[$ym] = (string) $br['label'];
    }
    $allYms = array_keys($billMap + $paidMap);
    rsort($allYms);
    $allYms = array_reverse(array_slice($allYms, 0, 6));
    $monthlySpending = array_map(static fn(string $ym): array => [
        'ym'     => $ym,
        'label'  => $labelMap[$ym] ?? $ym,
        'billed' => round($billMap[$ym] ?? 0.0, 2),
        'paid'   => round(max(0.0, $paidMap[$ym] ?? 0.0), 2),
    ], $allYms);

    // Top 5 most purchased products (net of returned quantities)
    $topStmt = $pdo->prepare(
        "SELECT p.id, p.name, p.sku,
                ROUND(SUM(GREATEST(0, tsl.quantity - COALESCE(tsl.quantity_returned, 0))), 2) AS total_qty,
                ROUND(SUM(GREATEST(0, tsl.quantity - COALESCE(tsl.quantity_returned, 0)) * tsl.unit_price_inc_tax), 2) AS total_amount,
                COUNT(DISTINCT t.id) AS order_count
         FROM transaction_sell_lines tsl
         INNER JOIN transactions t ON t.id = tsl.transaction_id
         INNER JOIN products p ON p.id = tsl.product_id
         WHERE t.business_id = ?
           AND t.contact_id IN ({$inPlaceholders})
           AND t.type = 'sell'
           AND t.status = 'final'
         GROUP BY p.id, p.name, p.sku
         HAVING total_qty > 0
         ORDER BY total_amount DESC
         LIMIT 5"
    );
    $topStmt->execute(array_merge([$businessId], $contactIds));
    $topProducts = $topStmt->fetchAll(PDO::FETCH_ASSOC);
}

// 2. Investor Summary (via investors.user_id)
$perSlotAmount = (float) ($pdo->query('SELECT per_slot_amount FROM investor_settings WHERE id = 1 LIMIT 1')->fetchColumn() ?: 20000);
$invStmt = $pdo->prepare(
    'SELECT i.id, i.slot_number, i.slot_code, i.status, i.expires_at, i.approved_at,
            k.nid_number, k.nominee_name,
            COALESCE((SELECT SUM(p.amount) FROM investor_payments p WHERE p.investor_id = i.id AND p.payment_status = "verified"), 0) AS verified_paid,
            COALESCE((SELECT SUM(p.amount) FROM investor_payments p WHERE p.investor_id = i.id AND p.payment_status = "pending_verification"), 0) AS pending_paid,
            COALESCE((SELECT SUM(p.amount) FROM investor_payments p WHERE p.investor_id = i.id AND p.payment_status = "refunded"), 0) AS refunded_paid,
            (SELECT p.refund_note FROM investor_payments p WHERE p.investor_id = i.id AND p.payment_status = "refunded" ORDER BY p.id DESC LIMIT 1) AS last_refund_note
     FROM investors i
     LEFT JOIN investor_kyc k ON k.investor_id = i.id
     WHERE i.user_id = :uid
     ORDER BY i.id DESC
     LIMIT 1'
);
$invStmt->execute([':uid' => $userId]);
$investorSummary = $invStmt->fetch(PDO::FETCH_ASSOC) ?: null;
if ($investorSummary) {
    $investorSummary['per_slot_amount'] = $perSlotAmount;
    $investorSummary['kyc_pending'] = (
        $investorSummary['status'] === 'approved' &&
        (trim((string) ($investorSummary['nid_number'] ?? '')) === '' || trim((string) ($investorSummary['nominee_name'] ?? '')) === '')
    );
    unset($investorSummary['nid_number'], $investorSummary['nominee_name']);
}

$primaryContactId = !empty($contactIds) ? (int) $contactIds[0] : null;
$rcElig = RewardCreditService::getEligibility($pdo, $businessId, $primaryContactId);
$rcRecent = [];
if ($rcElig['eligible'] && $primaryContactId) {
    $rcStmt = $pdo->prepare(
        'SELECT l.id, l.entry_type, l.credits, l.balance_after, l.note, l.created_at, t.invoice_no
         FROM reward_credit_ledger l
         LEFT JOIN transactions t ON t.id = l.transaction_id
         WHERE l.business_id = :biz AND l.contact_id = :cid
         ORDER BY l.id DESC
         LIMIT 5'
    );
    $rcStmt->execute([':biz' => $businessId, ':cid' => $primaryContactId]);
    $rcRecent = $rcStmt->fetchAll(PDO::FETCH_ASSOC);
}

Response::json([
    'roles'            => $authUser['role_names'] ?? [],
    'customer_summary' => $customerSummary,
    'recent_invoices'  => $recentInvoices,
    'monthly_spending' => $monthlySpending,
    'top_products'     => $topProducts,
    'investor_summary' => $investorSummary,
    'reward_credit'    => [
        'eligible'           => $rcElig['eligible'],
        'balance'            => $rcElig['balance'],
        'taka_value'         => $rcElig['taka_value'],
        'min_redeem_credits' => (float) ($rcElig['settings']['min_redeem_credits'] ?? 1),
        'earn_per_amount'    => (float) ($rcElig['settings']['earn_per_amount'] ?? 100),
        'earn_credits'       => (float) ($rcElig['settings']['earn_credits'] ?? 1),
        'credit_value_taka'  => (float) ($rcElig['settings']['credit_value_taka'] ?? 1),
        'recent'             => $rcRecent,
    ],
]);

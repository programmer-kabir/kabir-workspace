<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('user');
$userId   = (int) $authUser['id'];
$pdo      = Database::connection();

// 1. Customer Summary (via contacts.user_id)
$cNameExpr = UserModel::nameExpr('u');
$cStmt = $pdo->prepare(
    "SELECT c.id, {$cNameExpr} AS name, u.phone AS mobile, c.opening_balance, c.advance_balance
     FROM contacts c
     INNER JOIN users u ON u.id = c.user_id
     WHERE c.user_id = :uid"
);
$cStmt->execute([':uid' => $userId]);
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
         WHERE contact_id IN ({$inPlaceholders})
           AND type = 'sell'
           AND status = 'final'"
    );
    $invAgg->execute($contactIds);
    $aggRow = $invAgg->fetch(PDO::FETCH_ASSOC) ?: ['total_invoices' => 0, 'total_billed' => 0, 'total_investor_savings' => 0];

    $pendStmt = $pdo->prepare(
        "SELECT COUNT(*) FROM transactions
         WHERE contact_id IN ({$inPlaceholders})
           AND type = 'sell'
           AND sub_type = 'online_order'
           AND status = 'draft'"
    );
    $pendStmt->execute($contactIds);
    $pendingOrdersCount = (int) $pendStmt->fetchColumn();

    $retStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(final_total), 0)
         FROM transactions
         WHERE contact_id IN ({$inPlaceholders})
           AND type = 'sell_return'
           AND status = 'final'"
    );
    $retStmt->execute($contactIds);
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
         WHERE (
           (t.contact_id IN ({$inPlaceholders}) AND t.type IN ('sell', 'sell_return') AND t.status = 'final')
           OR (tp.transaction_id IS NULL AND tp.contact_id IN ({$inPlaceholders}) AND tp.is_return = 0
               AND (tp.payment_ref_no IS NULL OR (tp.payment_ref_no NOT LIKE 'ADV-%' AND tp.payment_ref_no NOT LIKE 'PP-%')))
         )"
    );
    $payStmt->execute(array_merge($contactIds, $contactIds));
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
         WHERE t.contact_id IN ({$inPlaceholders})
           AND t.type = 'sell'
           AND (t.status = 'final' OR (t.sub_type = 'online_order' AND t.status = 'draft'))
         ORDER BY t.transaction_date DESC, t.id DESC
         LIMIT 5"
    );
    $recStmt->execute($contactIds);
    $recentInvoices = $recStmt->fetchAll(PDO::FETCH_ASSOC);

    // Monthly spending (last 6 months)
    $monthStmt = $pdo->prepare(
        "SELECT DATE_FORMAT(t.transaction_date, '%Y-%m') AS ym,
                DATE_FORMAT(t.transaction_date, '%b %Y') AS label,
                ROUND(COALESCE(SUM(t.final_total), 0), 2) AS billed,
                ROUND(COALESCE(SUM((SELECT COALESCE(SUM(tp.amount), 0) FROM transaction_payments tp WHERE tp.transaction_id = t.id)), 0), 2) AS paid
         FROM transactions t
         WHERE t.contact_id IN ({$inPlaceholders})
           AND t.type = 'sell'
           AND t.status = 'final'
         GROUP BY ym, label
         ORDER BY ym DESC
         LIMIT 6"
    );
    $monthStmt->execute($contactIds);
    $monthlySpending = array_reverse($monthStmt->fetchAll(PDO::FETCH_ASSOC));

    // Top 5 most purchased products
    $topStmt = $pdo->prepare(
        "SELECT p.id, p.name, p.sku,
                ROUND(SUM(tsl.quantity), 2) AS total_qty,
                ROUND(SUM(tsl.quantity * tsl.unit_price_inc_tax), 2) AS total_amount,
                COUNT(DISTINCT t.id) AS order_count
         FROM transaction_sell_lines tsl
         INNER JOIN transactions t ON t.id = tsl.transaction_id
         INNER JOIN products p ON p.id = tsl.product_id
         WHERE t.contact_id IN ({$inPlaceholders})
           AND t.type = 'sell'
           AND t.status = 'final'
         GROUP BY p.id, p.name, p.sku
         ORDER BY total_amount DESC
         LIMIT 5"
    );
    $topStmt->execute($contactIds);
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

Response::json([
    'roles'            => $authUser['role_names'] ?? [],
    'customer_summary' => $customerSummary,
    'recent_invoices'  => $recentInvoices,
    'monthly_spending' => $monthlySpending,
    'top_products'     => $topProducts,
    'investor_summary' => $investorSummary,
]);

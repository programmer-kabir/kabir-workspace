<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser      = AuthMiddleware::requireAuth('user');
$userId        = (int) $authUser['id'];
$businessId    = (int) ($authUser['business_id'] ?? 1);
$transactionId = (int) ($_GET['id'] ?? 0);

if ($transactionId <= 0) {
    Response::error('Invalid invoice ID.', 422);
}

$pdo = Database::connection();

$offersReady = OfferService::tablesReady($pdo);
$rcReady     = RewardCreditService::tablesReady($pdo);
$offerCols   = ($offersReady ? ', t.coupon_code, t.free_shipping_applied, t.offer_meta_json' : '')
    . ($rcReady ? ', t.reward_credits_earned, t.reward_credits_redeemed, t.reward_credit_discount' : '');
$cNameExpr   = UserModel::nameExpr('cu');
// Enforce ownership via contacts.user_id = :uid
$stmt = $pdo->prepare(
    "SELECT t.id, t.invoice_no, t.transaction_date, t.status AS order_status, t.sub_type,
            t.shipping_status, t.shipping_details, t.total_before_tax,
            t.discount_type, t.discount_amount, t.tax_amount, t.shipping_charges,
            t.investor_discount_percent, t.investor_discount_amount,
            t.final_total, t.payment_status, t.additional_notes{$offerCols},
            {$cNameExpr} AS customer_name, cu.phone AS customer_mobile,
            bl.name AS location_name
     FROM transactions t
     INNER JOIN contacts c ON c.id = t.contact_id
     INNER JOIN users cu ON cu.id = c.user_id
     LEFT JOIN business_locations bl ON bl.id = t.location_id
     WHERE t.id = :tid AND t.business_id = :biz AND c.business_id = :cbiz AND c.user_id = :uid AND t.type = 'sell'
     LIMIT 1"
);
$stmt->execute([':tid' => $transactionId, ':biz' => $businessId, ':cbiz' => $businessId, ':uid' => $userId]);
$invoice = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$invoice) {
    Response::error('Invoice not found.', 404);
}

$linesStmt = $pdo->prepare(
    "SELECT tsl.id, tsl.variation_id, p.name AS product_name, p.sku, v.name AS variation_name,
            tsl.quantity, tsl.quantity_returned,
            tsl.unit_price_before_discount, tsl.line_discount_type, tsl.line_discount_amount,
            tsl.item_tax, tsl.unit_price, tsl.unit_price_inc_tax, tsl.sell_line_note,
            ROUND(tsl.quantity * tsl.unit_price_inc_tax, 2) AS line_total,
            GREATEST(0, tsl.quantity - COALESCE(tsl.quantity_returned, 0)) AS net_quantity,
            ROUND(GREATEST(0, tsl.quantity - COALESCE(tsl.quantity_returned, 0)) * tsl.unit_price_inc_tax, 2) AS net_line_total
     FROM transaction_sell_lines tsl
     INNER JOIN products p ON p.id = tsl.product_id
     LEFT JOIN variations v ON v.id = tsl.variation_id
     WHERE tsl.transaction_id = :tid
     ORDER BY tsl.id ASC"
);
$linesStmt->execute([':tid' => $transactionId]);
$items = $linesStmt->fetchAll(PDO::FETCH_ASSOC);
foreach ($items as &$it) {
    $it['is_free_gift'] = OfferService::isFreeGiftNote($it['sell_line_note'] ?? null);
}
unset($it);

$payStmt = $pdo->prepare(
    "SELECT id, amount, method, paid_on, payment_ref_no, note
     FROM transaction_payments
     WHERE transaction_id = :tid
     ORDER BY paid_on ASC, id ASC"
);
$payStmt->execute([':tid' => $transactionId]);
$payments = $payStmt->fetchAll(PDO::FETCH_ASSOC);

$paidTotal = array_sum(array_map(static fn(array $p): float => (float) $p['amount'], $payments));
$invoice['total_before_tax']          = round((float) $invoice['total_before_tax'], 2);
$invoice['discount_amount']           = round((float) $invoice['discount_amount'], 2);
$invoice['tax_amount']                = round((float) $invoice['tax_amount'], 2);
$invoice['shipping_charges']          = round((float) $invoice['shipping_charges'], 2);
$invoice['investor_discount_percent'] = round((float) ($invoice['investor_discount_percent'] ?? 0), 2);
$invoice['investor_discount_amount']  = round((float) ($invoice['investor_discount_amount'] ?? 0), 2);
$invoice['final_total']               = round((float) $invoice['final_total'], 2);
$invoice['coupon_code']               = $offersReady ? ($invoice['coupon_code'] ?? null) : null;
$invoice['free_shipping_applied']     = $offersReady ? !empty($invoice['free_shipping_applied']) : false;
$invoice['offer_meta']                = ($offersReady && is_string($invoice['offer_meta_json'] ?? null))
    ? (json_decode($invoice['offer_meta_json'], true) ?: null)
    : null;
unset($invoice['offer_meta_json']);
$invoice['reward_credits_earned']           = $rcReady ? round((float) ($invoice['reward_credits_earned'] ?? 0), 2) : 0.0;
$invoice['reward_credits_redeemed']         = $rcReady ? round((float) ($invoice['reward_credits_redeemed'] ?? 0), 2) : 0.0;
$invoice['reward_credit_discount']          = $rcReady ? round((float) ($invoice['reward_credit_discount'] ?? 0), 2) : 0.0;
$invoice['reward_credits_restored']         = 0.0;
$invoice['reward_credit_restored_discount'] = 0.0;
if ($rcReady) {
    $rcRestStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(credits), 0) AS credits, COALESCE(SUM(taka_value), 0) AS taka
         FROM reward_credit_ledger
         WHERE business_id = :biz AND transaction_id = :tid AND entry_type = 'refund_redeem'"
    );
    $rcRestStmt->execute([':biz' => $businessId, ':tid' => $transactionId]);
    $rcRestRow = $rcRestStmt->fetch(PDO::FETCH_ASSOC);
    if ($rcRestRow) {
        $invoice['reward_credits_restored']         = round((float) ($rcRestRow['credits'] ?? 0), 2);
        $invoice['reward_credit_restored_discount'] = round((float) ($rcRestRow['taka'] ?? 0), 2);
    }
}
$invoice['paid_amount']                     = round($paidTotal, 2);
$invoice['due_amount']                = ($invoice['order_status'] ?? '') === 'cancelled'
    ? 0.0
    : max(0.0, round($invoice['final_total'] - $paidTotal, 2));

Response::json([
    'invoice'  => $invoice,
    'items'    => $items,
    'payments' => $payments,
]);

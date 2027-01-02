<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['pos.create', 'sell.create', 'sell.update', 'sell.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();
$locationId = (int) ($input['location_id'] ?? 1);
$contactId  = !empty($input['contact_id']) ? (int) $input['contact_id'] : null;
$couponCode = trim((string) ($input['coupon_code'] ?? ''));
$rcToUse    = max(0.0, (float) ($input['reward_credits_to_use'] ?? 0));
$itemsRaw   = (array) ($input['items'] ?? []);

$userId = null;
if ($contactId && $contactId > 0) {
    $uStmt = $pdo->prepare('SELECT user_id FROM contacts WHERE id = :cid AND business_id = :biz LIMIT 1');
    $uStmt->execute([':cid' => $contactId, ':biz' => $businessId]);
    $foundUid = (int) ($uStmt->fetchColumn() ?: 0);
    if ($foundUid > 0) {
        $userId = $foundUid;
    }
}

$paidLines = [];
foreach ($itemsRaw as $raw) {
    $vid = (int) ($raw['variation_id'] ?? 0);
    $qty = (float) ($raw['quantity'] ?? 0);
    if ($vid <= 0 || !is_finite($qty) || $qty <= 0) {
        continue;
    }
    $line = [
        'variation_id' => $vid,
        'quantity'     => $qty,
    ];
    if (isset($raw['unit_price']) && is_numeric($raw['unit_price'])) {
        $line['unit_price'] = max(0.0, round((float) $raw['unit_price'], 2));
    }
    $paidLines[] = $line;
}

$eval = OfferService::evaluateOrderOffers(
    $pdo,
    $businessId,
    $locationId,
    $userId,
    $contactId,
    $paidLines,
    $couponCode !== '' ? $couponCode : null,
    false,
    false,
    null
);

$rcElig    = RewardCreditService::getEligibility($pdo, $businessId, $contactId);
$rcApplied = ['credits' => 0.0, 'taka' => 0.0, 'error' => null];
if ($rcElig['eligible'] && $rcToUse > 0) {
    $rcApplied = RewardCreditService::computeRedemption(
        $rcToUse,
        (float) $rcElig['balance'],
        (float) $eval['net_before_tax_inv'],
        $rcElig['settings'],
        $eval['applied_coupon'] !== null
    );
}

Response::json([
    'tables_ready'          => $eval['tables_ready'],
    'subtotal'              => $eval['subtotal'],
    'free_lines'            => $eval['free_lines'],
    'applied_bxgy'          => $eval['applied_bxgy'],
    'applied_coupon'        => $eval['applied_coupon'],
    'coupon_discount'       => $eval['coupon_discount'],
    'coupon_error'          => $eval['coupon_error'],
    'free_shipping_applied' => $eval['free_shipping_applied'],
    'warnings'              => $eval['warnings'],
    'reward_credit'         => [
        'eligible'           => $rcElig['eligible'],
        'reason'             => $rcElig['reason'],
        'balance'            => $rcElig['balance'],
        'taka_value'         => $rcElig['taka_value'],
        'min_redeem_credits' => (float) ($rcElig['settings']['min_redeem_credits'] ?? 1),
        'credit_value_taka'  => (float) ($rcElig['settings']['credit_value_taka'] ?? 1),
        'max_redeem_percent' => (float) ($rcElig['settings']['max_redeem_percent'] ?? 100),
        'credits_applied'    => $rcApplied['credits'],
        'discount_amount'    => $rcApplied['taka'],
        'error'              => $rcApplied['error'],
    ],
]);

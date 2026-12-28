<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('user');
$userId     = (int) $authUser['id'];
$businessId = (int) ($authUser['business_id'] ?? 1);
$input      = Response::requestJson();
$items      = $input['items'] ?? [];
$couponCode = trim((string) ($input['coupon_code'] ?? ''));
$rcToUse    = max(0.0, (float) ($input['reward_credits_to_use'] ?? 0));

$pdo = Database::connection();

$locStmt = $pdo->prepare('SELECT id FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC LIMIT 1');
$locStmt->execute([':biz' => $businessId]);
$locationId = (int) ($locStmt->fetchColumn() ?: 1);

$cStmt = $pdo->prepare('SELECT id FROM contacts WHERE business_id = :biz AND user_id = :uid LIMIT 1');
$cStmt->execute([':biz' => $businessId, ':uid' => $userId]);
$contactId = (int) ($cStmt->fetchColumn() ?: 0) ?: null;

$paidLines = [];
if (is_array($items)) {
    foreach ($items as $raw) {
        $vid = (int) ($raw['variation_id'] ?? 0);
        $qty = (float) ($raw['quantity'] ?? 0);
        if ($vid <= 0 || !is_finite($qty) || $qty <= 0) {
            continue;
        }
        $paidLines[] = [
            'variation_id' => $vid,
            'quantity'     => $qty,
        ];
    }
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
    true,
    null
);

$isInvestor = SalesService::isApprovedInvestorUser($pdo, $userId);
$invDiscPct = $isInvestor ? SalesService::INVESTOR_DISCOUNT_PERCENT : 0.0;
$invDiscAmt = $isInvestor ? round($eval['net_before_tax_inv'] * ($invDiscPct / 100.0), 2) : 0.0;
$payableBeforeCredit = max(0.0, round($eval['net_before_tax_inv'] - $invDiscAmt + $eval['shipping_charges'], 2));

$rcElig    = RewardCreditService::getEligibility($pdo, $businessId, $contactId);
$rcApplied = ['credits' => 0.0, 'taka' => 0.0, 'error' => null];
if ($rcElig['eligible'] && $rcToUse > 0) {
    $rcApplied = RewardCreditService::computeRedemption(
        $rcToUse,
        (float) $rcElig['balance'],
        $payableBeforeCredit,
        $rcElig['settings'],
        $eval['applied_coupon'] !== null
    );
}
$finalTotal = (float) ceil(max(0.0, round($payableBeforeCredit - (float) $rcApplied['taka'], 2)));

$earnEstimate = 0.0;
if ($rcElig['eligible']) {
    $earnShip = !empty($rcElig['settings']['exclude_delivery_from_earn']) ? 0.0 : (float) $eval['shipping_charges'];
    $earnBase = max(0.0, round($eval['net_before_tax_inv'] - $invDiscAmt - (float) $rcApplied['taka'] + $earnShip, 2));
    $earnEstimate = RewardCreditService::calculateEarnCredits($earnBase, $rcElig['settings']);
}

Response::json([
    'tables_ready'              => $eval['tables_ready'],
    'subtotal'                  => $eval['subtotal'],
    'free_lines'                => $eval['free_lines'],
    'applied_bxgy'              => $eval['applied_bxgy'],
    'applied_coupon'            => $eval['applied_coupon'],
    'coupon_discount'           => $eval['coupon_discount'],
    'coupon_error'              => $eval['coupon_error'],
    'base_delivery_charge'      => $eval['base_delivery_charge'],
    'shipping_charges'          => $eval['shipping_charges'],
    'free_shipping_applied'     => $eval['free_shipping_applied'],
    'free_threshold_active'     => $eval['free_threshold_active'],
    'free_delivery_min'         => $eval['free_delivery_min'],
    'amount_to_free_delivery'   => $eval['amount_to_free_delivery'],
    'investor_discount_percent' => $invDiscPct,
    'investor_discount_amount'  => $invDiscAmt,
    'final_total'               => $finalTotal,
    'warnings'                  => $eval['warnings'],
    'reward_credit'             => [
        'eligible'             => $rcElig['eligible'],
        'balance'              => $rcElig['balance'],
        'taka_value'           => $rcElig['taka_value'],
        'min_redeem_credits'   => (float) ($rcElig['settings']['min_redeem_credits'] ?? 1),
        'credit_value_taka'    => (float) ($rcElig['settings']['credit_value_taka'] ?? 1),
        'max_redeem_percent'   => (float) ($rcElig['settings']['max_redeem_percent'] ?? 100),
        'allow_stack_coupon'   => (bool) ($rcElig['settings']['allow_stack_with_coupon'] ?? true),
        'credits_applied'      => $rcApplied['credits'],
        'discount_amount'      => $rcApplied['taka'],
        'error'                => $rcApplied['error'],
        'estimated_earn'       => $earnEstimate,
    ],
    'delivery_offer'            => [
        'default_delivery_charge'      => $eval['delivery_settings']['default_delivery_charge'],
        'free_delivery_enabled'        => $eval['free_threshold_active'],
        'free_delivery_min_amount'     => $eval['delivery_settings']['free_delivery_min_amount'],
        'allow_coupon_stack_with_bxgy' => $eval['delivery_settings']['allow_coupon_stack_with_bxgy'],
        'promo_banner_bn'              => $eval['delivery_settings']['promo_banner_bn'],
        'promo_banner_en'              => $eval['delivery_settings']['promo_banner_en'],
    ],
]);

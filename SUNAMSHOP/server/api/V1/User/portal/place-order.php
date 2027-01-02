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
$note       = trim((string) ($input['note'] ?? ''));
$address    = trim((string) ($input['delivery_address'] ?? ''));
$rawMethod  = strtolower(trim((string) ($input['payment_method'] ?? 'cash')));
$payMethod  = in_array($rawMethod, ['cash', 'bkash', 'nagad', 'bank_transfer'], true) ? $rawMethod : 'cash';
$payRef     = trim((string) ($input['payment_ref'] ?? ''));
$couponCode = trim((string) ($input['coupon_code'] ?? ''));
$rcToUse    = max(0.0, (float) ($input['reward_credits_to_use'] ?? 0));

if (!is_array($items) || empty($items)) {
    Response::error('Please add at least one product to your order.', 422);
}

$pdo = Database::connection();

$locStmt = $pdo->prepare('SELECT id FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC LIMIT 1');
$locStmt->execute([':biz' => $businessId]);
$locationId = (int) ($locStmt->fetchColumn() ?: 1);

// Ensure user has a linked contact record (auto-create one if needed)
$nameParts   = array_filter([
    trim((string) ($authUser['prefix'] ?? '')),
    trim((string) ($authUser['first_name'] ?? '')),
    trim((string) ($authUser['middle_name'] ?? '')),
    trim((string) ($authUser['last_name'] ?? '')),
], static fn(string $s): bool => $s !== '');
$contactName = !empty($nameParts) ? implode(' ', $nameParts) : (string) $authUser['username'];
$contactId   = UserModel::ensureCustomerContact($pdo, $userId, [
    'business_id' => $businessId,
    'address'     => $address,
]);

$result = Database::transaction(function (PDO $db) use (
    $businessId,
    $locationId,
    $contactId,
    $contactName,
    $userId,
    $items,
    $note,
    $address,
    $payMethod,
    $payRef,
    $couponCode,
    $rcToUse
): array {
    $totalBeforeTax = 0.0;
    $resolvedLines  = [];

    $varStmt = $db->prepare(
        "SELECT v.id AS variation_id, v.product_id, v.sell_price_inc_tax, p.name, p.type AS product_type, p.enable_stock,
                CASE
                  WHEN p.type = 'combo' AND EXISTS (
                    SELECT 1 FROM combo_product_items ci0 WHERE ci0.business_id = p.business_id AND ci0.product_id = p.id
                  ) THEN COALESCE((
                    SELECT MIN(FLOOR(COALESCE(vld_c.qty_available, 0) / GREATEST(0.0001, ci.quantity)))
                    FROM combo_product_items ci
                    INNER JOIN products pc ON pc.id = ci.component_product_id AND pc.business_id = p.business_id
                    LEFT JOIN variation_location_details vld_c ON vld_c.variation_id = ci.component_variation_id AND vld_c.location_id = :loc_combo
                    WHERE ci.business_id = p.business_id AND ci.product_id = p.id AND pc.enable_stock = 1
                  ), 999999)
                  ELSE COALESCE(vld.qty_available, 0)
                END AS qty_available
         FROM variations v
         INNER JOIN products p ON p.id = v.product_id
         LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :loc
         WHERE v.id = :vid AND p.business_id = :biz AND p.is_inactive = 0 AND p.not_for_selling = 0
         LIMIT 1"
    );

    // Aggregate duplicate variation_ids first so stock check cannot be bypassed via split lines
    $qtyByVariation = [];
    foreach ($items as $raw) {
        $vid = (int) ($raw['variation_id'] ?? 0);
        $qty = (float) ($raw['quantity'] ?? 0);
        if ($vid <= 0 || !is_finite($qty) || $qty <= 0) {
            continue;
        }
        $qtyByVariation[$vid] = ($qtyByVariation[$vid] ?? 0.0) + $qty;
    }

    foreach ($qtyByVariation as $vid => $qty) {
        $varStmt->execute([':loc' => $locationId, ':loc_combo' => $locationId, ':vid' => $vid, ':biz' => $businessId]);
        $prod = $varStmt->fetch(PDO::FETCH_ASSOC);
        if (!$prod) {
            throw new RuntimeException('Selected product not found.');
        }

        if ((int) $prod['enable_stock'] === 1 && (float) $prod['qty_available'] < $qty) {
            throw new RuntimeException("Insufficient stock for {$prod['name']} (Available: {$prod['qty_available']}).");
        }

        $unitPrice = round((float) $prod['sell_price_inc_tax'], 2);
        $lineTotal = round($unitPrice * $qty, 2);
        $totalBeforeTax += $lineTotal;

        $resolvedLines[] = [
            'product_id'   => (int) $prod['product_id'],
            'variation_id' => $vid,
            'quantity'     => $qty,
            'unit_price'   => $unitPrice,
            'enable_stock' => (int) $prod['enable_stock'],
        ];
    }

    if (empty($resolvedLines)) {
        throw new RuntimeException('No valid order items provided.');
    }

    // Authoritative server-side evaluation of BXGY, Coupon (FOR UPDATE locked), and Free Delivery
    $offerEval = OfferService::evaluateOrderOffers(
        $db,
        $businessId,
        $locationId,
        $userId,
        $contactId,
        $resolvedLines,
        $couponCode !== '' ? $couponCode : null,
        true,
        true,
        null
    );

    $invoiceNo       = SalesService::nextInvoiceNo($db, $businessId, $locationId);
    $now             = date('Y-m-d H:i:s');
    $subtotal        = round((float) $offerEval['subtotal'], 2);
    $couponDiscount  = round((float) $offerEval['coupon_discount'], 2);
    $appliedCoupon   = $offerEval['applied_coupon'];
    $freeLines       = $offerEval['free_lines'];
    $shippingCharges = round((float) $offerEval['shipping_charges'], 2);
    $freeShipping    = !empty($offerEval['free_shipping_applied']) ? 1 : 0;
    $netAfterCoupon  = max(0.0, round($subtotal - $couponDiscount, 2));

    $isInvestor = SalesService::isApprovedInvestorUser($db, $userId);
    $invDiscPct = $isInvestor ? SalesService::INVESTOR_DISCOUNT_PERCENT : 0.0;
    $invDiscAmt = $isInvestor ? round($netAfterCoupon * ($invDiscPct / 100.0), 2) : 0.0;
    $payableBeforeCredit = max(0.0, round($netAfterCoupon - $invDiscAmt + $shippingCharges, 2));

    // Customer-Only Reward Credit redemption (FOR UPDATE locked inside transaction)
    $rcReady        = RewardCreditService::tablesReady($db);
    $rcRedeemed     = 0.0;
    $rcDiscountTaka = 0.0;
    if ($rcReady && $rcToUse > 0) {
        RewardCreditService::expireStaleCredits($db, $businessId, $contactId);
        $rcElig = RewardCreditService::getEligibility($db, $businessId, $contactId);
        if (!$rcElig['eligible']) {
            throw new RuntimeException('Reward credits are not available for this account.');
        }
        $rcCalc = RewardCreditService::computeRedemption(
            $rcToUse,
            (float) $rcElig['balance'],
            $payableBeforeCredit,
            $rcElig['settings'],
            $appliedCoupon !== null
        );
        if ($rcCalc['error'] !== null) {
            throw new RuntimeException($rcCalc['error']);
        }
        $rcRedeemed     = (float) $rcCalc['credits'];
        $rcDiscountTaka = (float) $rcCalc['taka'];
    }

    $finalTotal = (float) ceil(max(0.0, round($payableBeforeCredit - $rcDiscountTaka, 2)));

    $metaTag      = '[Payment: ' . $payMethod . ($payRef !== '' ? ' | Ref: ' . $payRef : '') . ']';
    $combinedNote = trim($metaTag . ($note !== '' ? ' ' . $note : ' Placed via User Portal'));

    if (!empty($offerEval['tables_ready'])) {
        $txStmt = $db->prepare(
            "INSERT INTO transactions (
                business_id, location_id, type, sub_type, status, payment_status, shipping_status,
                contact_id, invoice_no, transaction_date,
                total_before_tax, tax_amount, discount_type, discount_amount,
                coupon_id, coupon_code, shipping_charges, free_shipping_applied, offer_meta_json,
                investor_discount_percent, investor_discount_amount, final_total,
                shipping_details, delivered_to, additional_notes,
                is_direct_sale, created_by, created_at
            ) VALUES (
                :biz, :loc, 'sell', 'online_order', 'draft', 'due', 'ordered',
                :cid, :inv, :tdate1,
                :tot1, 0, 'fixed', :coup_amt,
                :coup_id, :coup_code, :ship, :free_ship, :offer_meta,
                :inv_pct, :inv_amt, :tot2,
                :sdet, :dto, :notes,
                1, :uid, :tdate2
            )"
        );
        $txStmt->execute([
            ':biz'        => $businessId,
            ':loc'        => $locationId,
            ':cid'        => $contactId,
            ':inv'        => $invoiceNo,
            ':tdate1'     => $now,
            ':tot1'       => $subtotal,
            ':coup_amt'   => $couponDiscount,
            ':coup_id'    => $appliedCoupon ? (int) $appliedCoupon['id'] : null,
            ':coup_code'  => $appliedCoupon ? (string) $appliedCoupon['code'] : null,
            ':ship'       => $shippingCharges,
            ':free_ship'  => $freeShipping,
            ':offer_meta' => json_encode($offerEval['offer_meta'], JSON_UNESCAPED_UNICODE),
            ':inv_pct'    => $invDiscPct,
            ':inv_amt'    => $invDiscAmt,
            ':tot2'       => $finalTotal,
            ':sdet'       => $address !== '' ? $address : null,
            ':dto'        => $contactName,
            ':notes'      => $combinedNote,
            ':uid'        => $userId,
            ':tdate2'     => $now,
        ]);
    } else {
        $txStmt = $db->prepare(
            "INSERT INTO transactions (
                business_id, location_id, type, sub_type, status, payment_status, shipping_status,
                contact_id, invoice_no, transaction_date,
                total_before_tax, tax_amount, shipping_charges,
                investor_discount_percent, investor_discount_amount, final_total,
                shipping_details, delivered_to, additional_notes,
                is_direct_sale, created_by, created_at
            ) VALUES (
                :biz, :loc, 'sell', 'online_order', 'draft', 'due', 'ordered',
                :cid, :inv, :tdate1,
                :tot1, 0, :ship,
                :inv_pct, :inv_amt, :tot2,
                :sdet, :dto, :notes,
                1, :uid, :tdate2
            )"
        );
        $txStmt->execute([
            ':biz'     => $businessId,
            ':loc'     => $locationId,
            ':cid'     => $contactId,
            ':inv'     => $invoiceNo,
            ':tdate1'  => $now,
            ':tot1'    => $subtotal,
            ':ship'    => $shippingCharges,
            ':inv_pct' => $invDiscPct,
            ':inv_amt' => $invDiscAmt,
            ':tot2'    => $finalTotal,
            ':sdet'    => $address !== '' ? $address : null,
            ':dto'     => $contactName,
            ':notes'   => $combinedNote,
            ':uid'     => $userId,
            ':tdate2'  => $now,
        ]);
    }
    $txId = (int) $db->lastInsertId();

    $lineStmt = $db->prepare(
        "INSERT INTO transaction_sell_lines (
            transaction_id, product_id, variation_id, quantity,
            unit_price_before_discount, unit_price, unit_price_inc_tax, sell_line_note
        ) VALUES (:tid, :pid, :vid, :qty, :up1, :up2, :up3, :note)"
    );

    foreach ($resolvedLines as $line) {
        $lineStmt->execute([
            ':tid'  => $txId,
            ':pid'  => $line['product_id'],
            ':vid'  => $line['variation_id'],
            ':qty'  => $line['quantity'],
            ':up1'  => $line['unit_price'],
            ':up2'  => $line['unit_price'],
            ':up3'  => $line['unit_price'],
            ':note' => null,
        ]);
    }

    // Persist BXGY free gift lines at ৳0 (keeps actual price in unit_price_before_discount)
    foreach ($freeLines as $fLine) {
        $lineStmt->execute([
            ':tid'  => $txId,
            ':pid'  => (int) $fLine['product_id'],
            ':vid'  => (int) $fLine['variation_id'],
            ':qty'  => (float) $fLine['quantity'],
            ':up1'  => (float) $fLine['unit_price_before_discount'],
            ':up2'  => 0.0,
            ':up3'  => 0.0,
            ':note' => (string) $fLine['sell_line_note'],
        ]);
    }

    if ($appliedCoupon && !empty($offerEval['tables_ready'])) {
        OfferService::reserveCouponRedemption(
            $db,
            $businessId,
            $appliedCoupon,
            $txId,
            $userId,
            $contactId,
            $freeShipping === 1,
            'reserved'
        );
    }

    if ($rcReady && $rcRedeemed > 0) {
        $deduct = RewardCreditService::applyLedgerEntry(
            $db,
            $businessId,
            $contactId,
            'redeem',
            -$rcRedeemed,
            $rcDiscountTaka,
            $txId,
            "redeem:tx:{$txId}",
            "Used on online order #{$invoiceNo}",
            $userId,
            null
        );
        if (!$deduct) {
            throw new RuntimeException('Insufficient reward credits to complete this order.');
        }
        $db->prepare(
            'UPDATE transactions SET reward_credits_redeemed = :rc, reward_credit_discount = :rd WHERE id = :id'
        )->execute([
            ':rc' => $rcRedeemed,
            ':rd' => $rcDiscountTaka,
            ':id' => $txId,
        ]);
    }

    // Auto-clear server-side cart for this customer after order succeeds
    try {
        $hasCartTbl = (bool) $db->query("SHOW TABLES LIKE 'user_carts'")->fetchColumn();
        if ($hasCartTbl) {
            $db->prepare('DELETE FROM user_carts WHERE business_id = :biz AND user_id = :uid')
               ->execute([':biz' => $businessId, ':uid' => $userId]);
        }
    } catch (Throwable) {
        // Non-blocking cleanup
    }

    return [
        'transaction_id'            => $txId,
        'invoice_no'                => $invoiceNo,
        'total_before_tax'          => $subtotal,
        'coupon_code'               => $appliedCoupon ? (string) $appliedCoupon['code'] : null,
        'discount_amount'           => $couponDiscount,
        'shipping_charges'          => $shippingCharges,
        'free_shipping_applied'     => $freeShipping === 1,
        'free_gifts_count'          => count($freeLines),
        'reward_credits_redeemed'   => $rcRedeemed,
        'reward_credit_discount'    => $rcDiscountTaka,
        'investor_discount_percent' => $invDiscPct,
        'investor_discount_amount'  => $invDiscAmt,
        'final_total'               => $finalTotal,
        'item_count'                => count($resolvedLines),
    ];
});

if (class_exists('NotificationService')) {
    $custName = trim((string) ($authUser['name'] ?? $authUser['first_name'] ?? 'Customer'));
    $custMob  = trim((string) ($authUser['phone'] ?? $authUser['mobile'] ?? ''));
    $itemCnt  = (int) ($result['item_count'] ?? 0);
    $payLabel = ucfirst(str_replace('_', ' ', $payMethod !== '' ? $payMethod : 'cash'));
    $amtStr   = number_format((float) $result['final_total'], 0);
    $whoStr   = $custMob !== '' ? "{$custName} ({$custMob})" : $custName;

    NotificationService::send(
        $pdo,
        $businessId,
        'admin',
        null,
        'order',
        "নতুন অনলাইন অর্ডার #{$result['invoice_no']} · ৳{$amtStr}",
        "New Online Order #{$result['invoice_no']} · ৳{$amtStr}",
        "{$whoStr} · {$itemCnt}টি পণ্য · {$payLabel}",
        "{$whoStr} · {$itemCnt} items · {$payLabel}",
        '/online-orders'
    );
}

Response::json([
    'message' => 'Order placed successfully!',
    'order'   => $result,
], 201);

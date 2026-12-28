<?php

declare(strict_types=1);

/**
 * Single Source of Truth for SunamShop Promotions:
 *  - Coupon / Promo Codes (percentage w/ optional cap, fixed, free_shipping)
 *  - Buy X Get Y (same_item or specific_variation; combo- & stock-safe)
 *  - Free Delivery Threshold & Default Delivery Charge (stored in business_settings.delivery_offer)
 *
 * All calculations run server-side using Asia/Dhaka time (matching Database SET time_zone='+06:00').
 */
final class OfferService
{
    public const FREE_LINE_PREFIX = '[FREE:BXGY#';

    private static ?bool $tablesReadyCache = null;

    public static function isFreeGiftNote(?string $note): bool
    {
        return is_string($note) && str_starts_with(trim($note), self::FREE_LINE_PREFIX);
    }

    public static function buildFreeGiftNote(int $offerId, string $offerName): string
    {
        $clean = trim($offerName);
        return self::FREE_LINE_PREFIX . $offerId . '] ' . ($clean !== '' ? $clean : 'Free Gift');
    }

    public static function normalizeCouponCode(string $raw): string
    {
        $code = strtoupper(trim($raw));
        return preg_replace('/\s+/', '', $code) ?? $code;
    }

    public static function normalizeDateTime(mixed $value): ?string
    {
        if (!is_string($value)) {
            return null;
        }
        $clean = trim(str_replace('T', ' ', $value));
        if ($clean === '') {
            return null;
        }
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $clean)) {
            return $clean . ' 00:00:00';
        }
        if (preg_match('/^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}$/', $clean)) {
            return $clean . ':00';
        }
        $ts = strtotime($clean);
        return $ts === false ? null : date('Y-m-d H:i:s', $ts);
    }

    public static function isWithinWindow(?string $startsAt, ?string $endsAt, ?int $nowTs = null): bool
    {
        $now = $nowTs ?? time();
        if ($startsAt !== null && trim($startsAt) !== '') {
            $sTs = strtotime($startsAt);
            if ($sTs !== false && $now < $sTs) {
                return false;
            }
        }
        if ($endsAt !== null && trim($endsAt) !== '') {
            $eTs = strtotime($endsAt);
            if ($eTs !== false && $now > $eTs) {
                return false;
            }
        }
        return true;
    }

    /**
     * Checks whether Phase 7 offer tables + transaction columns exist.
     * Prevents HTTP 500 crashes if Hostinger PHP is uploaded before running phase7_offers.sql.
     */
    public static function tablesReady(PDO $db): bool
    {
        if (self::$tablesReadyCache !== null) {
            return self::$tablesReadyCache;
        }
        try {
            $db->query('SELECT 1 FROM coupons LIMIT 1');
            $db->query('SELECT 1 FROM coupon_redemptions LIMIT 1');
            $db->query('SELECT 1 FROM bxgy_offers LIMIT 1');
            $db->query('SELECT coupon_id, coupon_code, free_shipping_applied, offer_meta_json FROM transactions LIMIT 1');
            self::$tablesReadyCache = true;
        } catch (PDOException $e) {
            $code = (string) ($e->getCode() ?? '');
            $msg  = $e->getMessage();
            if ($code === '42S02' || $code === '42S22' || str_contains($msg, "doesn't exist") || str_contains($msg, 'Unknown column')) {
                self::$tablesReadyCache = false;
            } else {
                throw $e;
            }
        }
        return self::$tablesReadyCache;
    }

    public static function defaultDeliverySettings(): array
    {
        return [
            'default_delivery_charge'      => 0.0,
            'free_delivery_enabled'        => false,
            'free_delivery_min_amount'     => 1000.0,
            'free_delivery_starts_at'      => null,
            'free_delivery_ends_at'        => null,
            'allow_coupon_stack_with_bxgy' => true,
            'promo_banner_bn'              => '৳ ১,০০০+ অর্ডারে সম্পূর্ণ ফ্রি ডেলিভারি!',
            'promo_banner_en'              => 'Free delivery on orders of ৳ 1,000+!',
        ];
    }

    public static function getDeliveryOfferSettings(PDO $db, int $businessId): array
    {
        $defaults = self::defaultDeliverySettings();
        try {
            $stmt = $db->prepare(
                "SELECT settings_json FROM business_settings
                 WHERE business_id = :biz AND setting_group = 'delivery_offer'
                 LIMIT 1"
            );
            $stmt->execute([':biz' => $businessId]);
            $raw = $stmt->fetchColumn();
            if (!is_string($raw) || $raw === '') {
                return $defaults;
            }
            $decoded = json_decode($raw, true);
            if (!is_array($decoded)) {
                return $defaults;
            }
            return [
                'default_delivery_charge'      => max(0.0, round((float) ($decoded['default_delivery_charge'] ?? $defaults['default_delivery_charge']), 2)),
                'free_delivery_enabled'        => !empty($decoded['free_delivery_enabled']),
                'free_delivery_min_amount'     => max(0.0, round((float) ($decoded['free_delivery_min_amount'] ?? $defaults['free_delivery_min_amount']), 2)),
                'free_delivery_starts_at'      => self::normalizeDateTime($decoded['free_delivery_starts_at'] ?? null),
                'free_delivery_ends_at'        => self::normalizeDateTime($decoded['free_delivery_ends_at'] ?? null),
                'allow_coupon_stack_with_bxgy' => array_key_exists('allow_coupon_stack_with_bxgy', $decoded)
                    ? !empty($decoded['allow_coupon_stack_with_bxgy'])
                    : true,
                'promo_banner_bn'              => trim((string) ($decoded['promo_banner_bn'] ?? $defaults['promo_banner_bn'])),
                'promo_banner_en'              => trim((string) ($decoded['promo_banner_en'] ?? $defaults['promo_banner_en'])),
            ];
        } catch (Throwable) {
            return $defaults;
        }
    }

    public static function saveDeliveryOfferSettings(PDO $db, int $businessId, array $input): array
    {
        $clean = [
            'default_delivery_charge'      => max(0.0, round((float) ($input['default_delivery_charge'] ?? 0), 2)),
            'free_delivery_enabled'        => !empty($input['free_delivery_enabled']),
            'free_delivery_min_amount'     => max(0.0, round((float) ($input['free_delivery_min_amount'] ?? 0), 2)),
            'free_delivery_starts_at'      => self::normalizeDateTime($input['free_delivery_starts_at'] ?? null),
            'free_delivery_ends_at'        => self::normalizeDateTime($input['free_delivery_ends_at'] ?? null),
            'allow_coupon_stack_with_bxgy' => array_key_exists('allow_coupon_stack_with_bxgy', $input)
                ? !empty($input['allow_coupon_stack_with_bxgy'])
                : true,
            'promo_banner_bn'              => trim((string) ($input['promo_banner_bn'] ?? '')),
            'promo_banner_en'              => trim((string) ($input['promo_banner_en'] ?? '')),
        ];
        $json = json_encode($clean, JSON_UNESCAPED_UNICODE);

        $chk = $db->prepare(
            "SELECT id FROM business_settings WHERE business_id = :biz AND setting_group = 'delivery_offer' LIMIT 1"
        );
        $chk->execute([':biz' => $businessId]);
        $existingId = $chk->fetchColumn();

        if ($existingId) {
            $db->prepare(
                "UPDATE business_settings SET settings_json = :json WHERE id = :id"
            )->execute([':json' => $json, ':id' => (int) $existingId]);
        } else {
            $db->prepare(
                "INSERT INTO business_settings (business_id, setting_group, settings_json)
                 VALUES (:biz, 'delivery_offer', :json)"
            )->execute([':biz' => $businessId, ':json' => $json]);
        }

        return $clean;
    }

    /**
     * Loads active BXGY rules for storefront/POS badges.
     */
    public static function listActiveBxgy(PDO $db, int $businessId): array
    {
        if (!self::tablesReady($db)) {
            return [];
        }
        $stmt = $db->prepare(
            "SELECT b.*,
                    gp.name AS get_product_name, gp.sku AS get_product_sku,
                    gv.name AS get_variation_name, gv.sell_price_inc_tax AS get_variation_price
             FROM bxgy_offers b
             LEFT JOIN products gp ON gp.id = b.get_product_id
             LEFT JOIN variations gv ON gv.id = b.get_variation_id
             WHERE b.business_id = :biz AND b.is_active = 1
             ORDER BY b.priority DESC, b.id ASC"
        );
        $stmt->execute([':biz' => $businessId]);
        $now = time();
        $out = [];
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
            if (!self::isWithinWindow($row['starts_at'] ?? null, $row['ends_at'] ?? null, $now)) {
                continue;
            }
            $row['id']                     = (int) $row['id'];
            $row['buy_target_id']          = (int) $row['buy_target_id'];
            $row['buy_qty']                = (float) $row['buy_qty'];
            $row['get_product_id']         = $row['get_product_id'] !== null ? (int) $row['get_product_id'] : null;
            $row['get_variation_id']       = $row['get_variation_id'] !== null ? (int) $row['get_variation_id'] : null;
            $row['get_qty']                = (float) $row['get_qty'];
            $row['max_gift_qty_per_order'] = $row['max_gift_qty_per_order'] !== null ? (float) $row['max_gift_qty_per_order'] : null;
            $row['priority']               = (int) $row['priority'];
            $out[] = $row;
        }
        return $out;
    }

    /**
     * Returns highest-priority BXGY badge matching a product/variation/category.
     */
    public static function matchBxgyBadge(array $activeBxgy, int $productId, int $variationId, ?int $categoryId, ?int $subCategoryId): ?array
    {
        foreach ($activeBxgy as $rule) {
            $scope  = (string) $rule['buy_scope'];
            $target = (int) $rule['buy_target_id'];
            $matched = ($scope === 'variation' && $target === $variationId)
                || ($scope === 'product' && $target === $productId)
                || ($scope === 'category' && (($categoryId !== null && $target === $categoryId) || ($subCategoryId !== null && $target === $subCategoryId)));
            if (!$matched) {
                continue;
            }
            $bQty = rtrim(rtrim(number_format((float) $rule['buy_qty'], 2, '.', ''), '0'), '.');
            $gQty = rtrim(rtrim(number_format((float) $rule['get_qty'], 2, '.', ''), '0'), '.');
            return [
                'id'       => (int) $rule['id'],
                'buy_qty'  => (float) $rule['buy_qty'],
                'get_qty'  => (float) $rule['get_qty'],
                'get_mode' => (string) $rule['get_mode'],
                'name_bn'  => (string) $rule['name_bn'],
                'name_en'  => (string) ($rule['name_en'] ?: $rule['name_bn']),
                'label_bn' => $rule['get_mode'] === 'same_item'
                    ? "{$bQty}টি কিনলে {$gQty}টি ফ্রি"
                    : "{$bQty}টি কিনলে ফ্রি গিফট",
                'label_en' => $rule['get_mode'] === 'same_item'
                    ? "Buy {$bQty} Get {$gQty} Free"
                    : "Buy {$bQty} Get Gift Free",
            ];
        }
        return null;
    }

    /**
     * Combo-aware snapshot for any variation_id in a business + location.
     */
    public static function loadVariationSnapshot(PDO $db, int $businessId, int $locationId, int $variationId): ?array
    {
        $stmt = $db->prepare(
            "SELECT v.id AS variation_id, v.product_id, v.name AS variation_name, v.sell_price_inc_tax,
                    p.name, p.name_en, p.sku, p.type AS product_type, p.enable_stock,
                    p.category_id, p.sub_category_id, u.short_name AS unit_name,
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
             LEFT JOIN units u ON u.id = p.unit_id
             LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :loc
             WHERE v.id = :vid AND p.business_id = :biz AND p.is_inactive = 0
             LIMIT 1"
        );
        $stmt->execute([
            ':loc_combo' => $locationId,
            ':loc'       => $locationId,
            ':vid'       => $variationId,
            ':biz'       => $businessId,
        ]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            return null;
        }
        $row['variation_id']       = (int) $row['variation_id'];
        $row['product_id']         = (int) $row['product_id'];
        $row['category_id']        = $row['category_id'] !== null ? (int) $row['category_id'] : null;
        $row['sub_category_id']    = $row['sub_category_id'] !== null ? (int) $row['sub_category_id'] : null;
        $row['sell_price_inc_tax'] = round((float) $row['sell_price_inc_tax'], 2);
        $row['enable_stock']       = (int) $row['enable_stock'];
        $row['qty_available']      = (float) $row['qty_available'];
        return $row;
    }

    /**
     * Authoritative 6-step offer evaluation used by BOTH preview & checkout.
     *
     * @param array<int, array<string, mixed>> $paidLines Each line must include:
     *        product_id, variation_id, quantity, unit_price (effective paid unit price),
     *        category_id?, sub_category_id?, enable_stock?, qty_available?, name?, sku?
     * @throws RuntimeException when $lockCoupon = true and a supplied coupon code is invalid
     */
    public static function evaluateOrderOffers(
        PDO $db,
        int $businessId,
        int $locationId,
        ?int $userId,
        ?int $contactId,
        array $paidLines,
        ?string $rawCouponCode = null,
        bool $lockCoupon = false,
        bool $applyDeliveryRules = true,
        ?float $overrideDeliveryCharge = null
    ): array {
        $deliverySettings = self::getDeliveryOfferSettings($db, $businessId);
        $ready            = self::tablesReady($db);
        $warnings         = [];

        // 1. Paid subtotal & paid qty per variation (anti-split-line bypass)
        $subtotal           = 0.0;
        $paidQtyByVariation = [];
        $enrichedPaid       = [];
        $snapshotCache      = [];

        foreach ($paidLines as $line) {
            $vid = (int) ($line['variation_id'] ?? 0);
            $qty = (float) ($line['quantity'] ?? 0);
            if ($vid <= 0 || $qty <= 0) {
                continue;
            }
            if (!isset($snapshotCache[$vid])) {
                $snapshotCache[$vid] = self::loadVariationSnapshot($db, $businessId, $locationId, $vid);
            }
            $snap = $snapshotCache[$vid];
            if (!$snap) {
                continue;
            }
            $unitPrice = array_key_exists('unit_price', $line)
                ? round(max(0.0, (float) $line['unit_price']), 2)
                : $snap['sell_price_inc_tax'];
            $subtotal += round($unitPrice * $qty, 2);
            $paidQtyByVariation[$vid] = ($paidQtyByVariation[$vid] ?? 0.0) + $qty;
            $enrichedPaid[] = [
                'product_id'      => $snap['product_id'],
                'variation_id'    => $vid,
                'quantity'        => $qty,
                'unit_price'      => $unitPrice,
                'category_id'     => $snap['category_id'],
                'sub_category_id' => $snap['sub_category_id'],
                'enable_stock'    => $snap['enable_stock'],
                'qty_available'   => $snap['qty_available'],
                'name'            => $snap['name'],
                'name_en'         => $snap['name_en'] ?? null,
                'variation_name'  => $snap['variation_name'] ?? null,
                'sku'             => $snap['sku'],
                'unit_name'       => $snap['unit_name'] ?? null,
            ];
        }
        $subtotal = round($subtotal, 2);

        // 2. Evaluate Buy X Get Y (1 highest-priority rule per paid line group; stock-safe!)
        $freeLines         = [];
        $appliedBxgy       = [];
        $reservedByVar     = $paidQtyByVariation;
        $claimedRuleByKey  = [];

        if ($ready && !empty($enrichedPaid)) {
            $activeBxgy = self::listActiveBxgy($db, $businessId);
            foreach ($activeBxgy as $rule) {
                $scope  = (string) $rule['buy_scope'];
                $target = (int) $rule['buy_target_id'];
                $buyQty = max(0.01, (float) $rule['buy_qty']);
                $getQty = max(0.0, (float) $rule['get_qty']);
                if ($getQty <= 0) {
                    continue;
                }

                // Aggregate eligible paid qty (skip lines already claimed by a higher-priority BXGY rule)
                $eligibleByVar = [];
                $eligibleTotal = 0.0;
                foreach ($enrichedPaid as $pl) {
                    $claimKey = (string) $pl['variation_id'];
                    if (isset($claimedRuleByKey[$claimKey])) {
                        continue;
                    }
                    $matched = ($scope === 'variation' && $target === $pl['variation_id'])
                        || ($scope === 'product' && $target === $pl['product_id'])
                        || ($scope === 'category' && (($pl['category_id'] !== null && $target === $pl['category_id']) || ($pl['sub_category_id'] !== null && $target === $pl['sub_category_id'])));
                    if ($matched) {
                        $eligibleByVar[$pl['variation_id']] = ($eligibleByVar[$pl['variation_id']] ?? 0.0) + $pl['quantity'];
                        $eligibleTotal += $pl['quantity'];
                    }
                }

                if ($eligibleTotal < $buyQty) {
                    continue;
                }

                $times = (int) floor(($eligibleTotal + 0.0001) / $buyQty);
                $rawGiftQty = $times * $getQty;
                if ($rule['max_gift_qty_per_order'] !== null && (float) $rule['max_gift_qty_per_order'] > 0) {
                    $rawGiftQty = min($rawGiftQty, (float) $rule['max_gift_qty_per_order']);
                }
                if ($rawGiftQty <= 0) {
                    continue;
                }

                // Claim matching paid variations so lower-priority rules don't double-reward
                foreach (array_keys($eligibleByVar) as $claimedVid) {
                    $claimedRuleByKey[(string) $claimedVid] = (int) $rule['id'];
                }

                if ($rule['get_mode'] === 'same_item') {
                    // Prefer rewarding the lowest-priced qualifying variation (protects margin!)
                    $chosenVid = (int) array_key_first($eligibleByVar);
                    $minPrice = null;
                    foreach (array_keys($eligibleByVar) as $candVid) {
                        $cSnap = $snapshotCache[(int) $candVid] ?? self::loadVariationSnapshot($db, $businessId, $locationId, (int) $candVid);
                        if ($cSnap && ($minPrice === null || $cSnap['sell_price_inc_tax'] < $minPrice)) {
                            $minPrice  = $cSnap['sell_price_inc_tax'];
                            $chosenVid = (int) $candVid;
                        }
                    }
                    $giftVid = $chosenVid;
                } else {
                    $giftVid = (int) ($rule['get_variation_id'] ?? 0);
                }

                if ($giftVid <= 0) {
                    continue;
                }
                if (!isset($snapshotCache[$giftVid])) {
                    $snapshotCache[$giftVid] = self::loadVariationSnapshot($db, $businessId, $locationId, $giftVid);
                }
                $gSnap = $snapshotCache[$giftVid];
                if (!$gSnap) {
                    $warnings[] = "Free gift for \"{$rule['name_bn']}\" is currently unavailable.";
                    continue;
                }

                $grantedQty = $rawGiftQty;
                if ($gSnap['enable_stock'] === 1) {
                    $alreadyReserved = (float) ($reservedByVar[$giftVid] ?? 0.0);
                    $remainingStock  = max(0.0, floor($gSnap['qty_available'] - $alreadyReserved));
                    if ($remainingStock < $grantedQty) {
                        $grantedQty = $remainingStock;
                        if ($grantedQty <= 0) {
                            $warnings[] = "Free gift ({$gSnap['name']}) is out of stock right now.";
                            continue;
                        }
                        $warnings[] = "Only {$grantedQty} free {$gSnap['name']} available in stock.";
                    }
                }

                $reservedByVar[$giftVid] = ($reservedByVar[$giftVid] ?? 0.0) + $grantedQty;
                $freeLines[] = [
                    'product_id'                 => $gSnap['product_id'],
                    'variation_id'               => $giftVid,
                    'quantity'                   => $grantedQty,
                    'unit_price_before_discount' => $gSnap['sell_price_inc_tax'],
                    'unit_price'                 => 0.0,
                    'unit_price_inc_tax'         => 0.0,
                    'enable_stock'               => $gSnap['enable_stock'],
                    'name'                       => $gSnap['name'],
                    'name_en'                    => $gSnap['name_en'] ?? null,
                    'variation_name'             => $gSnap['variation_name'] ?? null,
                    'sku'                        => $gSnap['sku'],
                    'unit_name'                  => $gSnap['unit_name'] ?? null,
                    'sell_line_note'             => self::buildFreeGiftNote((int) $rule['id'], (string) $rule['name_bn']),
                    'offer_id'                   => (int) $rule['id'],
                    'offer_name_bn'              => (string) $rule['name_bn'],
                    'offer_name_en'              => (string) ($rule['name_en'] ?: $rule['name_bn']),
                    'is_free_gift'               => true,
                ];
                $appliedBxgy[] = [
                    'id'           => (int) $rule['id'],
                    'name_bn'      => (string) $rule['name_bn'],
                    'name_en'      => (string) ($rule['name_en'] ?: $rule['name_bn']),
                    'gift_name'    => (string) $gSnap['name'],
                    'gift_qty'     => $grantedQty,
                    'gift_value'   => round($gSnap['sell_price_inc_tax'] * $grantedQty, 2),
                ];
            }
        }

        // 3. Evaluate Coupon / Promo Code
        $couponCode         = self::normalizeCouponCode((string) ($rawCouponCode ?? ''));
        $appliedCoupon      = null;
        $couponDiscount     = 0.0;
        $couponFreeShipping = false;
        $couponError        = null;

        if ($couponCode !== '') {
            if (!$ready) {
                $couponError = 'Coupons are not enabled yet (migration pending).';
            } else {
                $cSql = 'SELECT * FROM coupons WHERE business_id = :biz AND code = :code LIMIT 1' . ($lockCoupon ? ' FOR UPDATE' : '');
                $cStmt = $db->prepare($cSql);
                $cStmt->execute([':biz' => $businessId, ':code' => $couponCode]);
                $coupon = $cStmt->fetch(PDO::FETCH_ASSOC);

                if (!$coupon) {
                    $couponError = 'Invalid coupon code.';
                } elseif (!(int) $coupon['is_active']) {
                    $couponError = 'This coupon is currently inactive.';
                } elseif (!self::isWithinWindow($coupon['starts_at'] ?? null, $coupon['ends_at'] ?? null)) {
                    $couponError = 'This coupon has expired or is not active yet.';
                } elseif (!empty($freeLines) && !$deliverySettings['allow_coupon_stack_with_bxgy']) {
                    $couponError = 'This coupon cannot be combined with Buy X Get Y offers.';
                } else {
                    // Check total usage limit
                    if ($coupon['usage_limit_total'] !== null && (int) $coupon['used_count'] >= (int) $coupon['usage_limit_total']) {
                        $couponError = 'This coupon has reached its maximum usage limit.';
                    }

                    // Check per-user / per-contact limit
                    if ($couponError === null && $coupon['usage_limit_per_user'] !== null && ($userId || $contactId)) {
                        $perConds  = [];
                        $perParams = [':biz' => $businessId, ':cid' => (int) $coupon['id']];
                        if ($userId && $userId > 0) {
                            $perConds[]        = 'user_id = :uid';
                            $perParams[':uid'] = $userId;
                        }
                        if ($contactId && $contactId > 0) {
                            $perConds[]          = 'contact_id = :ctid';
                            $perParams[':ctid']  = $contactId;
                        }
                        $uStmt = $db->prepare(
                            "SELECT COUNT(*) FROM coupon_redemptions
                             WHERE business_id = :biz AND coupon_id = :cid
                               AND status IN ('reserved','redeemed')
                               AND (" . implode(' OR ', $perConds) . ')'
                        );
                        $uStmt->execute($perParams);
                        if ((int) $uStmt->fetchColumn() >= (int) $coupon['usage_limit_per_user']) {
                            $couponError = 'You have already used this coupon the maximum number of times.';
                        }
                    }

                    // Check first-order-only
                    if ($couponError === null && !empty($coupon['first_order_only'])) {
                        $foCount = 0;
                        if ($contactId && $contactId > 0) {
                            $foStmt = $db->prepare(
                                "SELECT COUNT(*) FROM transactions
                                 WHERE business_id = :biz AND contact_id = :cid
                                   AND type = 'sell' AND status != 'cancelled'"
                            );
                            $foStmt->execute([':biz' => $businessId, ':cid' => $contactId]);
                            $foCount = (int) $foStmt->fetchColumn();
                        } elseif ($userId && $userId > 0) {
                            $foStmt = $db->prepare(
                                "SELECT COUNT(*) FROM transactions t
                                 INNER JOIN contacts c ON c.id = t.contact_id
                                 WHERE t.business_id = :biz AND c.user_id = :uid
                                   AND t.type = 'sell' AND t.status != 'cancelled'"
                            );
                            $foStmt->execute([':biz' => $businessId, ':uid' => $userId]);
                            $foCount = (int) $foStmt->fetchColumn();
                        }
                        if ($foCount > 0) {
                            $couponError = 'This coupon is valid for first-time orders only.';
                        }
                    }

                    // Check minimum order amount
                    $minOrder = (float) ($coupon['min_order_amount'] ?? 0);
                    if ($couponError === null && $subtotal + 0.0001 < $minOrder) {
                        $couponError = 'Minimum order of ৳ ' . number_format($minOrder, 2) . ' required for this coupon.';
                    }

                    // Eligible subtotal based on scope
                    if ($couponError === null) {
                        $scopeType = (string) ($coupon['applies_to_type'] ?? 'all');
                        $scopeIds  = is_string($coupon['applies_to_ids_json'] ?? null)
                            ? array_values(array_map('intval', json_decode($coupon['applies_to_ids_json'], true) ?? []))
                            : [];
                        $eligibleSubtotal = 0.0;
                        if ($scopeType === 'all' || empty($scopeIds)) {
                            $eligibleSubtotal = $subtotal;
                        } else {
                            foreach ($enrichedPaid as $pl) {
                                $ok = ($scopeType === 'product' && in_array($pl['product_id'], $scopeIds, true))
                                    || ($scopeType === 'category' && (
                                        ($pl['category_id'] !== null && in_array($pl['category_id'], $scopeIds, true))
                                        || ($pl['sub_category_id'] !== null && in_array($pl['sub_category_id'], $scopeIds, true))
                                    ));
                                if ($ok) {
                                    $eligibleSubtotal += round($pl['unit_price'] * $pl['quantity'], 2);
                                }
                            }
                            if ($eligibleSubtotal <= 0) {
                                $couponError = 'This coupon does not apply to any item in your cart.';
                            }
                        }

                        if ($couponError === null) {
                            $dType = (string) $coupon['discount_type'];
                            $dVal  = max(0.0, (float) $coupon['discount_value']);
                            if ($dType === 'free_shipping') {
                                $couponFreeShipping = true;
                                $couponDiscount     = 0.0;
                            } elseif ($dType === 'percentage') {
                                $calc = round($eligibleSubtotal * (min(100.0, $dVal) / 100.0), 2);
                                if ($coupon['max_discount_amount'] !== null && (float) $coupon['max_discount_amount'] > 0) {
                                    $calc = min($calc, round((float) $coupon['max_discount_amount'], 2));
                                }
                                $couponDiscount = min($eligibleSubtotal, $calc);
                            } else {
                                $couponDiscount = min($eligibleSubtotal, round($dVal, 2));
                            }

                            $appliedCoupon = [
                                'id'                  => (int) $coupon['id'],
                                'code'                => (string) $coupon['code'],
                                'title_bn'            => (string) $coupon['title_bn'],
                                'title_en'            => (string) ($coupon['title_en'] ?: $coupon['title_bn']),
                                'discount_type'       => $dType,
                                'discount_value'      => $dVal,
                                'max_discount_amount' => $coupon['max_discount_amount'] !== null ? (float) $coupon['max_discount_amount'] : null,
                                'discount_amount'     => round($couponDiscount, 2),
                                'free_shipping'       => $couponFreeShipping,
                            ];
                        }
                    }
                }
            }

            if ($couponError !== null && $lockCoupon) {
                throw new RuntimeException($couponError);
            }
        }

        // 4. Evaluate Delivery Charge & Free Delivery Threshold (after coupon discount!)
        $netAfterCoupon       = max(0.0, round($subtotal - $couponDiscount, 2));
        $baseDeliveryCharge   = $overrideDeliveryCharge !== null
            ? max(0.0, round($overrideDeliveryCharge, 2))
            : ($applyDeliveryRules ? (float) $deliverySettings['default_delivery_charge'] : 0.0);
        $freeThresholdActive  = $applyDeliveryRules
            && $deliverySettings['free_delivery_enabled']
            && self::isWithinWindow($deliverySettings['free_delivery_starts_at'], $deliverySettings['free_delivery_ends_at']);
        $freeMinAmount        = (float) $deliverySettings['free_delivery_min_amount'];
        $freeByThreshold      = $freeThresholdActive && $subtotal > 0 && ($netAfterCoupon + 0.0001 >= $freeMinAmount);
        $freeShippingApplied  = $applyDeliveryRules && ($freeByThreshold || $couponFreeShipping);
        $shippingCharges      = $freeShippingApplied ? 0.0 : $baseDeliveryCharge;
        $amountToFreeDelivery = $freeThresholdActive && !$freeShippingApplied
            ? max(0.0, round($freeMinAmount - $netAfterCoupon, 2))
            : 0.0;

        $meta = [
            'bxgy'                 => $appliedBxgy,
            'coupon'               => $appliedCoupon,
            'base_delivery_charge' => $baseDeliveryCharge,
            'free_delivery_reason' => $freeShippingApplied
                ? ($couponFreeShipping ? 'coupon' : 'threshold')
                : null,
            'warnings'             => $warnings,
        ];

        return [
            'tables_ready'            => $ready,
            'subtotal'                => $subtotal,
            'free_lines'              => $freeLines,
            'applied_bxgy'            => $appliedBxgy,
            'applied_coupon'          => $appliedCoupon,
            'coupon_discount'         => round($couponDiscount, 2),
            'coupon_error'            => $couponError,
            'base_delivery_charge'    => $baseDeliveryCharge,
            'shipping_charges'        => $shippingCharges,
            'free_shipping_applied'   => $freeShippingApplied,
            'free_threshold_active'   => $freeThresholdActive,
            'free_delivery_min'       => $freeMinAmount,
            'amount_to_free_delivery' => $amountToFreeDelivery,
            'net_before_tax_inv'      => $netAfterCoupon,
            'warnings'                => $warnings,
            'delivery_settings'       => $deliverySettings,
            'offer_meta'              => $meta,
        ];
    }

    public static function reserveCouponRedemption(
        PDO $db,
        int $businessId,
        array $appliedCoupon,
        int $transactionId,
        ?int $userId,
        ?int $contactId,
        bool $freeShippingApplied,
        string $status = 'reserved'
    ): void {
        if (!self::tablesReady($db)) {
            return;
        }
        $couponId = (int) ($appliedCoupon['id'] ?? 0);
        if ($couponId <= 0 || $transactionId <= 0) {
            return;
        }
        $st = in_array($status, ['reserved', 'redeemed'], true) ? $status : 'reserved';
        $chk = $db->prepare('SELECT id, status FROM coupon_redemptions WHERE coupon_id = :cid AND transaction_id = :tx LIMIT 1');
        $chk->execute([':cid' => $couponId, ':tx' => $transactionId]);
        $existing = $chk->fetch(PDO::FETCH_ASSOC);

        if ($existing) {
            if ($existing['status'] === 'released') {
                $db->prepare('UPDATE coupon_redemptions SET status = :st, discount_amount = :amt, free_shipping_applied = :fs WHERE id = :id')
                    ->execute([
                        ':st'  => $st,
                        ':amt' => round((float) ($appliedCoupon['discount_amount'] ?? 0), 2),
                        ':fs'  => $freeShippingApplied ? 1 : 0,
                        ':id'  => (int) $existing['id'],
                    ]);
                $db->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = :cid AND business_id = :biz')
                    ->execute([':cid' => $couponId, ':biz' => $businessId]);
            }
            return;
        }

        $db->prepare(
            'INSERT INTO coupon_redemptions (
                business_id, coupon_id, transaction_id, user_id, contact_id,
                coupon_code, discount_amount, free_shipping_applied, status
             ) VALUES (
                :biz, :cid, :tx, :uid, :ctid,
                :code, :amt, :fs, :st
             )'
        )->execute([
            ':biz'  => $businessId,
            ':cid'  => $couponId,
            ':tx'   => $transactionId,
            ':uid'  => ($userId && $userId > 0) ? $userId : null,
            ':ctid' => ($contactId && $contactId > 0) ? $contactId : null,
            ':code' => (string) ($appliedCoupon['code'] ?? ''),
            ':amt'  => round((float) ($appliedCoupon['discount_amount'] ?? 0), 2),
            ':fs'   => $freeShippingApplied ? 1 : 0,
            ':st'   => $st,
        ]);
        $db->prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = :cid AND business_id = :biz')
            ->execute([':cid' => $couponId, ':biz' => $businessId]);
    }

    public static function redeemCouponOnApprove(PDO $db, int $businessId, int $transactionId): void
    {
        if (!self::tablesReady($db)) {
            return;
        }
        $db->prepare(
            "UPDATE coupon_redemptions
             SET status = 'redeemed'
             WHERE business_id = :biz AND transaction_id = :tx AND status = 'reserved'"
        )->execute([':biz' => $businessId, ':tx' => $transactionId]);
    }

    public static function releaseCouponOnCancel(PDO $db, int $businessId, int $transactionId): void
    {
        if (!self::tablesReady($db)) {
            return;
        }
        $stmt = $db->prepare(
            "SELECT id, coupon_id FROM coupon_redemptions
             WHERE business_id = :biz AND transaction_id = :tx AND status IN ('reserved','redeemed')
             FOR UPDATE"
        );
        $stmt->execute([':biz' => $businessId, ':tx' => $transactionId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($rows as $row) {
            $db->prepare("UPDATE coupon_redemptions SET status = 'released' WHERE id = :id")
                ->execute([':id' => (int) $row['id']]);
            $db->prepare('UPDATE coupons SET used_count = GREATEST(0, used_count - 1) WHERE id = :cid AND business_id = :biz')
                ->execute([':cid' => (int) $row['coupon_id'], ':biz' => $businessId]);
        }
    }

    public static function hasRedemptions(PDO $db, int $businessId, int $couponId): bool
    {
        if (!self::tablesReady($db)) {
            return false;
        }
        $stmt = $db->prepare('SELECT 1 FROM coupon_redemptions WHERE business_id = :biz AND coupon_id = :cid LIMIT 1');
        $stmt->execute([':biz' => $businessId, ':cid' => $couponId]);
        return (bool) $stmt->fetchColumn();
    }
}

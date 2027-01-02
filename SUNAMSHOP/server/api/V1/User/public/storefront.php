<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

try {
    $pdo = Database::connection();

    // Soft IP rate limit using existing helper when available
    if (class_exists('InvestorService')) {
        InvestorService::enforceRateLimit($pdo, 'public_storefront', 90, 60);
    }

    $bizStmt = $pdo->query(
        'SELECT id, name, logo, currency_symbol FROM businesses WHERE is_active = 1 ORDER BY id ASC LIMIT 1'
    );
    $biz = $bizStmt ? ($bizStmt->fetch(PDO::FETCH_ASSOC) ?: null) : null;
    if (!$biz) {
        $biz = ['id' => 1, 'name' => 'SunamShop', 'logo' => null, 'currency_symbol' => '৳'];
    }
    $businessId = (int) $biz['id'];

    $locStmt = $pdo->prepare(
        'SELECT id, name, landmark, city, state, country, mobile, email
         FROM business_locations
         WHERE business_id = :biz AND is_active = 1
         ORDER BY id ASC LIMIT 1'
    );
    $locStmt->execute([':biz' => $businessId]);
    $loc = $locStmt->fetch(PDO::FETCH_ASSOC) ?: null;
    $locationId = (int) ($loc['id'] ?? 1);

    // Public delivery offer & reward credit rules (strictly non-sensitive settings)
    $deliveryOffer = [
        'default_delivery_charge'  => 50.0,
        'free_delivery_enabled'    => true,
        'free_delivery_min_amount' => 1000.0,
        'promo_banner_bn'          => '৳ ১,০০০+ অর্ডারে সম্পূর্ণ ফ্রি ডেলিভারি!',
        'promo_banner_en'          => 'Free delivery on orders of ৳ 1,000+!',
    ];
    $rewardCredit = [
        'enabled'           => false,
        'earn_per_amount'   => 100.0,
        'earn_credits'      => 1.0,
        'credit_value_taka' => 1.0,
    ];

    $sStmt = $pdo->prepare(
        "SELECT setting_group, settings_json FROM business_settings
         WHERE business_id = :biz AND setting_group IN ('delivery_offer', 'reward_credit')"
    );
    $sStmt->execute([':biz' => $businessId]);
    foreach ($sStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $sRow) {
        $decoded = json_decode((string) ($sRow['settings_json'] ?? ''), true);
        if (!is_array($decoded)) {
            continue;
        }
        if ($sRow['setting_group'] === 'delivery_offer') {
            $deliveryOffer = [
                'default_delivery_charge'  => round((float) ($decoded['default_delivery_charge'] ?? 50), 2),
                'free_delivery_enabled'    => !empty($decoded['free_delivery_enabled']),
                'free_delivery_min_amount' => round((float) ($decoded['free_delivery_min_amount'] ?? 1000), 2),
                'promo_banner_bn'          => (string) ($decoded['promo_banner_bn'] ?? $deliveryOffer['promo_banner_bn']),
                'promo_banner_en'          => (string) ($decoded['promo_banner_en'] ?? $deliveryOffer['promo_banner_en']),
            ];
        } elseif ($sRow['setting_group'] === 'reward_credit') {
            $rewardCredit = [
                'enabled'           => !empty($decoded['enabled']),
                'earn_per_amount'   => max(1.0, round((float) ($decoded['earn_per_amount'] ?? 100), 2)),
                'earn_credits'      => round((float) ($decoded['earn_credits'] ?? 1), 2),
                'credit_value_taka' => round((float) ($decoded['credit_value_taka'] ?? 1), 2),
            ];
        }
    }

    // Active categories & sub-categories with sellable product counts + optional custom image
    $catStmt = $pdo->prepare(
        'SELECT c.id, c.name, c.parent_id, c.image, COUNT(DISTINCT p.id) AS product_count
         FROM categories c
         INNER JOIN products p ON (p.category_id = c.id OR p.sub_category_id = c.id)
           AND p.business_id = :biz AND p.is_inactive = 0 AND p.not_for_selling = 0
         WHERE c.business_id = :biz2
         GROUP BY c.id, c.name, c.parent_id, c.image
         HAVING product_count > 0
         ORDER BY (CASE WHEN c.parent_id = 0 THEN 0 ELSE 1 END) ASC, product_count DESC, c.name ASC
         LIMIT 40'
    );
    $catStmt->execute([':biz' => $businessId, ':biz2' => $businessId]);
    $categories = array_map(static function (array $r): array {
        return [
            'id'            => (int) $r['id'],
            'name'          => (string) $r['name'],
            'parent_id'     => (int) ($r['parent_id'] ?? 0),
            'image'         => !empty($r['image']) ? (string) $r['image'] : null,
            'product_count' => (int) $r['product_count'],
        ];
    }, $catStmt->fetchAll(PDO::FETCH_ASSOC) ?: []);

    // Filters (search & category)
    $search     = trim((string) ($_GET['q'] ?? ''));
    $categoryId = (int) ($_GET['category_id'] ?? 0);
    $limit      = max(4, min(120, (int) ($_GET['limit'] ?? 24)));

    $where  = 'p.business_id = :biz AND p.is_inactive = 0 AND p.not_for_selling = 0';
    $params = [':biz' => $businessId, ':lid' => $locationId];
    if ($categoryId > 0) {
        $where .= ' AND (p.category_id = :cid OR p.sub_category_id = :cid2)';
        $params[':cid']  = $categoryId;
        $params[':cid2'] = $categoryId;
    }
    if ($search !== '') {
        $where .= ' AND (p.name LIKE :q1 OR p.name_en LIKE :q2 OR p.sku LIKE :q3)';
        $like = '%' . $search . '%';
        $params[':q1'] = $like;
        $params[':q2'] = $like;
        $params[':q3'] = $like;
    }

    $activeBxgy = class_exists('OfferService') ? OfferService::listActiveBxgy($pdo, $businessId) : [];

    // STRICTLY public fields — NEVER expose default_purchase_price, dpp_inc_tax, or profit_percent
    $prodSql = "SELECT p.id, p.name, p.name_en, p.sku, p.category_id, p.sub_category_id, c.name AS category_name,
                       p.image, u.short_name AS unit_name,
                       MIN(v.id) AS variation_id,
                       v.sell_price_inc_tax AS sell_price,
                       COALESCE(vld.qty_available, 0) AS qty_available
                FROM products p
                INNER JOIN variations v ON v.product_id = p.id
                LEFT JOIN categories c ON c.id = p.category_id
                LEFT JOIN units u ON u.id = p.unit_id
                LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :lid
                WHERE {$where}
                GROUP BY p.id
                ORDER BY (CASE WHEN COALESCE(vld.qty_available, 0) > 0 THEN 0 ELSE 1 END) ASC,
                         COALESCE(vld.qty_available, 0) DESC,
                         p.id ASC
                LIMIT {$limit}";
    $pStmt = $pdo->prepare($prodSql);
    $pStmt->execute($params);
    $products = array_map(static function (array $r) use ($activeBxgy): array {
        $qty = (float) ($r['qty_available'] ?? 0);
        $catId = !empty($r['category_id']) ? (int) $r['category_id'] : null;
        $subCatId = !empty($r['sub_category_id']) ? (int) $r['sub_category_id'] : null;
        return [
            'id'            => (int) $r['id'],
            'name'          => (string) $r['name'],
            'name_en'       => (string) ($r['name_en'] ?? ''),
            'sku'           => (string) $r['sku'],
            'category_id'   => $catId,
            'category_name' => (string) ($r['category_name'] ?? ''),
            'unit'          => (string) ($r['unit_name'] ?? 'pc'),
            'sell_price'    => round((float) ($r['sell_price'] ?? 0), 2),
            'image'         => !empty($r['image']) ? (string) $r['image'] : null,
            'in_stock'      => $qty > 0,
            'bxgy_badge'    => class_exists('OfferService')
                ? OfferService::matchBxgyBadge($activeBxgy, (int) $r['id'], (int) ($r['variation_id'] ?? 0), $catId, $subCatId)
                : null,
        ];
    }, $pStmt->fetchAll(PDO::FETCH_ASSOC) ?: []);

    // Public active coupons (code + discount rule only — zero usage/user leak)
    $coupons = [];
    try {
        $hasCoupons = (bool) $pdo->query("SHOW TABLES LIKE 'coupons'")->fetchColumn();
        if ($hasCoupons) {
            $cpStmt = $pdo->prepare(
                "SELECT code, title_bn, title_en, discount_type, discount_value, min_order_amount
                 FROM coupons
                 WHERE business_id = :biz AND is_active = 1
                   AND (starts_at IS NULL OR starts_at <= NOW())
                   AND (ends_at IS NULL OR ends_at >= NOW())
                 ORDER BY id DESC LIMIT 3"
            );
            $cpStmt->execute([':biz' => $businessId]);
            foreach ($cpStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $cp) {
                $coupons[] = [
                    'code'             => (string) $cp['code'],
                    'title'            => (string) ($cp['title_bn'] ?: $cp['title_en'] ?? ''),
                    'discount_type'    => (string) $cp['discount_type'],
                    'discount_value'   => round((float) $cp['discount_value'], 2),
                    'min_order_amount' => round((float) ($cp['min_order_amount'] ?? 0), 2),
                ];
            }
        }
    } catch (Throwable) {
        $coupons = [];
    }

    $addrParts = [];
    if ($loc) {
        foreach ([$loc['landmark'] ?? '', $loc['city'] ?? '', $loc['state'] ?? ''] as $ap) {
            $trimAp = trim((string) $ap);
            if ($trimAp !== '' && !in_array(strtoupper($trimAp), ['N', 'N/A', 'NA', '-'], true)) {
                $addrParts[] = $trimAp;
            }
        }
    }

    // Real DB-backed Top Selling, Trending & New Arrivals (strictly public fields)
    $mapHighlightRow = static function (array $r) use ($activeBxgy): array {
        $qty = (float) ($r['qty_available'] ?? 0);
        $catId = !empty($r['category_id']) ? (int) $r['category_id'] : null;
        $subCatId = !empty($r['sub_category_id']) ? (int) $r['sub_category_id'] : null;
        return [
            'id'            => (int) $r['id'],
            'name'          => (string) $r['name'],
            'name_en'       => (string) ($r['name_en'] ?? ''),
            'sku'           => (string) $r['sku'],
            'category_id'   => $catId,
            'category_name' => (string) ($r['category_name'] ?? ''),
            'unit'          => (string) ($r['unit_name'] ?? 'pc'),
            'sell_price'    => round((float) ($r['sell_price'] ?? 0), 2),
            'image'         => !empty($r['image']) ? (string) $r['image'] : null,
            'in_stock'      => $qty > 0,
            'sold_qty'      => round((float) ($r['sold_qty'] ?? 0), 2),
            'bxgy_badge'    => class_exists('OfferService')
                ? OfferService::matchBxgyBadge($activeBxgy, (int) $r['id'], (int) ($r['variation_id'] ?? 0), $catId, $subCatId)
                : null,
        ];
    };

    $topSelling  = [];
    $trending    = [];
    $newArrivals = [];

    try {
        $topStmt = $pdo->prepare(
            "SELECT p.id, p.name, p.name_en, p.sku, p.category_id, p.sub_category_id, c.name AS category_name,
                    p.image, u.short_name AS unit_name,
                    MIN(v.id) AS variation_id,
                    v.sell_price_inc_tax AS sell_price,
                    COALESCE(vld.qty_available, 0) AS qty_available,
                    COALESCE(SUM(CASE WHEN t.type = 'sell' AND t.status = 'final' THEN tsl.quantity ELSE 0 END), 0) AS sold_qty
             FROM products p
             INNER JOIN variations v ON v.product_id = p.id
             LEFT JOIN categories c ON c.id = p.category_id
             LEFT JOIN units u ON u.id = p.unit_id
             LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :lid
             LEFT JOIN transaction_sell_lines tsl ON tsl.product_id = p.id
             LEFT JOIN transactions t ON t.id = tsl.transaction_id AND t.business_id = :biz2
             WHERE p.business_id = :biz AND p.is_inactive = 0 AND p.not_for_selling = 0
             GROUP BY p.id
             ORDER BY sold_qty DESC, (CASE WHEN COALESCE(vld.qty_available, 0) > 0 THEN 0 ELSE 1 END) ASC, p.id ASC
             LIMIT 5"
        );
        $topStmt->execute([':biz' => $businessId, ':biz2' => $businessId, ':lid' => $locationId]);
        $topSelling = array_map($mapHighlightRow, $topStmt->fetchAll(PDO::FETCH_ASSOC) ?: []);
    } catch (Throwable) {
        $topSelling = array_slice($products, 0, 5);
    }

    try {
        $hasCartTbl = (bool) $pdo->query("SHOW TABLES LIKE 'user_carts'")->fetchColumn();
        $cartSub = $hasCartTbl
            ? ' + COALESCE((SELECT SUM(uc.quantity) FROM user_carts uc WHERE uc.product_id = p.id AND uc.business_id = :biz3), 0)'
            : '';
        $trParams = [':biz' => $businessId, ':biz2' => $businessId, ':lid' => $locationId];
        if ($hasCartTbl) {
            $trParams[':biz3'] = $businessId;
        }
        $trStmt = $pdo->prepare(
            "SELECT p.id, p.name, p.name_en, p.sku, p.category_id, p.sub_category_id, c.name AS category_name,
                    p.image, u.short_name AS unit_name,
                    MIN(v.id) AS variation_id,
                    v.sell_price_inc_tax AS sell_price,
                    COALESCE(vld.qty_available, 0) AS qty_available,
                    (COALESCE(SUM(CASE WHEN t.type = 'sell' AND t.status = 'final' AND t.transaction_date >= DATE_SUB(NOW(), INTERVAL 30 DAY) THEN tsl.quantity ELSE 0 END), 0){$cartSub}) AS sold_qty
             FROM products p
             INNER JOIN variations v ON v.product_id = p.id
             LEFT JOIN categories c ON c.id = p.category_id
             LEFT JOIN units u ON u.id = p.unit_id
             LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :lid
             LEFT JOIN transaction_sell_lines tsl ON tsl.product_id = p.id
             LEFT JOIN transactions t ON t.id = tsl.transaction_id AND t.business_id = :biz2
             WHERE p.business_id = :biz AND p.is_inactive = 0 AND p.not_for_selling = 0
             GROUP BY p.id
             ORDER BY sold_qty DESC, (CASE WHEN COALESCE(vld.qty_available, 0) > 0 THEN 0 ELSE 1 END) ASC, p.id DESC
             LIMIT 5"
        );
        $trStmt->execute($trParams);
        $trending = array_map($mapHighlightRow, $trStmt->fetchAll(PDO::FETCH_ASSOC) ?: []);
    } catch (Throwable) {
        $trending = array_slice($products, 0, 5);
    }

    try {
        $naStmt = $pdo->prepare(
            "SELECT p.id, p.name, p.name_en, p.sku, p.category_id, p.sub_category_id, c.name AS category_name,
                    p.image, u.short_name AS unit_name,
                    MIN(v.id) AS variation_id,
                    v.sell_price_inc_tax AS sell_price,
                    COALESCE(vld.qty_available, 0) AS qty_available,
                    0 AS sold_qty
             FROM products p
             INNER JOIN variations v ON v.product_id = p.id
             LEFT JOIN categories c ON c.id = p.category_id
             LEFT JOIN units u ON u.id = p.unit_id
             LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :lid
             WHERE p.business_id = :biz AND p.is_inactive = 0 AND p.not_for_selling = 0
             GROUP BY p.id
             ORDER BY (CASE WHEN COALESCE(vld.qty_available, 0) > 0 THEN 0 ELSE 1 END) ASC, p.id DESC
             LIMIT 5"
        );
        $naStmt->execute([':biz' => $businessId, ':lid' => $locationId]);
        $newArrivals = array_map($mapHighlightRow, $naStmt->fetchAll(PDO::FETCH_ASSOC) ?: []);
    } catch (Throwable) {
        $newArrivals = array_slice(array_reverse($products), 0, 5);
    }

    header('Cache-Control: public, max-age=60');
    Response::json([
        'business' => [
            'name'            => (string) $biz['name'],
            'logo'            => !empty($biz['logo']) ? (string) $biz['logo'] : null,
            'currency_symbol' => (string) ($biz['currency_symbol'] ?: '৳'),
            'address'         => !empty($addrParts) ? implode(', ', $addrParts) : 'Sunamganj, Bangladesh',
            'mobile'          => $loc ? (string) ($loc['mobile'] ?? '') : '',
            'email'           => $loc ? (string) ($loc['email'] ?? '') : '',
        ],
        'delivery_offer' => $deliveryOffer,
        'reward_credit'  => $rewardCredit,
        'categories'     => $categories,
        'products'       => $products,
        'top_selling'    => $topSelling,
        'trending'       => $trending,
        'new_arrivals'   => $newArrivals,
        'active_coupons' => $coupons,
    ]);
} catch (Throwable $e) {
    error_log('Public storefront error: ' . $e->getMessage());
    Response::error('Unable to load storefront data right now.', 500);
}

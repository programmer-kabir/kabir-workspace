<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('user');
$businessId = (int) ($authUser['business_id'] ?? 1);
$pdo        = Database::connection();

$locStmt = $pdo->prepare('SELECT id FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC LIMIT 1');
$locStmt->execute([':biz' => $businessId]);
$locationId = (int) ($locStmt->fetchColumn() ?: 1);

$search        = trim((string) ($_GET['search'] ?? ''));
$categoryId    = (int) ($_GET['category_id'] ?? 0);
$subCategoryId = (int) ($_GET['sub_category_id'] ?? 0);
$productId     = (int) ($_GET['product_id'] ?? 0);
$rawVarIds     = trim((string) ($_GET['variation_ids'] ?? ''));

$where  = ['p.business_id = :biz', 'p.is_inactive = 0', 'p.not_for_selling = 0'];
$params = [':biz' => $businessId];

if ($productId > 0) {
    $where[]        = 'p.id = :pid';
    $params[':pid'] = $productId;
}

if ($rawVarIds !== '') {
    $varIds = array_values(array_unique(array_filter(array_map('intval', explode(',', $rawVarIds)), static fn(int $id): bool => $id > 0)));
    if (!empty($varIds)) {
        $varPlaceholders = [];
        foreach ($varIds as $idx => $vid) {
            $ph = ':vid_' . $idx;
            $varPlaceholders[] = $ph;
            $params[$ph] = $vid;
        }
        $where[] = 'v.id IN (' . implode(',', $varPlaceholders) . ')';
    }
}

if ($search !== '') {
    $where[]        = '(p.name LIKE :s1 OR p.name_en LIKE :s2 OR p.sku LIKE :s3)';
    $params[':s1']  = '%' . $search . '%';
    $params[':s2']  = '%' . $search . '%';
    $params[':s3']  = '%' . $search . '%';
}

if ($categoryId > 0) {
    $where[]         = 'p.category_id = :cid';
    $params[':cid']  = $categoryId;
}

if ($subCategoryId > 0) {
    $where[]          = 'p.sub_category_id = :scid';
    $params[':scid']  = $subCategoryId;
}

$whereSql = implode(' AND ', $where);
$limit    = min(500, max(10, (int) ($_GET['limit'] ?? 300)));

$cntStmt = $pdo->prepare(
    "SELECT COUNT(*) FROM products p INNER JOIN variations v ON v.product_id = p.id WHERE {$whereSql}"
);
$cntStmt->execute($params);
$totalCount = (int) $cntStmt->fetchColumn();

$sql = "
    SELECT p.id AS product_id, p.name, p.name_en, p.description, p.description_en, p.sku, p.type AS product_type, p.image, p.enable_stock,
           p.category_id, p.sub_category_id,
           c.name AS category_name, u.short_name AS unit_name,
           v.id AS variation_id, v.name AS variation_name,
           v.sell_price_inc_tax AS price,
           CASE
             WHEN p.type = 'combo' AND EXISTS (
               SELECT 1 FROM combo_product_items ci0 WHERE ci0.business_id = p.business_id AND ci0.product_id = p.id
             ) THEN COALESCE((
               SELECT MIN(FLOOR(COALESCE(vld_c.qty_available, 0) / GREATEST(0.0001, ci.quantity)))
               FROM combo_product_items ci
               INNER JOIN products pc ON pc.id = ci.component_product_id AND pc.business_id = p.business_id
               LEFT JOIN variation_location_details vld_c ON vld_c.variation_id = ci.component_variation_id AND vld_c.location_id = :loc_combo1
               WHERE ci.business_id = p.business_id AND ci.product_id = p.id AND pc.enable_stock = 1
             ), 999999)
             ELSE COALESCE(vld.qty_available, 0)
           END AS stock_qty
    FROM products p
    INNER JOIN variations v ON v.product_id = p.id
    LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :loc1
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.unit_id
    WHERE {$whereSql}
    ORDER BY (
      CASE
        WHEN p.type = 'combo' AND EXISTS (
          SELECT 1 FROM combo_product_items ci0 WHERE ci0.business_id = p.business_id AND ci0.product_id = p.id
        ) THEN COALESCE((
          SELECT MIN(FLOOR(COALESCE(vld_c.qty_available, 0) / GREATEST(0.0001, ci.quantity)))
          FROM combo_product_items ci
          INNER JOIN products pc ON pc.id = ci.component_product_id AND pc.business_id = p.business_id
          LEFT JOIN variation_location_details vld_c ON vld_c.variation_id = ci.component_variation_id AND vld_c.location_id = :loc_combo2
          WHERE ci.business_id = p.business_id AND ci.product_id = p.id AND pc.enable_stock = 1
        ), 999999)
        ELSE COALESCE(vld.qty_available, 0)
      END > 0
    ) DESC, p.name ASC
    LIMIT {$limit}
";

$params[':loc1']       = $locationId;
$params[':loc_combo1'] = $locationId;
$params[':loc_combo2'] = $locationId;
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$products = $stmt->fetchAll(PDO::FETCH_ASSOC);

$activeBxgy = OfferService::listActiveBxgy($pdo, $businessId);
$deliverySettings = OfferService::getDeliveryOfferSettings($pdo, $businessId);
$freeThresholdActive = $deliverySettings['free_delivery_enabled']
    && OfferService::isWithinWindow($deliverySettings['free_delivery_starts_at'], $deliverySettings['free_delivery_ends_at']);

foreach ($products as &$p) {
    $p['product_id']      = (int) $p['product_id'];
    $p['variation_id']    = (int) $p['variation_id'];
    $p['category_id']     = $p['category_id'] !== null ? (int) $p['category_id'] : null;
    $p['sub_category_id'] = $p['sub_category_id'] !== null ? (int) $p['sub_category_id'] : null;
    $p['price']           = round((float) $p['price'], 2);
    $p['stock_qty']       = (float) $p['stock_qty'];
    $p['enable_stock']    = (int) $p['enable_stock'];
    $p['bxgy_badge']      = OfferService::matchBxgyBadge(
        $activeBxgy,
        $p['product_id'],
        $p['variation_id'],
        $p['category_id'],
        $p['sub_category_id']
    );
}
unset($p);

$catStmt = $pdo->prepare(
    "SELECT id, name, COALESCE(parent_id, 0) AS parent_id FROM categories WHERE business_id = :biz AND category_type = 'product' ORDER BY parent_id ASC, name ASC"
);
$catStmt->execute([':biz' => $businessId]);
$categories = array_map(static function (array $c): array {
    $c['id'] = (int) $c['id'];
    $c['parent_id'] = (int) $c['parent_id'];
    return $c;
}, $catStmt->fetchAll(PDO::FETCH_ASSOC));

Response::json([
    'products'       => $products,
    'categories'     => $categories,
    'total'          => $totalCount,
    'has_more'       => $totalCount > count($products),
    'delivery_offer' => [
        'default_delivery_charge'      => $deliverySettings['default_delivery_charge'],
        'free_delivery_enabled'        => $freeThresholdActive,
        'free_delivery_min_amount'     => $deliverySettings['free_delivery_min_amount'],
        'allow_coupon_stack_with_bxgy' => $deliverySettings['allow_coupon_stack_with_bxgy'],
        'promo_banner_bn'              => $deliverySettings['promo_banner_bn'],
        'promo_banner_en'              => $deliverySettings['promo_banner_en'],
    ],
    'offers_enabled' => OfferService::tablesReady($pdo),
]);

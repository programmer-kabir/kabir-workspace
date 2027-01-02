<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

$q            = trim((string) ($_GET['q'] ?? ''));
$locationId   = (int) ($_GET['location_id'] ?? 0);
$categoryId   = (int) ($_GET['category_id'] ?? 0);
$brandId      = (int) ($_GET['brand_id'] ?? 0);
$priceGroupId = (int) ($_GET['price_group_id'] ?? 0);
$sellableOnly = !empty($_GET['sellable_only']);
$limit        = max(1, min(100, (int) ($_GET['limit'] ?? ($sellableOnly ? 40 : 25))));

$sql = 'SELECT p.id AS product_id, p.name AS product_name, p.sku, p.type AS product_type, p.enable_stock, p.not_for_selling,
               p.category_id, p.brand_id, p.tax_id, p.tax_type, p.image,
               v.id AS variation_id, v.name AS variation_name, v.sub_sku,
               v.default_purchase_price, v.dpp_inc_tax, v.profit_percent,
               v.default_sell_price, v.sell_price_inc_tax,
               tr.amount AS tax_rate, tr.name AS tax_name,
               u.short_name AS unit_short_name, u.allow_decimal,
               CASE
                 WHEN p.type = "combo" AND EXISTS (
                   SELECT 1 FROM combo_product_items ci0 WHERE ci0.business_id = p.business_id AND ci0.product_id = p.id
                 ) THEN COALESCE((
                   SELECT MIN(FLOOR(COALESCE(vld_c.qty_available, 0) / GREATEST(0.0001, ci.quantity)))
                   FROM combo_product_items ci
                   INNER JOIN products pc ON pc.id = ci.component_product_id AND pc.business_id = p.business_id
                   LEFT JOIN variation_location_details vld_c ON vld_c.variation_id = ci.component_variation_id AND vld_c.location_id = :lid_combo
                   WHERE ci.business_id = p.business_id AND ci.product_id = p.id AND pc.enable_stock = 1
                 ), 999999)
                 ELSE COALESCE(vld.qty_available, 0)
               END AS qty_available,
               vgp.price_inc_tax AS group_price_inc_tax
        FROM products p
        INNER JOIN variations v ON v.product_id = p.id
        LEFT JOIN units u ON u.id = p.unit_id
        LEFT JOIN tax_rates tr ON tr.id = p.tax_id
        LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :lid
        LEFT JOIN variation_group_prices vgp ON vgp.variation_id = v.id AND vgp.price_group_id = :pgid
        WHERE p.business_id = :biz AND p.is_inactive = 0';

$params = [':biz' => $businessId, ':lid' => $locationId, ':lid_combo' => $locationId, ':pgid' => $priceGroupId];
if ($sellableOnly) {
    $sql .= ' AND p.not_for_selling = 0';
}
if ($categoryId > 0) {
    $sql .= ' AND (p.category_id = :cat OR p.sub_category_id = :subcat)';
    $params[':cat']    = $categoryId;
    $params[':subcat'] = $categoryId;
}
if ($brandId > 0) {
    $sql .= ' AND p.brand_id = :brand';
    $params[':brand'] = $brandId;
}
if ($q !== '') {
    $sql .= ' AND (p.name LIKE :q1 OR p.name_en LIKE :q4 OR p.sku LIKE :q2 OR v.sub_sku LIKE :q3)';
    $like = '%' . $q . '%';
    $params[':q1'] = $like;
    $params[':q2'] = $like;
    $params[':q3'] = $like;
    $params[':q4'] = $like;
}

$sql .= " ORDER BY p.name ASC LIMIT {$limit}";
$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['items' => $stmt->fetchAll()]);

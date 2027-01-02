<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'product.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

$search     = trim((string) ($_GET['search'] ?? ''));
$locationId = isset($_GET['location_id']) && $_GET['location_id'] !== '' ? (int) $_GET['location_id'] : 0;
$categoryId = isset($_GET['category_id']) && $_GET['category_id'] !== '' ? (int) $_GET['category_id'] : 0;
$brandId    = isset($_GET['brand_id']) && $_GET['brand_id'] !== '' ? (int) $_GET['brand_id'] : 0;
$unitId     = isset($_GET['unit_id']) && $_GET['unit_id'] !== '' ? (int) $_GET['unit_id'] : 0;
$taxId      = isset($_GET['tax_id']) && $_GET['tax_id'] !== '' ? (int) $_GET['tax_id'] : 0;
$activeState = trim((string) ($_GET['active_state'] ?? ''));
$notForSelling = isset($_GET['not_for_selling']) && $_GET['not_for_selling'] !== '' ? (string) $_GET['not_for_selling'] : '';
$type       = trim((string) ($_GET['type'] ?? ''));

$sql = 'SELECT p.*,
               u.short_name AS unit_short_name,
               c.name AS category_name,
               sc.name AS sub_category_name,
               b.name AS brand_name,
               tr.name AS tax_name,
               tr.amount AS tax_amount,
               v.id AS primary_variation_id,
               v.default_purchase_price,
               v.dpp_inc_tax,
               v.profit_percent,
               v.default_sell_price,
               v.sell_price_inc_tax,
               CASE
                 WHEN p.type = "combo" AND EXISTS (
                   SELECT 1 FROM combo_product_items ci0 WHERE ci0.business_id = p.business_id AND ci0.product_id = p.id
                 ) THEN COALESCE((
                   SELECT MIN(FLOOR(COALESCE(vld_c.qty_available, 0) / GREATEST(0.0001, ci.quantity)))
                   FROM combo_product_items ci
                   INNER JOIN products pc ON pc.id = ci.component_product_id AND pc.business_id = p.business_id
                   LEFT JOIN variation_location_details vld_c ON vld_c.variation_id = ci.component_variation_id' . ($locationId > 0 ? ' AND vld_c.location_id = :loc_combo' : '') . '
                   WHERE ci.business_id = p.business_id AND ci.product_id = p.id AND pc.enable_stock = 1
                 ), 0)
                 ELSE COALESCE((SELECT SUM(vld.qty_available) FROM variation_location_details vld WHERE vld.product_id = p.id' . ($locationId > 0 ? ' AND vld.location_id = :loc_sum' : '') . '), 0)
               END AS current_stock,
               CASE
                 WHEN p.type = "combo" AND COALESCE(v.default_purchase_price, 0) <= 0 THEN COALESCE((
                   SELECT SUM(ci.quantity * COALESCE(vc.default_purchase_price, 0))
                   FROM combo_product_items ci
                   INNER JOIN variations vc ON vc.id = ci.component_variation_id
                   WHERE ci.business_id = p.business_id AND ci.product_id = p.id
                 ), 0)
                 ELSE COALESCE(v.default_purchase_price, 0)
               END AS computed_purchase_price,
               (SELECT GROUP_CONCAT(DISTINCT bl.name SEPARATOR ", ") FROM variation_location_details vld2 INNER JOIN business_locations bl ON bl.id = vld2.location_id WHERE vld2.product_id = p.id) AS location_names,
               COALESCE((SELECT SUM(tsl.quantity) FROM transaction_sell_lines tsl INNER JOIN transactions t ON t.id = tsl.transaction_id WHERE tsl.product_id = p.id AND t.type = "sell" AND t.status = "final"), 0) AS total_sold_units,
               COALESCE((SELECT SUM(pl_tr.quantity) FROM purchase_lines pl_tr INNER JOIN transactions t_tr ON t_tr.id = pl_tr.transaction_id WHERE pl_tr.product_id = p.id AND t_tr.type = "stock_transfer" AND t_tr.transfer_parent_id IS NULL AND t_tr.status = "completed"), 0) AS total_transferred_units,
               COALESCE((SELECT SUM(sal.quantity) FROM stock_adjustment_lines sal WHERE sal.product_id = p.id), 0) AS total_adjusted_units,
               COALESCE((SELECT GROUP_CONCAT(DISTINCT NULLIF(pl_lot.lot_number, "") SEPARATOR ", ") FROM purchase_lines pl_lot WHERE pl_lot.product_id = p.id), "") AS lot_numbers
        FROM products p
        LEFT JOIN units u ON u.id = p.unit_id
        LEFT JOIN categories c ON c.id = p.category_id
        LEFT JOIN categories sc ON sc.id = p.sub_category_id
        LEFT JOIN brands b ON b.id = p.brand_id
        LEFT JOIN tax_rates tr ON tr.id = p.tax_id
        LEFT JOIN variations v ON v.id = (SELECT MIN(v2.id) FROM variations v2 WHERE v2.product_id = p.id)
        WHERE p.business_id = :biz';

$params = [':biz' => $businessId];
if ($locationId > 0) {
    $params[':loc_sum'] = $locationId;
    $params[':loc_combo'] = $locationId;
    $sql .= ' AND EXISTS (SELECT 1 FROM variation_location_details vld_f WHERE vld_f.product_id = p.id AND vld_f.location_id = :loc_filter)';
    $params[':loc_filter'] = $locationId;
}
if ($categoryId > 0) {
    $sql .= ' AND p.category_id = :cat';
    $params[':cat'] = $categoryId;
}
if ($brandId > 0) {
    $sql .= ' AND p.brand_id = :brand';
    $params[':brand'] = $brandId;
}
if ($unitId > 0) {
    $sql .= ' AND p.unit_id = :unit';
    $params[':unit'] = $unitId;
}
if ($type !== '') {
    $sql .= ' AND p.type = :ptype';
    $params[':ptype'] = $type;
}
if ($taxId > 0) {
    $sql .= ' AND p.tax_id = :tax_f';
    $params[':tax_f'] = $taxId;
}
if ($activeState === 'active') {
    $sql .= ' AND COALESCE(p.is_inactive, 0) = 0';
} elseif ($activeState === 'inactive') {
    $sql .= ' AND COALESCE(p.is_inactive, 0) = 1';
}
if ($notForSelling === '1') {
    $sql .= ' AND COALESCE(p.not_for_selling, 0) = 1';
} elseif ($notForSelling === '0') {
    $sql .= ' AND COALESCE(p.not_for_selling, 0) = 0';
}
if ($search !== '') {
    $sql .= ' AND (p.name LIKE :s1 OR p.sku LIKE :s2)';
    $like = '%' . $search . '%';
    $params[':s1'] = $like;
    $params[':s2'] = $like;
}

$sql .= ' ORDER BY p.id ASC';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);

$products = array_map(function (array $row): array {
    $qty = (float) $row['current_stock'];
    $pp  = (float) ($row['computed_purchase_price'] ?? $row['default_purchase_price']);
    if (($row['type'] ?? '') === 'combo' && (float) $row['default_purchase_price'] <= 0 && $pp > 0) {
        $row['default_purchase_price'] = number_format($pp, 4, '.', '');
    }
    $sp  = (float) $row['default_sell_price'];
    $row['stock_value_purchase'] = $qty * $pp;
    $row['stock_value_sale']     = $qty * $sp;
    $row['potential_profit']     = max(0, ($qty * $sp) - ($qty * $pp));
    $row['custom_fields_json']   = is_string($row['custom_fields_json'])
        ? (json_decode($row['custom_fields_json'], true) ?? [])
        : [];
    return $row;
}, $stmt->fetchAll());

$locStmt  = $pdo->prepare('SELECT id, location_id, name FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC');
$locStmt->execute([':biz' => $businessId]);
$catStmt  = $pdo->prepare('SELECT id, name, parent_id FROM categories WHERE business_id = :biz ORDER BY id ASC');
$catStmt->execute([':biz' => $businessId]);
$brandStmt = $pdo->prepare('SELECT id, name FROM brands WHERE business_id = :biz ORDER BY id ASC');
$brandStmt->execute([':biz' => $businessId]);
$unitStmt = $pdo->prepare('SELECT id, actual_name, short_name FROM units WHERE business_id = :biz ORDER BY id ASC');
$unitStmt->execute([':biz' => $businessId]);
$taxStmt  = $pdo->prepare('SELECT id, name, amount FROM tax_rates WHERE business_id = :biz ORDER BY id ASC');
$taxStmt->execute([':biz' => $businessId]);
$warStmt  = $pdo->prepare('SELECT id, name FROM warranties WHERE business_id = :biz ORDER BY id ASC');
$warStmt->execute([':biz' => $businessId]);

Response::json([
    'products' => $products,
    'meta'     => [
        'locations'  => $locStmt->fetchAll(),
        'categories' => $catStmt->fetchAll(),
        'brands'     => $brandStmt->fetchAll(),
        'units'      => $unitStmt->fetchAll(),
        'tax_rates'  => $taxStmt->fetchAll(),
        'warranties' => $warStmt->fetchAll(),
    ],
]);

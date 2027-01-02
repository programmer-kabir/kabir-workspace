<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'product.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

$stmt = $pdo->prepare('SELECT * FROM products WHERE id = :id AND business_id = :biz LIMIT 1');
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$product = $stmt->fetch();

if (!$product) {
    Response::error('Product not found.', 404);
}

$product['custom_fields_json'] = is_string($product['custom_fields_json'])
    ? (json_decode($product['custom_fields_json'], true) ?? [])
    : [];
$product['sub_unit_ids'] = !empty($product['sub_unit_ids'])
    ? array_values(array_filter(array_map('intval', explode(',', (string) $product['sub_unit_ids']))))
    : [];

$varStmt = $pdo->prepare('SELECT * FROM variations WHERE product_id = :pid ORDER BY id ASC');
$varStmt->execute([':pid' => $id]);
$variations = $varStmt->fetchAll();

$locStmt = $pdo->prepare('SELECT DISTINCT location_id FROM variation_location_details WHERE product_id = :pid');
$locStmt->execute([':pid' => $id]);
$locationIds = array_map('intval', array_column($locStmt->fetchAll(), 'location_id'));

$comboItems = [];
if (($product['type'] ?? '') === 'combo') {
    $cStmt = $pdo->prepare(
        'SELECT ci.id, ci.component_product_id, ci.component_variation_id, ci.quantity,
                p.name AS product_name, p.sku, v.name AS variation_name, v.sub_sku,
                v.default_purchase_price, v.default_sell_price
         FROM combo_product_items ci
         INNER JOIN products p ON p.id = ci.component_product_id
         INNER JOIN variations v ON v.id = ci.component_variation_id
         WHERE ci.business_id = :biz AND ci.product_id = :pid
         ORDER BY ci.id ASC'
    );
    $cStmt->execute([':biz' => $businessId, ':pid' => $id]);
    $comboItems = $cStmt->fetchAll();
}

Response::json([
    'product'      => $product,
    'variations'   => $variations,
    'location_ids' => $locationIds,
    'combo_items'  => $comboItems,
]);

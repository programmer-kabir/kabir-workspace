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

$varStmt = $pdo->prepare('SELECT * FROM variations WHERE product_id = :pid ORDER BY id ASC');
$varStmt->execute([':pid' => $id]);
$variations = $varStmt->fetchAll();

$locStmt = $pdo->prepare('SELECT DISTINCT location_id FROM variation_location_details WHERE product_id = :pid');
$locStmt->execute([':pid' => $id]);
$locationIds = array_map('intval', array_column($locStmt->fetchAll(), 'location_id'));

Response::json([
    'product'      => $product,
    'variations'   => $variations,
    'location_ids' => $locationIds,
]);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'product.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$q          = trim((string) ($_GET['q'] ?? ''));

$sql = 'SELECT p.id AS product_id, p.name AS product_name, p.sku, p.barcode_type,
               v.id AS variation_id, v.name AS variation_name, v.sub_sku,
               v.default_sell_price, v.sell_price_inc_tax,
               COALESCE((
                   SELECT GROUP_CONCAT(DISTINCT NULLIF(pl.lot_number, "") SEPARATOR ", ")
                   FROM purchase_lines pl
                   INNER JOIN transactions tx_l ON tx_l.id = pl.transaction_id
                   WHERE pl.variation_id = v.id AND tx_l.business_id = :biz_lot
               ), "") AS lot_numbers
        FROM products p
        INNER JOIN variations v ON v.product_id = p.id
        WHERE p.business_id = :biz';
$params = [':biz' => $businessId, ':biz_lot' => $businessId];

if ($q !== '') {
    $sql .= ' AND (p.name LIKE :q1 OR p.sku LIKE :q2 OR v.sub_sku LIKE :q3)';
    $like = '%' . $q . '%';
    $params[':q1'] = $like;
    $params[':q2'] = $like;
    $params[':q3'] = $like;
}

$sql .= ' ORDER BY p.id DESC LIMIT 25';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$items = $stmt->fetchAll();

// Attach selling price group overrides
$spgStmt = $pdo->prepare('SELECT id, name FROM selling_price_groups WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC');
$spgStmt->execute([':biz' => $businessId]);
$priceGroups = $spgStmt->fetchAll();

$gpMap = [];
$gpStmt = $pdo->prepare(
    'SELECT vgp.variation_id, vgp.price_group_id, vgp.price_inc_tax
     FROM variation_group_prices vgp
     INNER JOIN selling_price_groups spg ON spg.id = vgp.price_group_id
     WHERE spg.business_id = :biz'
);
$gpStmt->execute([':biz' => $businessId]);
foreach ($gpStmt->fetchAll() as $gp) {
    $gpMap[(int) $gp['variation_id']][(int) $gp['price_group_id']] = (float) $gp['price_inc_tax'];
}

foreach ($items as &$item) {
    $item['group_prices'] = $gpMap[(int) $item['variation_id']] ?? [];
}

$bcStmt = $pdo->prepare(
    'SELECT * FROM barcode_settings WHERE business_id = :biz OR business_id IS NULL ORDER BY is_default DESC, id ASC'
);
$bcStmt->execute([':biz' => $businessId]);

Response::json([
    'items'            => $items,
    'price_groups'     => $priceGroups,
    'barcode_settings' => $bcStmt->fetchAll(),
]);

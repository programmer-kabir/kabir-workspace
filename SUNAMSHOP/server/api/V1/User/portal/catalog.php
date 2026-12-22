<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('user');
$businessId = (int) ($authUser['business_id'] ?? 1);
$pdo        = Database::connection();

$search        = trim((string) ($_GET['search'] ?? ''));
$categoryId    = (int) ($_GET['category_id'] ?? 0);
$subCategoryId = (int) ($_GET['sub_category_id'] ?? 0);

$where  = ['p.business_id = :biz', 'p.is_inactive = 0', 'p.not_for_selling = 0'];
$params = [':biz' => $businessId];

if ($search !== '') {
    $where[]        = '(p.name LIKE :s1 OR p.sku LIKE :s2)';
    $params[':s1']  = '%' . $search . '%';
    $params[':s2']  = '%' . $search . '%';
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

$sql = "
    SELECT p.id AS product_id, p.name, p.name_en, p.description, p.description_en, p.sku, p.image, p.enable_stock,
           c.name AS category_name, u.short_name AS unit_name,
           v.id AS variation_id, v.name AS variation_name,
           v.sell_price_inc_tax AS price,
           COALESCE(vld.qty_available, 0) AS stock_qty
    FROM products p
    INNER JOIN variations v ON v.product_id = p.id
    LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = 1
    LEFT JOIN categories c ON c.id = p.category_id
    LEFT JOIN units u ON u.id = p.unit_id
    WHERE {$whereSql}
    ORDER BY (COALESCE(vld.qty_available, 0) > 0) DESC, p.name ASC
    LIMIT 100
";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$products = $stmt->fetchAll(PDO::FETCH_ASSOC);

foreach ($products as &$p) {
    $p['product_id']   = (int) $p['product_id'];
    $p['variation_id'] = (int) $p['variation_id'];
    $p['price']        = round((float) $p['price'], 2);
    $p['stock_qty']    = (float) $p['stock_qty'];
    $p['enable_stock'] = (int) $p['enable_stock'];
}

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
    'products'   => $products,
    'categories' => $categories,
]);

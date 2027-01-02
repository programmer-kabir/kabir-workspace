<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('user');
$userId     = (int) $authUser['id'];
$businessId = (int) $authUser['business_id'];
$pdo        = Database::connection();
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';

$fetchWishlist = static function (PDO $pdo, int $bizId, int $uid): array {
    $stmt = $pdo->prepare(
        'SELECT w.product_id, p.name, p.name_en, p.sku, p.image, v.sell_price_inc_tax AS sell_price
         FROM user_wishlists w
         INNER JOIN products p ON p.id = w.product_id
         INNER JOIN variations v ON v.product_id = p.id
         WHERE w.business_id = :biz AND w.user_id = :uid AND p.is_inactive = 0
         GROUP BY w.product_id
         ORDER BY w.created_at DESC'
    );
    $stmt->execute([':biz' => $bizId, ':uid' => $uid]);
    $items = [];
    $ids   = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
        $pid = (int) $r['product_id'];
        $ids[] = $pid;
        $items[] = [
            'product_id' => $pid,
            'name'       => (string) $r['name'],
            'name_en'    => (string) ($r['name_en'] ?? ''),
            'sku'        => (string) $r['sku'],
            'image'      => !empty($r['image']) ? (string) $r['image'] : null,
            'sell_price' => round((float) ($r['sell_price'] ?? 0), 2),
        ];
    }
    return ['items' => $items, 'product_ids' => $ids, 'count' => count($items)];
};

if ($method === 'GET') {
    Response::json($fetchWishlist($pdo, $businessId, $userId));
}

if ($method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$input     = Response::requestJson();
$productId = (int) ($input['product_id'] ?? 0);
if ($productId <= 0) {
    Response::error('Valid product_id is required.', 422);
}

$chk = $pdo->prepare(
    'SELECT id FROM user_wishlists WHERE business_id = :biz AND user_id = :uid AND product_id = :pid LIMIT 1'
);
$chk->execute([':biz' => $businessId, ':uid' => $userId, ':pid' => $productId]);
if ($chk->fetchColumn()) {
    $pdo->prepare('DELETE FROM user_wishlists WHERE business_id = :biz AND user_id = :uid AND product_id = :pid')
        ->execute([':biz' => $businessId, ':uid' => $userId, ':pid' => $productId]);
    $data = $fetchWishlist($pdo, $businessId, $userId);
    $data['saved'] = false;
    Response::json($data);
}

$pChk = $pdo->prepare('SELECT id FROM products WHERE id = :pid AND business_id = :biz AND is_inactive = 0 LIMIT 1');
$pChk->execute([':pid' => $productId, ':biz' => $businessId]);
if (!$pChk->fetchColumn()) {
    Response::error('Product not found.', 404);
}

$pdo->prepare('INSERT IGNORE INTO user_wishlists (business_id, user_id, product_id) VALUES (:biz, :uid, :pid)')
    ->execute([':biz' => $businessId, ':uid' => $userId, ':pid' => $productId]);

$data = $fetchWishlist($pdo, $businessId, $userId);
$data['saved'] = true;
Response::json($data);

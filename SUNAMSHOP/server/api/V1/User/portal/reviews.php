<?php

declare(strict_types=1);

$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$authUser   = AuthMiddleware::requireAuth('user');
$businessId = (int) ($authUser['business_id'] ?? 1);
$userId     = (int) ($authUser['user_id'] ?? $authUser['id'] ?? 0);
$reviewerName = trim((string) ($authUser['name'] ?? $authUser['username'] ?? 'Customer'));
$pdo        = Database::connection();

if ($method === 'GET') {
    $productId = (int) ($_GET['product_id'] ?? 0);
    if ($productId <= 0) {
        Response::error('Invalid product_id.', 422);
    }

    $stmt = $pdo->prepare(
        'SELECT id, product_id, user_id, reviewer_name, rating, comment, created_at
         FROM product_reviews
         WHERE business_id = :biz AND product_id = :pid
         ORDER BY created_at DESC
         LIMIT 50'
    );
    $stmt->execute([':biz' => $businessId, ':pid' => $productId]);
    $reviews = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $total = count($reviews);
    $sum   = 0;
    foreach ($reviews as &$r) {
        $r['id']         = (int) $r['id'];
        $r['product_id'] = (int) $r['product_id'];
        $r['user_id']    = (int) $r['user_id'];
        $r['rating']     = (int) $r['rating'];
        $sum += $r['rating'];
    }

    Response::json([
        'reviews'       => $reviews,
        'total_reviews' => $total,
        'avg_rating'    => $total > 0 ? round($sum / $total, 1) : 0,
    ]);
}

if ($method === 'POST') {
    $input     = Response::requestJson();
    $productId = (int) ($input['product_id'] ?? 0);
    $rating    = (int) ($input['rating'] ?? 0);
    $comment   = trim((string) ($input['comment'] ?? ''));

    if ($productId <= 0 || $rating < 1 || $rating > 5) {
        Response::error('Product ID and rating (1-5) are required.', 422);
    }

    $pChk = $pdo->prepare('SELECT id FROM products WHERE id = :pid AND business_id = :biz LIMIT 1');
    $pChk->execute([':pid' => $productId, ':biz' => $businessId]);
    if (!$pChk->fetchColumn()) {
        Response::error('Product not found.', 404);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO product_reviews (business_id, product_id, user_id, reviewer_name, rating, comment)
         VALUES (:biz, :pid, :uid, :rname, :rating, :comment)
         ON DUPLICATE KEY UPDATE
           reviewer_name = VALUES(reviewer_name),
           rating = VALUES(rating),
           comment = VALUES(comment),
           updated_at = CURRENT_TIMESTAMP'
    );
    $stmt->execute([
        ':biz'     => $businessId,
        ':pid'     => $productId,
        ':uid'     => $userId,
        ':rname'   => $reviewerName,
        ':rating'  => $rating,
        ':comment' => $comment !== '' ? $comment : null,
    ]);

    Response::json(['message' => 'Review saved successfully.']);
}

Response::error('Method not allowed.', 405);

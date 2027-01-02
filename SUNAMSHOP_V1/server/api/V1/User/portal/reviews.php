<?php

declare(strict_types=1);

$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$authUser   = AuthMiddleware::requireAuth('user');
$businessId = (int) ($authUser['business_id'] ?? 1);
$userId       = (int) ($authUser['user_id'] ?? $authUser['id'] ?? 0);
$reviewerName = trim(trim((string) ($authUser['first_name'] ?? '')) . ' ' . trim((string) ($authUser['last_name'] ?? '')));
if ($reviewerName === '') {
    $reviewerName = 'Customer';
}
$pdo          = Database::connection();

try {
    if ($method === 'GET') {
        $productId = (int) ($_GET['product_id'] ?? 0);
        if ($productId <= 0) {
            Response::error('Invalid product_id.', 422);
        }

        $aggStmt = $pdo->prepare(
            'SELECT COUNT(*) AS total_reviews, COALESCE(AVG(rating), 0) AS avg_rating
             FROM product_reviews
             WHERE business_id = :biz AND product_id = :pid'
        );
        $aggStmt->execute([':biz' => $businessId, ':pid' => $productId]);
        $aggRow = $aggStmt->fetch(PDO::FETCH_ASSOC) ?: ['total_reviews' => 0, 'avg_rating' => 0];

        $stmt = $pdo->prepare(
            'SELECT id, product_id, reviewer_name, rating, comment, created_at
             FROM product_reviews
             WHERE business_id = :biz AND product_id = :pid
             ORDER BY created_at DESC
             LIMIT 50'
        );
        $stmt->execute([':biz' => $businessId, ':pid' => $productId]);
        $reviews = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($reviews as &$r) {
            $r['id']         = (int) $r['id'];
            $r['product_id'] = (int) $r['product_id'];
            $r['rating']     = (int) $r['rating'];
        }
        unset($r);

        $totalReviews = (int) ($aggRow['total_reviews'] ?? 0);
        Response::json([
            'reviews'       => $reviews,
            'total_reviews' => $totalReviews,
            'avg_rating'    => $totalReviews > 0 ? round((float) ($aggRow['avg_rating'] ?? 0), 1) : 0,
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

        if (mb_strlen($comment) > 1000) {
            Response::error('Review comment cannot exceed 1000 characters.', 422);
        }

        $pChk = $pdo->prepare('SELECT id FROM products WHERE id = :pid AND business_id = :biz AND is_inactive = 0 AND not_for_selling = 0 LIMIT 1');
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
} catch (PDOException $e) {
    if ($e->getCode() === '42S02') {
        if ($method === 'GET') {
            Response::json([
                'reviews'       => [],
                'total_reviews' => 0,
                'avg_rating'    => 0,
                'unavailable'   => true,
            ]);
        }
        Response::error('Product reviews are temporarily unavailable. Please run the product_reviews SQL migration.', 503);
    }
    error_log('Product reviews PDO error: ' . $e->getMessage());
    Response::error('Unable to process product review right now.', 500);
}

Response::error('Method not allowed.', 405);

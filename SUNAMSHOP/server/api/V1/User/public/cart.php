<?php

declare(strict_types=1);

$pdo = Database::connection();

// Resolve active business & default location
$bizStmt    = $pdo->query('SELECT id FROM businesses WHERE is_active = 1 ORDER BY id ASC LIMIT 1');
$businessId = (int) ($bizStmt ? $bizStmt->fetchColumn() : 1) ?: 1;
$locStmt    = $pdo->prepare('SELECT id FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC LIMIT 1');
$locStmt->execute([':biz' => $businessId]);
$locationId = (int) ($locStmt->fetchColumn() ?: 1) ?: 1;

// Optional bearer auth resolution (does not block guest carts)
$resolveUser = static function (PDO $pdo): ?int {
    $hdr = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
    if (!preg_match('/^Bearer\s+([a-f0-9]{32,128})$/i', trim($hdr), $m)) {
        return null;
    }
    $hash = hash('sha256', $m[1]);
    $stmt = $pdo->prepare(
        "SELECT user_id FROM personal_access_tokens
         WHERE token_hash = :h AND guard_scope = 'user'
           AND (expires_at IS NULL OR expires_at > NOW())
         LIMIT 1"
    );
    $stmt->execute([':h' => $hash]);
    $uid = (int) ($stmt->fetchColumn() ?: 0);
    return $uid > 0 ? $uid : null;
};

$userId = $resolveUser($pdo);
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$input  = $method === 'POST' ? Response::requestJson() : [];

$rawGuest   = trim((string) ($_GET['guest_token'] ?? $_SERVER['HTTP_X_GUEST_TOKEN'] ?? $input['guest_token'] ?? ''));
$guestToken = ($rawGuest !== '' && preg_match('/^[a-zA-Z0-9_-]{8,64}$/', $rawGuest)) ? $rawGuest : '';

if (!$userId && $guestToken === '') {
    if ($method === 'GET') {
        Response::json(['items' => [], 'subtotal' => 0.0, 'total_qty' => 0.0, 'count' => 0]);
    }
    Response::error('guest_token or user login is required.', 422);
}

$fetchCart = static function (PDO $pdo, int $bizId, int $locId, ?int $uid, string $gt): array {
    if ($uid) {
        $where  = 'uc.business_id = :biz AND uc.user_id = :uid';
        $params = [':biz' => $bizId, ':lid' => $locId, ':uid' => $uid];
    } else {
        $where  = 'uc.business_id = :biz AND uc.guest_token = :gt AND uc.user_id IS NULL';
        $params = [':biz' => $bizId, ':lid' => $locId, ':gt' => $gt];
    }

    $sql = "SELECT uc.product_id, uc.quantity,
                   p.name, p.name_en, p.sku, p.image, p.is_inactive, p.not_for_selling,
                   u.short_name AS unit_name,
                   v.sell_price_inc_tax AS sell_price,
                   COALESCE(vld.qty_available, 0) AS qty_available
            FROM user_carts uc
            INNER JOIN products p ON p.id = uc.product_id
            INNER JOIN variations v ON v.product_id = p.id
            LEFT JOIN units u ON u.id = p.unit_id
            LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :lid
            WHERE {$where}
            GROUP BY uc.product_id
            ORDER BY uc.updated_at DESC";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);

    $items    = [];
    $subtotal = 0.0;
    $totalQty = 0.0;
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
        $qty   = round((float) $r['quantity'], 3);
        $price = round((float) ($r['sell_price'] ?? 0), 2);
        $avail = (float) ($r['qty_available'] ?? 0);
        $line  = round($qty * $price, 2);
        $subtotal += $line;
        $totalQty += $qty;
        $items[] = [
            'product_id' => (int) $r['product_id'],
            'name'       => (string) $r['name'],
            'name_en'    => (string) ($r['name_en'] ?? ''),
            'sku'        => (string) $r['sku'],
            'unit'       => (string) ($r['unit_name'] ?? 'pc'),
            'image'      => !empty($r['image']) ? (string) $r['image'] : null,
            'sell_price' => $price,
            'quantity'   => $qty,
            'line_total' => $line,
            'in_stock'   => $avail > 0 && (int) $r['is_inactive'] === 0 && (int) $r['not_for_selling'] === 0,
        ];
    }

    return [
        'items'     => $items,
        'subtotal'  => round($subtotal, 2),
        'total_qty' => round($totalQty, 3),
        'count'     => count($items),
    ];
};

if ($method === 'GET') {
    Response::json($fetchCart($pdo, $businessId, $locationId, $userId, $guestToken));
}

if ($method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$action    = trim((string) ($input['action'] ?? 'add'));
$productId = (int) ($input['product_id'] ?? 0);
$quantity  = round((float) ($input['quantity'] ?? 1), 3);

if ($action === 'clear') {
    if ($userId) {
        $pdo->prepare('DELETE FROM user_carts WHERE business_id = :biz AND user_id = :uid')
            ->execute([':biz' => $businessId, ':uid' => $userId]);
    } else {
        $pdo->prepare('DELETE FROM user_carts WHERE business_id = :biz AND guest_token = :gt AND user_id IS NULL')
            ->execute([':biz' => $businessId, ':gt' => $guestToken]);
    }
    Response::json($fetchCart($pdo, $businessId, $locationId, $userId, $guestToken));
}

if ($action === 'merge') {
    if (!$userId) {
        Response::error('Login required to merge cart.', 401);
    }
    if ($guestToken !== '') {
        $gStmt = $pdo->prepare(
            'SELECT product_id, quantity FROM user_carts
             WHERE business_id = :biz AND guest_token = :gt AND user_id IS NULL'
        );
        $gStmt->execute([':biz' => $businessId, ':gt' => $guestToken]);
        $gRows = $gStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        if (!empty($gRows)) {
            $mStmt = $pdo->prepare(
                'INSERT INTO user_carts (business_id, user_id, guest_token, product_id, quantity)
                 VALUES (:biz, :uid, NULL, :pid, :qty)
                 ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity), updated_at = NOW()'
            );
            foreach ($gRows as $gr) {
                $mStmt->execute([
                    ':biz' => $businessId,
                    ':uid' => $userId,
                    ':pid' => (int) $gr['product_id'],
                    ':qty' => (float) $gr['quantity'],
                ]);
            }
            $pdo->prepare('DELETE FROM user_carts WHERE business_id = :biz AND guest_token = :gt AND user_id IS NULL')
                ->execute([':biz' => $businessId, ':gt' => $guestToken]);
        }
    }
    Response::json($fetchCart($pdo, $businessId, $locationId, $userId, $guestToken));
}

if ($productId <= 0) {
    Response::error('Valid product_id is required.', 422);
}

if ($action === 'remove' || ($action === 'update' && $quantity <= 0)) {
    if ($userId) {
        $pdo->prepare('DELETE FROM user_carts WHERE business_id = :biz AND user_id = :uid AND product_id = :pid')
            ->execute([':biz' => $businessId, ':uid' => $userId, ':pid' => $productId]);
    } else {
        $pdo->prepare('DELETE FROM user_carts WHERE business_id = :biz AND guest_token = :gt AND user_id IS NULL AND product_id = :pid')
            ->execute([':biz' => $businessId, ':gt' => $guestToken, ':pid' => $productId]);
    }
    Response::json($fetchCart($pdo, $businessId, $locationId, $userId, $guestToken));
}

// Validate product exists and is sellable
$pChk = $pdo->prepare(
    'SELECT id FROM products WHERE id = :pid AND business_id = :biz AND is_inactive = 0 AND not_for_selling = 0 LIMIT 1'
);
$pChk->execute([':pid' => $productId, ':biz' => $businessId]);
if (!$pChk->fetchColumn()) {
    Response::error('Product is not available.', 404);
}

$qty = max(1.0, min(999.0, $quantity));

if ($action === 'update') {
    if ($userId) {
        $stmt = $pdo->prepare(
            'INSERT INTO user_carts (business_id, user_id, guest_token, product_id, quantity)
             VALUES (:biz, :uid, NULL, :pid, :qty)
             ON DUPLICATE KEY UPDATE quantity = VALUES(quantity), updated_at = NOW()'
        );
        $stmt->execute([':biz' => $businessId, ':uid' => $userId, ':pid' => $productId, ':qty' => $qty]);
    } else {
        $stmt = $pdo->prepare(
            'INSERT INTO user_carts (business_id, user_id, guest_token, product_id, quantity)
             VALUES (:biz, NULL, :gt, :pid, :qty)
             ON DUPLICATE KEY UPDATE quantity = VALUES(quantity), updated_at = NOW()'
        );
        $stmt->execute([':biz' => $businessId, ':gt' => $guestToken, ':pid' => $productId, ':qty' => $qty]);
    }
} else {
    // action === 'add'
    if ($userId) {
        $stmt = $pdo->prepare(
            'INSERT INTO user_carts (business_id, user_id, guest_token, product_id, quantity)
             VALUES (:biz, :uid, NULL, :pid, :qty)
             ON DUPLICATE KEY UPDATE quantity = LEAST(999, quantity + VALUES(quantity)), updated_at = NOW()'
        );
        $stmt->execute([':biz' => $businessId, ':uid' => $userId, ':pid' => $productId, ':qty' => $qty]);
    } else {
        $stmt = $pdo->prepare(
            'INSERT INTO user_carts (business_id, user_id, guest_token, product_id, quantity)
             VALUES (:biz, NULL, :gt, :pid, :qty)
             ON DUPLICATE KEY UPDATE quantity = LEAST(999, quantity + VALUES(quantity)), updated_at = NOW()'
        );
        $stmt->execute([':biz' => $businessId, ':gt' => $guestToken, ':pid' => $productId, ':qty' => $qty]);
    }
}

Response::json($fetchCart($pdo, $businessId, $locationId, $userId, $guestToken));

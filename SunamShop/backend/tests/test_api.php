<?php
declare(strict_types=1);

define('SUNAM_TESTING', true);

require_once __DIR__ . '/../core/Database.php';
require_once __DIR__ . '/../core/Response.php';
$db = \SunamShop\Core\Database::getConnection();
$adminHash = password_hash('AdminPassword123#', PASSWORD_BCRYPT);
$db->prepare('UPDATE users SET password_hash = ? WHERE phone = "01700000000"')->execute([$adminHash]);

/**
 * SUNAM SHOP — Backend API Integration Test Suite
 */

function runRequest(string $method, string $uri, array $body = [], ?string $token = null, array $extraHeaders = []): array
{
    \SunamShop\Core\Response::$hasResponded = false;
    // Reset superglobals
    $_SERVER['REQUEST_METHOD'] = $method;
    $_SERVER['REQUEST_URI'] = $uri;
    $_GET = [];
    $_POST = [];
    unset($_SERVER['HTTP_IDEMPOTENCY_KEY']);
    
    // Setup query params if GET
    $parts = parse_url($uri);
    if (isset($parts['query'])) {
        parse_str($parts['query'], $_GET);
    }
    
    if ($token) {
        $_SERVER['HTTP_AUTHORIZATION'] = 'Bearer ' . $token;
    } else {
        unset($_SERVER['HTTP_AUTHORIZATION']);
    }

    foreach ($extraHeaders as $k => $v) {
        $_SERVER['HTTP_' . strtoupper(str_replace('-', '_', $k))] = $v;
    }

    if (!empty($body)) {
        $_SERVER['CONTENT_TYPE'] = 'application/json';
        $_POST = $body;
    }

    ob_start();
    try {
        require __DIR__ . '/../api/index.php';
    } catch (\Throwable $e) {
        return [
            'success' => false,
            'status_code' => 500,
            'message' => $e->getMessage()
        ];
    }
    $raw = ob_get_clean();
    $decoded = json_decode($raw, true);

    return $decoded ?: ['raw' => $raw];
}

echo "========================================================\n";
echo "SUNAM SHOP — BACKEND INTEGRATION TEST SUITE\n";
echo "========================================================\n\n";

// Test 1: Health Check
echo "[TEST 1] GET /api/v1/health ... ";
$health = runRequest('GET', '/api/v1/health');
if ($health['success'] && $health['data']['database']['connected']) {
    echo "PASS (DB Connected: " . $health['data']['database']['version'] . ")\n";
} else {
    echo "FAIL\n";
    print_r($health);
    exit(1);
}

// Test 2: Delivery Zones
echo "[TEST 2] GET /api/v1/delivery-zones ... ";
$zones = runRequest('GET', '/api/v1/delivery-zones');
if ($zones['success'] && count($zones['data']) >= 2) {
    echo "PASS (" . count($zones['data']) . " zones found, " . count($zones['data'][0]['areas']) . " areas in Zone 1)\n";
} else {
    echo "FAIL\n";
    print_r($zones);
    exit(1);
}

// Test 3: Categories
echo "[TEST 3] GET /api/v1/categories ... ";
$cats = runRequest('GET', '/api/v1/categories');
if ($cats['success'] && count($cats['data']) >= 9) {
    echo "PASS (" . count($cats['data']) . " categories seeded)\n";
} else {
    echo "FAIL\n";
    print_r($cats);
    exit(1);
}

// Test 4: Admin Login
echo "[TEST 4] POST /api/v1/auth/login (Admin User) ... ";
$adminLogin = runRequest('POST', '/api/v1/auth/login', [
    'phone' => '01700000000',
    'password' => 'AdminPassword123#'
]);
if ($adminLogin['success'] && !empty($adminLogin['data']['token'])) {
    $adminToken = $adminLogin['data']['token'];
    echo "PASS (JWT Generated for " . $adminLogin['data']['user']['full_name'] . ")\n";
} else {
    echo "FAIL\n";
    print_r($adminLogin);
    exit(1);
}

// Test 5: Protected Route with Admin Token
echo "[TEST 5] GET /api/v1/auth/me (Protected Route) ... ";
$me = runRequest('GET', '/api/v1/auth/me', [], $adminToken);
if ($me['success'] && $me['data']['role_name'] === 'SUPER_ADMIN') {
    echo "PASS (Authenticated as " . $me['data']['full_name'] . ")\n";
} else {
    echo "FAIL\n";
    print_r($me);
    exit(1);
}

// Test 6: Protected Admin Dashboard Stats
echo "[TEST 6] GET /api/v1/admin/dashboard/stats (Role Guard) ... ";
$stats = runRequest('GET', '/api/v1/admin/dashboard/stats', [], $adminToken);
if ($stats['success'] && isset($stats['data']['today_sales'])) {
    echo "PASS (Sales: ৳" . $stats['data']['today_sales'] . ", Orders: " . $stats['data']['today_orders'] . ")\n";
} else {
    echo "FAIL\n";
    print_r($stats);
    exit(1);
}

// Test 7: Unauthorized Access Without Token
echo "[TEST 7] GET /api/v1/admin/dashboard/stats (Without Token - Must Reject) ... ";
$rejected = runRequest('GET', '/api/v1/admin/dashboard/stats');
if (!$rejected['success'] && $rejected['status_code'] === 401) {
    echo "PASS (Properly Rejected with 401 Unauthorized)\n";
} else {
    echo "FAIL\n";
    print_r($rejected);
    exit(1);
}

// Test 8: Product Filter & Single Product Detail (with images & variants)
echo "[TEST 8] GET /api/v1/products?category_slug=fresh-fish & /products/fresh-ruhi-fish ... ";
$fishList = runRequest('GET', '/api/v1/products?category_slug=fresh-fish');
$fishDetail = runRequest('GET', '/api/v1/products/fresh-ruhi-fish');
if (
    $fishList['success'] && count($fishList['data']) >= 2 &&
    $fishDetail['success'] && !empty($fishDetail['data']['images']) && count($fishDetail['data']['variants']) >= 2
) {
    echo "PASS (" . count($fishList['data']) . " fish products, detail with " . count($fishDetail['data']['variants']) . " variants)\n";
} else {
    echo "FAIL\n";
    print_r($fishList);
    print_r($fishDetail);
    exit(1);
}

// Test 9: Guest Order Placement with Idempotency-Key + Order Tracking
echo "[TEST 9] POST /api/v1/orders (Idempotent Guest Checkout) & Track ... ";
$idemKey = 'test-idem-' . uniqid();
$orderPayload = [
    'customer_name' => 'টেস্ট কাস্টমার',
    'customer_phone' => '01812345678',
    'delivery_zone_id' => 1,
    'area_name' => 'হাসন নগর',
    'delivery_address' => 'বাসা ১২, রোড ৩',
    'payment_method' => 'COD',
    'variable_weight_confirmed' => true,
    'items' => [
        ['product_id' => 1, 'variant_id' => 1, 'quantity' => 1],
        ['product_id' => 3, 'quantity' => 1],
    ],
];
$orderRes = runRequest('POST', '/api/v1/orders', $orderPayload, null, ['Idempotency-Key' => $idemKey]);
$orderReplay = runRequest('POST', '/api/v1/orders', $orderPayload, null, ['Idempotency-Key' => $idemKey]);

if (
    $orderRes['success'] &&
    !empty($orderRes['data']['order_number']) &&
    $orderReplay['success'] &&
    $orderReplay['data']['order_number'] === $orderRes['data']['order_number']
) {
    $ordNum = $orderRes['data']['order_number'];
    $trackRes = runRequest('GET', "/api/v1/orders/{$ordNum}/track");
    if ($trackRes['success'] && $trackRes['data']['order_number'] === $ordNum && count($trackRes['data']['items']) === 2) {
        // Cleanup test order and restore stock
        $db->prepare('DELETE FROM orders WHERE order_number = ?')->execute([$ordNum]);
        $db->prepare('DELETE FROM idempotency_keys WHERE idempotency_key = ?')->execute([$idemKey]);
        $db->prepare('UPDATE inventory SET reserved_stock = 0, available_stock = current_stock WHERE product_id = 3')->execute();
        echo "PASS (Order {$ordNum} created, idempotent replay matched, tracking verified)\n";
    } else {
        echo "FAIL (Tracking failed)\n";
        print_r($trackRes);
        exit(1);
    }
} else {
    echo "FAIL\n";
    print_r($orderRes);
    print_r($orderReplay);
    exit(1);
}

echo "\nALL 9 BACKEND API TESTS PASSED SUCCESSFULLY! 🚀\n";

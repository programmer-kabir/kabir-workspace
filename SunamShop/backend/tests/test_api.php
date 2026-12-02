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
        $db->prepare('UPDATE products SET stock_quantity = (SELECT available_stock FROM inventory WHERE product_id = 3), availability_status = "IN_STOCK" WHERE id = 3')->execute();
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

// Test 10: Order Cancellation & Automatic Stock Release
echo "[TEST 10] Order Lifecycle Cancellation -> Automatic Stock Release ... ";
$cancelOrder = runRequest('POST', '/api/v1/orders', [
    'customer_name' => 'বাতিল টেস্ট',
    'customer_phone' => '01812345679',
    'delivery_zone_id' => 1,
    'delivery_address' => 'নতুনপাড়া',
    'items' => [['product_id' => 3, 'quantity' => 2]],
]);
$cancelId = $cancelOrder['data']['id'] ?? 0;
$afterReserveAvail = (float)$db->query('SELECT available_stock FROM inventory WHERE product_id = 3')->fetchColumn();
$cancelRes = runRequest('PATCH', "/api/v1/admin/orders/{$cancelId}/status", [
    'status' => 'CANCELLED',
    'remarks' => 'Test cancel release',
], $adminToken);
$afterCancelAvail = (float)$db->query('SELECT available_stock FROM inventory WHERE product_id = 3')->fetchColumn();

if ($cancelRes['success'] && $afterReserveAvail === 78.0 && $afterCancelAvail === 80.0) {
    $db->prepare('DELETE FROM orders WHERE id = ?')->execute([$cancelId]);
    $db->prepare('DELETE FROM stock_movements WHERE reference_id = ?')->execute([$cancelOrder['data']['order_number']]);
    echo "PASS (Reserved 80->78, Released 78->80 on CANCELLED)\n";
} else {
    echo "FAIL (Reserve: {$afterReserveAvail}, Release: {$afterCancelAvail})\n";
    print_r($cancelRes);
    exit(1);
}

// Test 11: Dual Sourcing, Variable Weight +10% Guard & Customer Approval -> Delivered
echo "[TEST 11] Variable Weight +10% Guard, Local Sourcing & Delivery Lifecycle ... ";
$vwOrder = runRequest('POST', '/api/v1/orders', [
    'customer_name' => 'রুই মাছ টেস্ট',
    'customer_phone' => '01812345678',
    'delivery_zone_id' => 1,
    'delivery_address' => 'হাসন নগর',
    'variable_weight_confirmed' => true,
    'items' => [
        ['product_id' => 1, 'variant_id' => 1, 'quantity' => 1], // 380
        ['product_id' => 3, 'quantity' => 1],                     // 360 (cost 320)
    ],
]);
$vwId  = $vwOrder['data']['id'];
$vwNum = $vwOrder['data']['order_number'];

runRequest('PATCH', "/api/v1/admin/orders/{$vwId}/status", ['status' => 'CONFIRMED'], $adminToken);
runRequest('PATCH', "/api/v1/admin/orders/{$vwId}/status", ['status' => 'SOURCING'], $adminToken);

$sourcingList = runRequest('GET', '/api/v1/admin/sourcing/pending', [], $adminToken);
$srcRow = array_values(array_filter($sourcingList['data'], fn($r) => (int)$r['order_id'] === $vwId))[0] ?? null;
if (!$srcRow) {
    echo "FAIL (Sourcing row missing)\n";
    exit(1);
}

runRequest('PATCH', "/api/v1/admin/sourcing/{$srcRow['id']}/procure", [
    'supplier_id' => 1,
    'procured_quantity' => 1.20,
    'actual_procured_cost' => 370.00,
], $adminToken);

$fishItemId = (int)$srcRow['order_item_id'];
$weightRes = runRequest('PATCH', "/api/v1/admin/orders/{$vwId}/record-weight", [
    'items' => [['order_item_id' => $fishItemId, 'actual_quantity' => 1.20]],
], $adminToken);

$blockedDispatch = runRequest('PATCH', "/api/v1/admin/orders/{$vwId}/status", [
    'status' => 'READY_FOR_DELIVERY',
], $adminToken);

$custApprove = runRequest('POST', "/api/v1/orders/{$vwNum}/approve-weight", [
    'approved' => true,
    'customer_phone' => '01812345678',
]);

runRequest('PATCH', "/api/v1/admin/orders/{$vwId}/status", ['status' => 'PACKING'], $adminToken);
runRequest('PATCH', "/api/v1/admin/orders/{$vwId}/status", ['status' => 'READY_FOR_DELIVERY'], $adminToken);
runRequest('PATCH', "/api/v1/admin/orders/{$vwId}/status", ['status' => 'OUT_FOR_DELIVERY'], $adminToken);
$deliveredRes = runRequest('PATCH', "/api/v1/admin/orders/{$vwId}/status", ['status' => 'DELIVERED'], $adminToken);

if (
    $weightRes['success'] &&
    $weightRes['data']['weight_approval_status'] === 'PENDING_CUSTOMER' &&
    $weightRes['data']['final_adjusted_amount'] === '846.00' &&
    !$blockedDispatch['success'] && $blockedDispatch['status_code'] === 422 &&
    $custApprove['success'] && $custApprove['data']['weight_approval_status'] === 'APPROVED' &&
    $deliveredRes['success'] && $deliveredRes['data']['order_status'] === 'DELIVERED'
) {
    echo "PASS (Pending block enforced, customer approved ৳846.00, delivered)\n";
} else {
    echo "FAIL\n";
    print_r(compact('weightRes', 'blockedDispatch', 'custApprove', 'deliveredRes'));
    exit(1);
}

// Test 12: Warehouse Purchase Restocking & Supplier Balance
echo "[TEST 12] POST /api/v1/admin/purchases & Inventory Restock ... ";
$purRes = runRequest('POST', '/api/v1/admin/purchases', [
    'supplier_id' => 3,
    'paid_amount' => 1000.00,
    'purchase_date' => date('Y-m-d'),
    'items' => [['product_id' => 3, 'quantity' => 5, 'unit_cost' => 315.00]],
], $adminToken);

if ($purRes['success'] && $purRes['data']['total_amount'] === '1575.00' && $purRes['data']['supplier_balance'] === '575.00') {
    echo "PASS (Purchase ৳1575.00, Supplier due ৳575.00, Stock +5)\n";
} else {
    echo "FAIL\n";
    print_r($purRes);
    exit(1);
}

// Test 13: Exact DECIMAL(12,2) Profit & Loss Math Verification
echo "[TEST 13] GET /api/v1/admin/reports/profit-loss (Exact COGS & Net Profit) ... ";
$expRes = runRequest('POST', '/api/v1/admin/expenses', [
    'expense_category' => 'Packaging',
    'title' => 'Polybag & Ice Pack',
    'amount' => 50.00,
    'expense_date' => date('Y-m-d'),
], $adminToken);

$today = date('Y-m-d');
$pnlRes = runRequest('GET', "/api/v1/admin/reports/profit-loss?start_date={$today}&end_date={$today}", [], $adminToken);

// Expected: Product Rev = 816.00 (456+360), Delivery = 30.00, COGS = 690.00 (370+320), Gross = 126.00, Net = (126+30)-50 = 106.00
if (
    $expRes['success'] &&
    $pnlRes['success'] &&
    $pnlRes['data']['product_revenue'] === '816.00' &&
    $pnlRes['data']['cogs'] === '690.00' &&
    $pnlRes['data']['gross_profit'] === '126.00' &&
    $pnlRes['data']['operating_expenses'] === '50.00' &&
    $pnlRes['data']['net_profit'] === '106.00'
) {
    echo "PASS (Product Rev: ৳816.00, COGS: ৳690.00, Gross: ৳126.00, Net: ৳106.00)\n";
} else {
    echo "FAIL\n";
    print_r($pnlRes);
    exit(1);
}

// Test 14: Admin Catalog CRUD, Settings & Audit Logs
echo "[TEST 14] Admin Product CRUD, Settings & Audit Logs ... ";
$createProd = runRequest('POST', '/api/v1/admin/products', [
    'category_id' => 1,
    'name_bn' => 'টেস্ট ডাল ১ কেজি',
    'name_en' => 'Test Lentil 1kg',
    'cost_price' => 110.00,
    'selling_price' => 140.00,
    'stock_quantity' => 20,
    'sourcing_type' => 'OWN_STOCK',
], $adminToken);
$newProdId = $createProd['data']['id'] ?? 0;
$updProd = runRequest('PUT', "/api/v1/admin/products/{$newProdId}", ['selling_price' => 135.00], $adminToken);
$delProd = runRequest('DELETE', "/api/v1/admin/products/{$newProdId}", [], $adminToken);
$settingsRes = runRequest('GET', '/api/v1/admin/settings', [], $adminToken);
$auditRes = runRequest('GET', '/api/v1/admin/audit-logs?limit=10', [], $adminToken);

if ($createProd['success'] && $updProd['success'] && $delProd['success'] && $settingsRes['success'] && $auditRes['success']) {
    $db->prepare('DELETE FROM products WHERE id = ?')->execute([$newProdId]);
    echo "PASS (Created/Updated/Deleted product #{$newProdId}, Settings & Audit Logs verified)\n";
} else {
    echo "FAIL\n";
    print_r(compact('createProd', 'updProd', 'delProd', 'settingsRes', 'auditRes'));
    exit(1);
}

// Test 15: Delivery Zones/Areas CRUD, Rider Assignment & Rider Privacy Isolation
echo "[TEST 15] Delivery Areas CRUD, Dispatch & Rider Privacy Isolation ... ";
$areaCreate = runRequest('POST', '/api/v1/admin/delivery-areas', [
    'delivery_zone_id' => 1,
    'area_name_bn' => 'টেস্ট মহল্লা',
    'area_name_en' => 'Test Moholla',
    'postal_code' => '3000',
], $adminToken);
$areaId = $areaCreate['data']['id'] ?? 0;
$areaUpd = runRequest('PUT', "/api/v1/admin/delivery-areas/{$areaId}", ['is_active' => 0], $adminToken);
$areaDel = runRequest('DELETE', "/api/v1/admin/delivery-areas/{$areaId}", [], $adminToken);

// Place a fresh OWN_STOCK order (Miniket Rice 1 pack = 360 + 30 delivery = 390.00 COD)
$delOrd = runRequest('POST', '/api/v1/orders', [
    'customer_name' => 'রাইডার টেস্ট গ্রাহক',
    'customer_phone' => '01899998888',
    'delivery_zone_id' => 1,
    'delivery_address' => 'হাসন নগর, সুনামগঞ্জ',
    'payment_method' => 'COD',
    'items' => [['product_id' => 3, 'quantity' => 1]],
], null, ['Idempotency-Key' => 'test-phase5-' . uniqid()]);
$delOrderId = $delOrd['data']['id'] ?? 0;
$delOrderNum = $delOrd['data']['order_number'] ?? '';

runRequest('PATCH', "/api/v1/admin/orders/{$delOrderId}/status", ['status' => 'CONFIRMED'], $adminToken);
runRequest('PATCH', "/api/v1/admin/orders/{$delOrderId}/status", ['status' => 'PACKING'], $adminToken);
runRequest('PATCH', "/api/v1/admin/orders/{$delOrderId}/status", ['status' => 'READY_FOR_DELIVERY'], $adminToken);

// Assign Rider 1 (01711112233)
$ridersList = runRequest('GET', '/api/v1/admin/riders', [], $adminToken);
$rider1 = null;
$rider2 = null;
foreach (($ridersList['data'] ?? []) as $r) {
    if ($r['phone'] === '01711112233') $rider1 = $r;
    if ($r['phone'] === '01722223344') $rider2 = $r;
}
$assignRes = runRequest('POST', "/api/v1/admin/orders/{$delOrderId}/assign-delivery", [
    'rider_user_id' => (int)($rider1['id'] ?? 0),
], $adminToken);
$deliveryId = $assignRes['data']['delivery_id'] ?? 0;

$r1Login = runRequest('POST', '/api/v1/auth/login', ['phone' => '01711112233', 'password' => 'RiderPassword123#']);
$r2Login = runRequest('POST', '/api/v1/auth/login', ['phone' => '01722223344', 'password' => 'RiderPassword123#']);
$r1Token = $r1Login['data']['token'] ?? null;
$r2Token = $r2Login['data']['token'] ?? null;

$r1List = runRequest('GET', '/api/v1/rider/deliveries?status=ACTIVE', [], $r1Token);
$r2Snooping = runRequest('GET', "/api/v1/rider/deliveries/{$deliveryId}", [], $r2Token);
$r2Tamper = runRequest('PATCH', "/api/v1/rider/deliveries/{$deliveryId}/status", ['status' => 'PICKED_UP'], $r2Token);

if (
    $areaCreate['success'] && $areaUpd['success'] && $areaDel['success'] &&
    $assignRes['success'] && $r1Token && $r2Token &&
    $r1List['success'] && count($r1List['data']['deliveries'] ?? []) >= 1 &&
    !$r2Snooping['success'] && $r2Tamper['status_code'] === 403
) {
    echo "PASS (Delivery #{$deliveryId} assigned to Rider 1; Rider 2 privacy isolation 403 enforced)\n";
} else {
    echo "FAIL\n";
    print_r(compact('areaCreate', 'assignRes', 'r1Login', 'r2Snooping', 'r2Tamper'));
    exit(1);
}

// Test 16: Rider Pickup -> Customer Tracking -> Delivered + COD Collection -> Admin Settlement
echo "[TEST 16] Rider Pickup -> Track Rider Info -> COD Delivered & Settlement ... ";
$pickRes = runRequest('PATCH', "/api/v1/rider/deliveries/{$deliveryId}/status", ['status' => 'PICKED_UP'], $r1Token);
$trackRes = runRequest('GET', "/api/v1/orders/{$delOrderNum}/track");
$deliveredRes = runRequest('PATCH', "/api/v1/rider/deliveries/{$deliveryId}/status", [
    'status' => 'DELIVERED',
    'cash_collected' => 390.00,
    'notes' => 'Handed over in person',
], $r1Token);
$settleRes = runRequest('POST', "/api/v1/admin/deliveries/{$deliveryId}/settle-cod", [
    'amount' => 390.00,
    'remarks' => 'Received at Sadar hub',
], $adminToken);

if (
    $pickRes['success'] &&
    $trackRes['success'] && !empty($trackRes['data']['delivery']['rider_name']) &&
    $deliveredRes['success'] && $deliveredRes['data']['cash_collected'] === '390.00' &&
    $settleRes['success'] && $settleRes['data']['remaining_due'] === '0.00'
) {
    echo "PASS (Customer tracked rider, COD ৳390.00 collected & settled)\n";
} else {
    echo "FAIL\n";
    print_r(compact('pickRes', 'trackRes', 'deliveredRes', 'settleRes'));
    exit(1);
}

// Restore clean seed state after test suite
$db->prepare('DELETE FROM deliveries WHERE id = ?')->execute([$deliveryId]);
$db->prepare('DELETE FROM orders WHERE id IN (?, ?)')->execute([$vwId, $delOrderId]);
$db->prepare('DELETE FROM purchases WHERE id = ?')->execute([$purRes['data']['purchase_id']]);
$db->prepare('DELETE FROM expenses WHERE id = ?')->execute([$expRes['data']['id']]);
$db->prepare('DELETE FROM stock_movements WHERE product_id = 3')->execute();
$db->prepare('UPDATE suppliers SET current_balance = 0.00 WHERE id = 3')->execute();
$db->prepare('UPDATE products SET cost_price = 320.00, stock_quantity = 80.00, availability_status = "IN_STOCK" WHERE id = 3')->execute();
$db->prepare('UPDATE inventory SET current_stock = 80.00, reserved_stock = 0.00, available_stock = 80.00 WHERE product_id = 3')->execute();

echo "\nALL 16 BACKEND API & BUSINESS ENGINE TESTS PASSED SUCCESSFULLY! 🚀\n";

<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use PDO;
use RuntimeException;
use SunamShop\Core\Auth;
use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;
use SunamShop\Services\InventoryService;
use SunamShop\Services\VariableWeightService;

final class OrderController
{
    public function store(Request $request): void
    {
        // Optional authentication (supports Guest Checkout & Logged-in Customers)
        $customerId = null;
        $token = $request->getBearerToken() ?? ($_COOKIE['sunam_shop_session'] ?? null);
        if ($token) {
            $payload = Auth::validateJwt($token);
            if ($payload && isset($payload['user_id'])) {
                $customerId = (int)$payload['user_id'];
            }
        }

        $idempotencyKey = trim((string)($request->getHeader('Idempotency-Key') ?? ''));

        $customerName    = trim((string)$request->input('customer_name', ''));
        $customerPhone   = trim((string)$request->input('customer_phone', ''));
        $deliveryZoneId  = (int)$request->input('delivery_zone_id', 0);
        $deliveryAddress = trim((string)$request->input('delivery_address', ''));
        $areaName        = trim((string)$request->input('area_name', ''));
        $paymentMethod   = strtoupper(trim((string)$request->input('payment_method', 'COD')));
        $customerNotes   = trim((string)$request->input('customer_notes', ''));
        $weightConfirmed = (bool)$request->input('variable_weight_confirmed', false);
        $items           = $request->input('items', []);

        if ($customerName === '' || $customerPhone === '' || $deliveryAddress === '') {
            Response::error('গ্রাহকের নাম, মোবাইল নম্বর এবং ডেলিভারি ঠিকানা অবশ্যই দিতে হবে। (Name, phone, and address are required.)', 422);
            return;
        }

        if (!preg_match('/^(\+?88)?01[3-9]\d{8}$/', $customerPhone)) {
            Response::error('সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।', 422);
            return;
        }
        $standardPhone = substr(preg_replace('/^\+?88/', '', $customerPhone), -11);

        if ($deliveryZoneId <= 0) {
            Response::error('অনুগ্রহ করে সুনামগঞ্জ সদরের একটি ডেলিভারি জোন নির্বাচন করুন।', 422);
            return;
        }

        if (!in_array($paymentMethod, ['COD', 'BKASH', 'NAGAD'], true)) {
            Response::error('অবৈধ পেমেন্ট মেথড। ক্যাশ অন ডেলিভারি (COD) নির্বাচন করুন।', 422);
            return;
        }

        if (!is_array($items) || count($items) === 0) {
            Response::error('অর্ডার করতে কার্টে কমপক্ষে একটি পণ্য থাকতে হবে।', 422);
            return;
        }

        $db = Database::getConnection();

        if ($idempotencyKey !== '') {
            $idemStmt = $db->prepare('SELECT response_payload FROM idempotency_keys WHERE idempotency_key = ? LIMIT 1');
            $idemStmt->execute([$idempotencyKey]);
            $existing = $idemStmt->fetch();
            if ($existing && !empty($existing['response_payload'])) {
                $cachedData = json_decode($existing['response_payload'], true);
                if (is_array($cachedData)) {
                    Response::success($cachedData, 'অর্ডার ইতিমধ্যেই গৃহীত হয়েছে। (Idempotent replay)', 200);
                    return;
                }
            }
        }

        try {
            $inventoryService = new InventoryService();

            $orderResult = Database::transaction(function (PDO $tx) use (
                $inventoryService,
                $idempotencyKey,
                $customerId,
                $customerName,
                $standardPhone,
                $deliveryZoneId,
                $deliveryAddress,
                $areaName,
                $paymentMethod,
                $customerNotes,
                $weightConfirmed,
                $items
            ): array {
                if ($idempotencyKey !== '') {
                    $lockIdem = $tx->prepare('SELECT response_payload FROM idempotency_keys WHERE idempotency_key = ? FOR UPDATE');
                    $lockIdem->execute([$idempotencyKey]);
                    $row = $lockIdem->fetch();
                    if ($row && !empty($row['response_payload'])) {
                        $cached = json_decode($row['response_payload'], true);
                        if (is_array($cached)) {
                            return ['replay' => true, 'order' => $cached];
                        }
                    }
                }

                // 1. Validate delivery zone
                $zoneStmt = $tx->prepare('SELECT * FROM delivery_zones WHERE id = ? AND is_active = 1 LIMIT 1');
                $zoneStmt->execute([$deliveryZoneId]);
                $zone = $zoneStmt->fetch();
                if (!$zone) {
                    throw new RuntimeException('নির্বাচিত ডেলিভারি জোনটি সক্রিয় নয় বা পাওয়া যায়নি।', 422);
                }

                $deliveryFee    = number_format((float)$zone['delivery_charge'], 2, '.', '');
                $minOrderAmount = (float)$zone['min_order_amount'];

                $subtotalStr       = '0.00';
                $hasVariableWeight = 0;
                $preparedItems     = [];
                $orderNumber       = 'SS-' . date('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));

                // 2. Process & price items from authoritative DB rows
                foreach ($items as $rawItem) {
                    $productId = (int)($rawItem['product_id'] ?? 0);
                    $variantId = isset($rawItem['variant_id']) && $rawItem['variant_id'] !== null ? (int)$rawItem['variant_id'] : null;
                    $qty       = (float)($rawItem['quantity'] ?? 0);

                    if ($productId <= 0 || $qty <= 0) {
                        throw new RuntimeException('পণ্যের পরিমাণ সঠিক নয়।', 422);
                    }

                    $prodStmt = $tx->prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE');
                    $prodStmt->execute([$productId]);
                    $product = $prodStmt->fetch();

                    if (!$product) {
                        throw new RuntimeException("পণ্য (ID: {$productId}) খুঁজে পাওয়া যায়নি।", 404);
                    }

                    if ($product['availability_status'] === 'OUT_OF_STOCK') {
                        throw new RuntimeException("দুঃখিত, '{$product['name_bn']}' বর্তমানে স্টকে নেই।", 422);
                    }

                    $unitLabel   = $product['unit'];
                    $displayBn   = $product['name_bn'];
                    $displayEn   = $product['name_en'];
                    $basePrice   = (float)$product['selling_price'];
                    $discPrice   = $product['discount_price'] !== null ? (float)$product['discount_price'] : null;
                    $costPrice   = (float)($product['cost_price'] ?? 0);

                    if ($variantId) {
                        $varStmt = $tx->prepare('SELECT * FROM product_variants WHERE id = ? AND product_id = ? LIMIT 1');
                        $varStmt->execute([$variantId, $productId]);
                        $variant = $varStmt->fetch();
                        if (!$variant) {
                            throw new RuntimeException("পণ্যের নির্বাচিত প্যাক/ওজন খুঁজে পাওয়া যায়নি।", 422);
                        }
                        $basePrice  = (float)$variant['price'];
                        $discPrice  = $variant['discount_price'] !== null ? (float)$variant['discount_price'] : null;
                        $unitLabel  = $variant['variant_name_bn'];
                        $displayBn .= ' (' . $variant['variant_name_bn'] . ')';
                        $displayEn .= ' (' . $variant['variant_name_en'] . ')';
                        $unitVal    = (float)$variant['unit_value'] ?: 1.0;
                        // Scale cost proportionally if variant represents multiple base units (e.g. 1.5 KG)
                        if ($unitVal !== 1.0 && $product['unit'] === $variant['unit']) {
                            $costPrice = round($costPrice * $unitVal, 2);
                        }
                    }

                    $unitPriceVal = ($discPrice !== null && $discPrice > 0 && $discPrice < $basePrice) ? $discPrice : $basePrice;
                    $unitPriceStr = number_format($unitPriceVal, 2, '.', '');
                    $qtyStr       = number_format($qty, 2, '.', '');
                    $lineTotalStr = bcmul($unitPriceStr, $qtyStr, 2);
                    $subtotalStr  = bcadd($subtotalStr, $lineTotalStr, 2);

                    $isVarWeight = (int)$product['is_variable_weight'];
                    if ($isVarWeight === 1) {
                        $hasVariableWeight = 1;
                    }

                    // Dual Sourcing Engine: OWN_STOCK reserves strictly, BOTH tries warehouse first then falls back to LOCAL_MARKET
                    $needsLocalSourcing = false;
                    if ($product['sourcing_type'] === 'OWN_STOCK') {
                        $inventoryService->tryReserveStock($tx, $productId, $qty, $orderNumber, true);
                    } elseif ($product['sourcing_type'] === 'BOTH') {
                        $reserved = $inventoryService->tryReserveStock($tx, $productId, $qty, $orderNumber, false);
                        if (!$reserved) {
                            $needsLocalSourcing = true;
                        }
                    } else {
                        $needsLocalSourcing = true;
                    }

                    $preparedItems[] = [
                        'product_id'               => $productId,
                        'product_name_bn'          => $displayBn,
                        'product_name_en'          => $displayEn,
                        'unit'                     => $unitLabel,
                        'unit_price_snapshot'      => $unitPriceStr,
                        'cost_price_snapshot'      => number_format($costPrice, 2, '.', ''),
                        'ordered_quantity'         => $qtyStr,
                        'line_total'               => $lineTotalStr,
                        'sourcing_type'            => $product['sourcing_type'],
                        'needs_local_sourcing'     => $needsLocalSourcing,
                        'is_variable_weight'       => $isVarWeight,
                        'weight_tolerance_percent' => (float)$product['weight_tolerance_percentage'],
                    ];
                }

                // 3. Enforce zone minimum order amount
                if ((float)$subtotalStr < $minOrderAmount) {
                    throw new RuntimeException(
                        "এই ডেলিভারি জোনে সর্বনিম্ন অর্ডার ৳{$minOrderAmount} হতে হবে (আপনার কার্টে রয়েছে ৳{$subtotalStr})।",
                        422
                    );
                }

                if ($hasVariableWeight === 1 && !$weightConfirmed) {
                    throw new RuntimeException(
                        'মাছ/মাংস বা পরিবর্তনশীল ওজনের পণ্যের জন্য +১০% ওজন সমন্বয় শর্তে সম্মতি দিন।',
                        422
                    );
                }

                $fullAddress  = $areaName !== '' ? ($areaName . ' — ' . $deliveryAddress) : $deliveryAddress;
                $totalAmount  = bcadd($subtotalStr, $deliveryFee, 2);
                $weightStatus = $hasVariableWeight ? 'APPROVED' : 'NONE';

                // 4. Insert master order
                $orderStmt = $tx->prepare(
                    'INSERT INTO orders (
                        order_number, customer_id, customer_name, customer_phone,
                        delivery_zone_id, delivery_address, subtotal, delivery_fee,
                        discount_amount, total_amount, has_variable_weight_items,
                        variable_weight_confirmed, weight_approval_status, order_status, payment_method,
                        payment_status, customer_notes, idempotency_key
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0.00, ?, ?, ?, ?, "NEW", ?, "PENDING", ?, ?)'
                );
                $orderStmt->execute([
                    $orderNumber,
                    $customerId,
                    $customerName,
                    $standardPhone,
                    $deliveryZoneId,
                    $fullAddress,
                    $subtotalStr,
                    $deliveryFee,
                    $totalAmount,
                    $hasVariableWeight,
                    $hasVariableWeight ? 1 : 0,
                    $weightStatus,
                    $paymentMethod,
                    $customerNotes !== '' ? $customerNotes : null,
                    $idempotencyKey !== '' ? $idempotencyKey : null,
                ]);

                $orderId = (int)$tx->lastInsertId();

                // 5. Insert order items & local market sourcing tasks
                $itemInsert = $tx->prepare(
                    'INSERT INTO order_items (
                        order_id, product_id, product_name_bn, product_name_en,
                        unit, unit_price_snapshot, cost_price_snapshot, ordered_quantity, line_total,
                        sourcing_type, is_variable_weight, weight_tolerance_percent
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );

                $sourcingInsert = $tx->prepare(
                    'INSERT INTO order_sourcing (order_id, order_item_id, bazaar_location, sourcing_status)
                     VALUES (?, ?, ?, "PENDING")'
                );

                foreach ($preparedItems as $item) {
                    $itemInsert->execute([
                        $orderId,
                        $item['product_id'],
                        $item['product_name_bn'],
                        $item['product_name_en'],
                        $item['unit'],
                        $item['unit_price_snapshot'],
                        $item['cost_price_snapshot'],
                        $item['ordered_quantity'],
                        $item['line_total'],
                        $item['sourcing_type'],
                        $item['is_variable_weight'],
                        $item['weight_tolerance_percent'],
                    ]);
                    $orderItemId = (int)$tx->lastInsertId();

                    if ($item['needs_local_sourcing']) {
                        $sourcingInsert->execute([
                            $orderId,
                            $orderItemId,
                            'পুরাতন বাজার / নতুন বাজার, সুনামগঞ্জ সদর',
                        ]);
                    }
                }

                // 6. Status history & pending payment row
                $tx->prepare(
                    'INSERT INTO order_status_history (order_id, status, changed_by_user_id, remarks)
                     VALUES (?, "NEW", ?, ?)'
                )->execute([$orderId, $customerId, 'গ্রাহক কর্তৃক অর্ডার প্লেস করা হয়েছে']);

                $tx->prepare(
                    'INSERT INTO payments (order_id, payment_method, amount, payment_status)
                     VALUES (?, ?, ?, "PENDING")'
                )->execute([$orderId, $paymentMethod, $totalAmount]);

                $responsePayload = [
                    'id'                      => $orderId,
                    'order_number'            => $orderNumber,
                    'customer_name'           => $customerName,
                    'customer_phone'          => $standardPhone,
                    'delivery_zone_id'        => $deliveryZoneId,
                    'zone_name_bn'            => $zone['zone_name_bn'],
                    'estimated_delivery_time' => $zone['estimated_delivery_time'],
                    'delivery_address'        => $fullAddress,
                    'subtotal'                => $subtotalStr,
                    'delivery_fee'            => $deliveryFee,
                    'total_amount'            => $totalAmount,
                    'order_status'            => 'NEW',
                    'weight_approval_status'  => $weightStatus,
                    'payment_method'          => $paymentMethod,
                    'payment_status'          => 'PENDING',
                    'items'                   => $preparedItems,
                ];

                if ($idempotencyKey !== '') {
                    $tx->prepare('INSERT INTO idempotency_keys (idempotency_key, response_payload) VALUES (?, ?)')
                       ->execute([$idempotencyKey, json_encode($responsePayload, JSON_UNESCAPED_UNICODE)]);
                }

                return ['replay' => false, 'order' => $responsePayload];
            });

            $status  = $orderResult['replay'] ? 200 : 201;
            $message = $orderResult['replay']
                ? 'অর্ডার ইতিমধ্যেই গৃহীত হয়েছে।'
                : 'অভিনন্দন! আপনার অর্ডার সফলভাবে গ্রহণ করা হয়েছে।';

            Response::success($orderResult['order'], $message, $status);
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        } catch (\Throwable $e) {
            error_log('[SunamShop Order Error] ' . $e->getMessage());
            Response::error('অর্ডার প্রসেস করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
        }
    }

    public function approveWeight(Request $request, array $params): void
    {
        $orderIdentifier = trim((string)($params['orderNumber'] ?? ''));
        $approved        = (bool)$request->input('approved', false);
        $customerPhone   = trim((string)$request->input('customer_phone', ''));

        $customerId = null;
        $token = $request->getBearerToken() ?? ($_COOKIE['sunam_shop_session'] ?? null);
        if ($token) {
            $payload = Auth::validateJwt($token);
            if ($payload && isset($payload['user_id'])) {
                $customerId = (int)$payload['user_id'];
            }
        }

        if ($orderIdentifier === '') {
            Response::error('অর্ডার নম্বর আবশ্যক।', 422);
            return;
        }

        try {
            $service = new VariableWeightService();
            $res = $service->customerApproveWeight($orderIdentifier, $approved, $customerId, $customerPhone);
            $msg = $approved
                ? 'নতুন ওজন ও বিল সফলভাবে অনুমোদিত হয়েছে।'
                : 'বর্ধিত ওজন প্রত্যাখ্যান করায় অর্ডারটি বাতিল করা হয়েছে।';
            Response::success($res, $msg);
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }

    public function track(Request $request, array $params): void
    {
        $orderNumber = trim((string)($params['orderNumber'] ?? ''));
        if ($orderNumber === '') {
            Response::notFound('Order number is required.');
            return;
        }

        $db = Database::getConnection();
        $stmt = $db->prepare(
            'SELECT o.*, dz.zone_name_bn, dz.zone_name_en, dz.estimated_delivery_time
             FROM orders o
             JOIN delivery_zones dz ON o.delivery_zone_id = dz.id
             WHERE o.order_number = ?
             LIMIT 1'
        );
        $stmt->execute([$orderNumber]);
        $order = $stmt->fetch();

        if (!$order) {
            Response::notFound('দুঃখিত, এই অর্ডার নম্বরটি খুঁজে পাওয়া যায়নি।');
            return;
        }

        $itemStmt = $db->prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
        $itemStmt->execute([$order['id']]);
        $order['items'] = $itemStmt->fetchAll();

        $histStmt = $db->prepare('SELECT id, status, remarks, created_at FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC, id ASC');
        $histStmt->execute([$order['id']]);
        $order['status_history'] = $histStmt->fetchAll();

        $delStmt = $db->prepare(
            'SELECT d.status, d.picked_up_at, d.delivered_at, d.failure_reason,
                    r.full_name AS rider_name, r.phone AS rider_phone
             FROM deliveries d
             LEFT JOIN users r ON d.rider_user_id = r.id
             WHERE d.order_id = ? LIMIT 1'
        );
        $delStmt->execute([$order['id']]);
        $order['delivery'] = $delStmt->fetch() ?: null;

        Response::success($order, 'Order tracking details retrieved successfully.');
    }

    public function myOrders(Request $request): void
    {
        if (!$request->user) {
            Response::unauthorized();
            return;
        }

        $userId = (int)$request->user['user_id'];
        $phone  = (string)($request->user['phone'] ?? '');

        $db = Database::getConnection();
        $stmt = $db->prepare(
            'SELECT o.*, dz.zone_name_bn, dz.estimated_delivery_time
             FROM orders o
             JOIN delivery_zones dz ON o.delivery_zone_id = dz.id
             WHERE o.customer_id = ? OR o.customer_phone = ?
             ORDER BY o.created_at DESC, o.id DESC
             LIMIT 50'
        );
        $stmt->execute([$userId, $phone]);
        $orders = $stmt->fetchAll();

        if (!empty($orders)) {
            $orderIds = array_column($orders, 'id');
            $placeholders = implode(',', array_fill(0, count($orderIds), '?'));
            $itemsStmt = $db->prepare("SELECT * FROM order_items WHERE order_id IN ($placeholders) ORDER BY id ASC");
            $itemsStmt->execute($orderIds);
            $allItems = $itemsStmt->fetchAll();

            $itemsByOrder = [];
            foreach ($allItems as $item) {
                $itemsByOrder[$item['order_id']][] = $item;
            }
            foreach ($orders as &$ord) {
                $ord['items'] = $itemsByOrder[$ord['id']] ?? [];
            }
        }

        Response::success($orders, 'Customer orders retrieved successfully.');
    }
}

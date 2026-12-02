<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use PDO;
use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;
use SunamShop\Services\OrderStateService;

final class RiderController
{
    public function deliveries(Request $request): void
    {
        $riderId = (int)($request->user['user_id'] ?? 0);
        $status  = strtoupper(trim((string)$request->getQuery('status', '')));

        $db = Database::getConnection();
        $conditions = ['d.rider_user_id = ?'];
        $params = [$riderId];

        if ($status !== '' && $status !== 'ALL') {
            if ($status === 'ACTIVE') {
                $conditions[] = 'd.status IN ("ASSIGNED","PICKED_UP","IN_TRANSIT")';
            } else {
                $conditions[] = 'd.status = ?';
                $params[] = $status;
            }
        }

        $where = implode(' AND ', $conditions);

        $sql = "SELECT d.*,
                       (d.cash_collected - d.cash_settled) AS cash_due,
                       o.order_number, o.customer_name, o.customer_phone, o.delivery_address,
                       o.customer_notes, o.order_status, o.payment_method, o.payment_status,
                       o.weight_approval_status,
                       COALESCE(o.final_adjusted_amount, o.total_amount) AS order_total,
                       dz.zone_name_bn, dz.zone_name_en, dz.estimated_delivery_time
                FROM deliveries d
                JOIN orders o ON d.order_id = o.id
                JOIN delivery_zones dz ON o.delivery_zone_id = dz.id
                WHERE $where
                ORDER BY FIELD(d.status, 'IN_TRANSIT','PICKED_UP','ASSIGNED','PENDING','FAILED','DELIVERED'), d.id DESC";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $deliveries = $stmt->fetchAll();

        // Attach items for each assigned order (strictly filtered to this rider's deliveries)
        if (!empty($deliveries)) {
            $orderIds = array_column($deliveries, 'order_id');
            $placeholders = implode(',', array_fill(0, count($orderIds), '?'));
            $itemsStmt = $db->prepare(
                "SELECT id, order_id, product_name_bn, unit, ordered_quantity, actual_quantity,
                        line_total, final_line_total
                 FROM order_items
                 WHERE order_id IN ($placeholders)
                 ORDER BY id ASC"
            );
            $itemsStmt->execute($orderIds);
            $itemsByOrder = [];
            foreach ($itemsStmt->fetchAll() as $it) {
                $itemsByOrder[(int)$it['order_id']][] = $it;
            }
            foreach ($deliveries as &$del) {
                $del['items'] = $itemsByOrder[(int)$del['order_id']] ?? [];
            }
        }

        $summaryStmt = $db->prepare(
            'SELECT
                COUNT(CASE WHEN status IN ("ASSIGNED","PICKED_UP","IN_TRANSIT") THEN 1 END) AS active_count,
                COUNT(CASE WHEN status = "DELIVERED" AND DATE(delivered_at) = CURDATE() THEN 1 END) AS delivered_today,
                COALESCE(SUM(CASE WHEN status = "DELIVERED" THEN (cash_collected - cash_settled) ELSE 0 END), 0.00) AS cash_in_hand,
                COALESCE(SUM(CASE WHEN status = "DELIVERED" THEN cash_collected ELSE 0 END), 0.00) AS total_cash_collected
             FROM deliveries
             WHERE rider_user_id = ?'
        );
        $summaryStmt->execute([$riderId]);
        $summary = $summaryStmt->fetch();

        Response::success([
            'deliveries' => $deliveries,
            'summary' => $summary,
        ], 'Rider deliveries retrieved successfully.');
    }

    public function show(Request $request, array $params): void
    {
        $deliveryId = (int)($params['id'] ?? 0);
        $riderId = (int)($request->user['user_id'] ?? 0);

        $db = Database::getConnection();
        $stmt = $db->prepare(
            'SELECT d.*,
                    (d.cash_collected - d.cash_settled) AS cash_due,
                    o.order_number, o.customer_name, o.customer_phone, o.delivery_address,
                    o.customer_notes, o.order_status, o.payment_method, o.payment_status,
                    o.weight_approval_status,
                    COALESCE(o.final_adjusted_amount, o.total_amount) AS order_total,
                    dz.zone_name_bn, dz.estimated_delivery_time
             FROM deliveries d
             JOIN orders o ON d.order_id = o.id
             JOIN delivery_zones dz ON o.delivery_zone_id = dz.id
             WHERE d.id = ? AND d.rider_user_id = ?
             LIMIT 1'
        );
        $stmt->execute([$deliveryId, $riderId]);
        $delivery = $stmt->fetch();

        if (!$delivery) {
            Response::notFound('আপনার জন্য অ্যাসাইন করা এই ডেলিভারিটি পাওয়া যায়নি।');
            return;
        }

        $itemsStmt = $db->prepare(
            'SELECT id, order_id, product_name_bn, unit, ordered_quantity, actual_quantity, line_total, final_line_total
             FROM order_items WHERE order_id = ? ORDER BY id ASC'
        );
        $itemsStmt->execute([$delivery['order_id']]);
        $delivery['items'] = $itemsStmt->fetchAll();

        Response::success($delivery, 'Delivery details retrieved.');
    }

    public function updateStatus(Request $request, array $params): void
    {
        $deliveryId    = (int)($params['id'] ?? 0);
        $riderId       = (int)($request->user['user_id'] ?? 0);
        $targetStatus  = strtoupper(trim((string)$request->input('status', '')));
        $cashCollected = $request->input('cash_collected', null);
        $failureReason = trim((string)$request->input('failure_reason', ''));
        $notes         = trim((string)$request->input('notes', ''));

        if ($deliveryId <= 0 || !in_array($targetStatus, ['PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'FAILED'], true)) {
            Response::error('বৈধ ডেলিভারি স্ট্যাটাস দিন (PICKED_UP, IN_TRANSIT, DELIVERED, FAILED)।', 422);
            return;
        }

        try {
            $orderState = new OrderStateService();

            $result = Database::transaction(function (PDO $tx) use (
                $deliveryId,
                $riderId,
                $targetStatus,
                $cashCollected,
                $failureReason,
                $notes,
                $orderState
            ): array {
                $stmt = $tx->prepare(
                    'SELECT d.*, o.order_number, o.order_status, o.payment_method, o.payment_status,
                            o.weight_approval_status
                     FROM deliveries d
                     JOIN orders o ON d.order_id = o.id
                     WHERE d.id = ? FOR UPDATE'
                );
                $stmt->execute([$deliveryId]);
                $del = $stmt->fetch();

                if (!$del) {
                    throw new RuntimeException('ডেলিভারি রেকর্ডটি পাওয়া যায়নি।', 404);
                }
                if ((int)$del['rider_user_id'] !== $riderId) {
                    throw new RuntimeException('গোপনীয়তা সুরক্ষা: অন্য রাইডারের ডেলিভারি আপডেট করার অনুমতি নেই।', 403);
                }
                if ($del['status'] === 'DELIVERED') {
                    throw new RuntimeException('এই ডেলিভারি ইতিমধ্যেই সম্পন্ন হয়েছে।', 422);
                }

                $orderId = (int)$del['order_id'];

                if ($targetStatus === 'PICKED_UP' || $targetStatus === 'IN_TRANSIT') {
                    // Advance order safely to OUT_FOR_DELIVERY respecting sourcing & weight guards
                    $ordStatus = $del['order_status'];
                    if ($ordStatus === 'PACKING') {
                        $orderState->transition($orderId, 'READY_FOR_DELIVERY', $riderId, 'Ready for rider pickup');
                        $ordStatus = 'READY_FOR_DELIVERY';
                    }
                    if ($ordStatus === 'READY_FOR_DELIVERY') {
                        $orderState->transition($orderId, 'OUT_FOR_DELIVERY', $riderId, 'Rider picked up order for delivery');
                    } elseif (!in_array($ordStatus, ['OUT_FOR_DELIVERY'], true)) {
                        throw new RuntimeException("অর্ডারটি বর্তমানে '{$ordStatus}' ধাপে আছে; পিকআপের আগে প্যাকিং সম্পন্ন করতে হবে।", 422);
                    }

                    $tx->prepare(
                        'UPDATE deliveries
                         SET status = ?, picked_up_at = COALESCE(picked_up_at, NOW()), rider_notes = COALESCE(?, rider_notes), failure_reason = NULL
                         WHERE id = ?'
                    )->execute([$targetStatus, $notes !== '' ? $notes : null, $deliveryId]);

                    AuditLogger::log($tx, $riderId, 'RIDER_STATUS_UPDATE', [
                        'delivery_id' => $deliveryId,
                        'order_number' => $del['order_number'],
                        'status' => $targetStatus,
                    ]);

                    return [
                        'delivery_id' => $deliveryId,
                        'status' => $targetStatus,
                        'order_status' => 'OUT_FOR_DELIVERY',
                    ];
                }

                if ($targetStatus === 'DELIVERED') {
                    $expectedCash = number_format((float)$del['cash_to_collect'], 2, '.', '');
                    $collectedVal = $cashCollected !== null ? (float)$cashCollected : (float)$expectedCash;

                    if (bccomp($expectedCash, '0.00', 2) > 0 && $collectedVal < 0) {
                        throw new RuntimeException('সংগ্রহকৃত ক্যাশের পরিমাণ সঠিক নয়।', 422);
                    }
                    if ($collectedVal > (float)$expectedCash) {
                        throw new RuntimeException("নির্ধারিত COD ৳{$expectedCash} টাকার বেশি ইনপুট দেওয়া যাবে না।", 422);
                    }

                    $collectedStr = number_format($collectedVal, 2, '.', '');

                    // Ensure order steps cleanly to OUT_FOR_DELIVERY -> DELIVERED if currently READY_FOR_DELIVERY
                    $ordStatus = $del['order_status'];
                    if ($ordStatus === 'READY_FOR_DELIVERY') {
                        $orderState->transition($orderId, 'OUT_FOR_DELIVERY', $riderId, 'Dispatched by rider');
                        $ordStatus = 'OUT_FOR_DELIVERY';
                    }
                    if ($ordStatus !== 'OUT_FOR_DELIVERY') {
                        throw new RuntimeException('ডেলিভারি সম্পন্ন করতে অর্ডারটি OUT_FOR_DELIVERY বা READY_FOR_DELIVERY ধাপে থাকতে হবে।', 422);
                    }

                    $tx->prepare(
                        'UPDATE deliveries
                         SET status = "DELIVERED", cash_collected = ?, delivered_at = NOW(),
                             rider_notes = COALESCE(?, rider_notes), failure_reason = NULL
                         WHERE id = ?'
                    )->execute([$collectedStr, $notes !== '' ? $notes : null, $deliveryId]);

                    $orderState->transition(
                        $orderId,
                        'DELIVERED',
                        $riderId,
                        "Delivered by rider. Cash collected: ৳{$collectedStr}"
                    );

                    AuditLogger::log($tx, $riderId, 'RIDER_DELIVERED', [
                        'delivery_id' => $deliveryId,
                        'order_id' => $orderId,
                        'order_number' => $del['order_number'],
                        'cash_collected' => $collectedStr,
                    ]);

                    return [
                        'delivery_id' => $deliveryId,
                        'status' => 'DELIVERED',
                        'order_status' => 'DELIVERED',
                        'cash_collected' => $collectedStr,
                    ];
                }

                // FAILED delivery
                if ($failureReason === '') {
                    throw new RuntimeException('ডেলিভারি ব্যর্থ হওয়ার কারণ উল্লেখ করুন।', 422);
                }

                $tx->prepare(
                    'UPDATE deliveries SET status = "FAILED", failure_reason = ?, rider_notes = COALESCE(?, rider_notes) WHERE id = ?'
                )->execute([$failureReason, $notes !== '' ? $notes : null, $deliveryId]);

                $tx->prepare(
                    'INSERT INTO order_status_history (order_id, status, changed_by_user_id, remarks) VALUES (?, ?, ?, ?)'
                )->execute([$orderId, $del['order_status'], $riderId, "Delivery attempt FAILED: {$failureReason}"]);

                AuditLogger::log($tx, $riderId, 'RIDER_DELIVERY_FAILED', [
                    'delivery_id' => $deliveryId,
                    'order_number' => $del['order_number'],
                    'failure_reason' => $failureReason,
                ]);

                return [
                    'delivery_id' => $deliveryId,
                    'status' => 'FAILED',
                    'failure_reason' => $failureReason,
                ];
            });

            Response::success($result, 'ডেলিভারি স্ট্যাটাস সফলভাবে আপডেট করা হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }
}

<?php
declare(strict_types=1);

namespace SunamShop\Services;

use PDO;
use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;

final class OrderStateService
{
    private const TRANSITIONS = [
        'NEW'                => ['CONFIRMED', 'CANCELLED'],
        'CONFIRMED'          => ['SOURCING', 'PACKING', 'CANCELLED'],
        'SOURCING'           => ['PACKING', 'CANCELLED'],
        'PACKING'            => ['READY_FOR_DELIVERY', 'CANCELLED'],
        'READY_FOR_DELIVERY' => ['OUT_FOR_DELIVERY', 'CANCELLED'],
        'OUT_FOR_DELIVERY'   => ['DELIVERED', 'CANCELLED'],
        'DELIVERED'          => ['REFUND_PENDING'],
        'REFUND_PENDING'     => ['REFUNDED'],
        'CANCELLED'          => [],
        'REFUNDED'           => [],
    ];

    private InventoryService $inventory;

    public function __construct(?InventoryService $inventory = null)
    {
        $this->inventory = $inventory ?? new InventoryService();
    }

    public function transition(int $orderId, string $targetStatus, ?int $actorUserId, string $remarks = ''): array
    {
        $targetStatus = strtoupper(trim($targetStatus));

        return Database::transaction(function (PDO $tx) use ($orderId, $targetStatus, $actorUserId, $remarks): array {
            $stmt = $tx->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();

            if (!$order) {
                throw new RuntimeException('অর্ডারটি খুঁজে পাওয়া যায়নি।', 404);
            }

            $currentStatus = $order['order_status'];
            $allowed = self::TRANSITIONS[$currentStatus] ?? [];

            if (!in_array($targetStatus, $allowed, true)) {
                throw new RuntimeException(
                    "অবৈধ স্ট্যাটাস পরিবর্তন: {$currentStatus} থেকে {$targetStatus}-এ নেওয়া যাবে না।",
                    422
                );
            }

            // Guard 1: Cannot prepare/dispatch if customer weight approval is pending
            if (
                in_array($targetStatus, ['READY_FOR_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED'], true) &&
                ($order['weight_approval_status'] ?? 'NONE') === 'PENDING_CUSTOMER'
            ) {
                throw new RuntimeException(
                    'গ্রাহক বর্ধিত ওজনের মূল্য অনুমোদন না করা পর্যন্ত অর্ডারটি ডেলিভারির জন্য প্রস্তুত করা যাবে না।',
                    422
                );
            }

            // Guard 2: Cannot mark READY_FOR_DELIVERY+ while local market sourcing is still PENDING
            if (in_array($targetStatus, ['PACKING', 'READY_FOR_DELIVERY', 'OUT_FOR_DELIVERY', 'DELIVERED'], true)) {
                $pendingSourcingStmt = $tx->prepare(
                    'SELECT COUNT(*) FROM order_sourcing WHERE order_id = ? AND sourcing_status = "PENDING"'
                );
                $pendingSourcingStmt->execute([$orderId]);
                $pendingCount = (int)$pendingSourcingStmt->fetchColumn();

                if ($pendingCount > 0 && $targetStatus !== 'PACKING') {
                    throw new RuntimeException(
                        "এখনও {$pendingCount}টি বাজার সোর্সিং আইটেম সংগ্রহ বাকি আছে।",
                        422
                    );
                }
            }

            // Fetch order items + check which items had warehouse stock reserved
            $itemsStmt = $tx->prepare('SELECT * FROM order_items WHERE order_id = ?');
            $itemsStmt->execute([$orderId]);
            $items = $itemsStmt->fetchAll();

            $sourcingItemsStmt = $tx->prepare('SELECT order_item_id FROM order_sourcing WHERE order_id = ?');
            $sourcingItemsStmt->execute([$orderId]);
            $sourcedItemIds = array_map('intval', $sourcingItemsStmt->fetchAll(PDO::FETCH_COLUMN));

            if ($targetStatus === 'CANCELLED') {
                foreach ($items as $item) {
                    $wasSourced = in_array((int)$item['id'], $sourcedItemIds, true);
                    if (!$wasSourced && ($item['sourcing_type'] === 'OWN_STOCK' || $item['sourcing_type'] === 'BOTH')) {
                        $this->inventory->releaseReservedStock(
                            $tx,
                            (int)$item['product_id'],
                            (float)$item['ordered_quantity'],
                            $order['order_number'],
                            $remarks ?: "Order #{$order['order_number']} cancelled"
                        );
                    }
                }
                $tx->prepare('UPDATE order_sourcing SET sourcing_status = "UNAVAILABLE" WHERE order_id = ? AND sourcing_status = "PENDING"')
                   ->execute([$orderId]);
            }

            if ($targetStatus === 'DELIVERED') {
                foreach ($items as $item) {
                    $wasSourced = in_array((int)$item['id'], $sourcedItemIds, true);
                    if (!$wasSourced && ($item['sourcing_type'] === 'OWN_STOCK' || $item['sourcing_type'] === 'BOTH')) {
                        $finalQty = $item['actual_quantity'] !== null
                            ? (float)$item['actual_quantity']
                            : (float)$item['ordered_quantity'];
                        $this->inventory->commitReservedStock(
                            $tx,
                            (int)$item['product_id'],
                            $finalQty,
                            $order['order_number']
                        );
                    }
                }

                // Mark COD payment as PAID upon delivery
                if ($order['payment_method'] === 'COD') {
                    $tx->prepare('UPDATE orders SET payment_status = "PAID" WHERE id = ?')->execute([$orderId]);
                    $tx->prepare('UPDATE payments SET payment_status = "PAID", received_by_user_id = ? WHERE order_id = ?')
                       ->execute([$actorUserId, $orderId]);
                }
            }

            $tx->prepare('UPDATE orders SET order_status = ? WHERE id = ?')
               ->execute([$targetStatus, $orderId]);

            // Sync delivery status if a delivery assignment row exists
            if ($targetStatus === 'OUT_FOR_DELIVERY') {
                $tx->prepare(
                    'UPDATE deliveries
                     SET status = "IN_TRANSIT",
                         picked_up_at = COALESCE(picked_up_at, NOW())
                     WHERE order_id = ? AND status IN ("PENDING", "ASSIGNED", "PICKED_UP")'
                )->execute([$orderId]);
            } elseif ($targetStatus === 'DELIVERED') {
                $tx->prepare(
                    'UPDATE deliveries
                     SET status = "DELIVERED",
                         delivered_at = COALESCE(delivered_at, NOW())
                     WHERE order_id = ? AND status != "DELIVERED"'
                )->execute([$orderId]);
            } elseif ($targetStatus === 'CANCELLED') {
                $tx->prepare(
                    'UPDATE deliveries
                     SET status = "FAILED",
                         failure_reason = COALESCE(failure_reason, ?)
                     WHERE order_id = ? AND status NOT IN ("DELIVERED", "FAILED")'
                )->execute([$remarks ?: 'Order cancelled', $orderId]);
            }

            $tx->prepare(
                'INSERT INTO order_status_history (order_id, status, changed_by_user_id, remarks) VALUES (?, ?, ?, ?)'
            )->execute([$orderId, $targetStatus, $actorUserId, $remarks ?: "Status changed to {$targetStatus}"]);

            AuditLogger::log($tx, $actorUserId, 'ORDER_STATUS_CHANGE', [
                'order_id'     => $orderId,
                'order_number' => $order['order_number'],
                'from'         => $currentStatus,
                'to'           => $targetStatus,
                'remarks'      => $remarks,
            ]);

            return [
                'id'              => $orderId,
                'order_number'    => $order['order_number'],
                'previous_status' => $currentStatus,
                'order_status'    => $targetStatus,
            ];
        });
    }
}

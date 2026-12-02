<?php
declare(strict_types=1);

namespace SunamShop\Services;

use PDO;
use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;

final class VariableWeightService
{
    public function recordActualWeight(int $orderId, array $itemWeights, int $adminUserId): array
    {
        if (empty($itemWeights)) {
            throw new RuntimeException('ওজন এন্ট্রির জন্য কমপক্ষে একটি আইটেম প্রয়োজন।', 422);
        }

        return Database::transaction(function (PDO $tx) use ($orderId, $itemWeights, $adminUserId): array {
            $orderStmt = $tx->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
            $orderStmt->execute([$orderId]);
            $order = $orderStmt->fetch();

            if (!$order) {
                throw new RuntimeException('অর্ডারটি খুঁজে পাওয়া যায়নি।', 404);
            }

            if (in_array($order['order_status'], ['DELIVERED', 'CANCELLED', 'REFUNDED'], true)) {
                throw new RuntimeException('ডেলিভার্ড বা বাতিল অর্ডারের ওজন পরিবর্তন করা যাবে না।', 422);
            }

            $exceededTolerance = false;
            $updatedItems = [];

            foreach ($itemWeights as $entry) {
                $orderItemId = (int)($entry['order_item_id'] ?? 0);
                $actualQty   = (float)($entry['actual_quantity'] ?? 0);

                if ($orderItemId <= 0 || $actualQty <= 0) {
                    throw new RuntimeException('অর্ডার আইটেম ID এবং প্রকৃত ওজন সঠিক হতে হবে।', 422);
                }

                $itemStmt = $tx->prepare('SELECT * FROM order_items WHERE id = ? AND order_id = ? FOR UPDATE');
                $itemStmt->execute([$orderItemId, $orderId]);
                $item = $itemStmt->fetch();

                if (!$item) {
                    throw new RuntimeException("অর্ডার আইটেম (ID: {$orderItemId}) পাওয়া যায়নি।", 404);
                }

                $unitPrice    = number_format((float)$item['unit_price_snapshot'], 2, '.', '');
                $actualQtyStr = number_format($actualQty, 2, '.', '');
                $finalLine    = bcmul($unitPrice, $actualQtyStr, 2);

                $orderedTotal = number_format((float)$item['line_total'], 2, '.', '');
                $tolerancePct = (float)$item['weight_tolerance_percent'] ?: 10.0;
                $multiplier   = number_format(1 + ($tolerancePct / 100), 4, '.', '');
                $maxAllowed   = bcmul($orderedTotal, $multiplier, 2);

                if (bccomp($finalLine, $maxAllowed, 2) === 1) {
                    $exceededTolerance = true;
                }

                $tx->prepare('UPDATE order_items SET actual_quantity = ?, final_line_total = ? WHERE id = ?')
                   ->execute([$actualQtyStr, $finalLine, $orderItemId]);

                $updatedItems[] = [
                    'order_item_id'    => $orderItemId,
                    'product_name_bn'  => $item['product_name_bn'],
                    'ordered_quantity' => $item['ordered_quantity'],
                    'actual_quantity'  => $actualQtyStr,
                    'line_total'       => $orderedTotal,
                    'final_line_total' => $finalLine,
                    'max_allowed'      => $maxAllowed,
                ];
            }

            // Recompute full order subtotal across ALL items (fixed + variable) using exact DECIMAL sum
            $sumStmt = $tx->prepare(
                'SELECT COALESCE(SUM(COALESCE(final_line_total, line_total)), 0.00) FROM order_items WHERE order_id = ?'
            );
            $sumStmt->execute([$orderId]);
            $newSubtotal = number_format((float)$sumStmt->fetchColumn(), 2, '.', '');

            $deliveryFee = number_format((float)$order['delivery_fee'], 2, '.', '');
            $discount    = number_format((float)$order['discount_amount'], 2, '.', '');
            $newTotal    = bcsub(bcadd($newSubtotal, $deliveryFee, 2), $discount, 2);

            $approvalStatus = $exceededTolerance ? 'PENDING_CUSTOMER' : 'APPROVED';

            $tx->prepare(
                'UPDATE orders SET final_adjusted_amount = ?, weight_approval_status = ?, variable_weight_confirmed = ? WHERE id = ?'
            )->execute([$newTotal, $approvalStatus, $exceededTolerance ? 0 : 1, $orderId]);

            if (!$exceededTolerance) {
                $tx->prepare('UPDATE payments SET amount = ? WHERE order_id = ?')
                   ->execute([$newTotal, $orderId]);
            } elseif (!empty($order['customer_id'])) {
                $tx->prepare(
                    'INSERT INTO notifications (user_id, title_bn, title_en, message_bn, message_en)
                     VALUES (?, ?, ?, ?, ?)'
                )->execute([
                    (int)$order['customer_id'],
                    'ওজন সমন্বয় অনুমোদন প্রয়োজন',
                    'Weight Adjustment Approval Required',
                    "অর্ডার #{$order['order_number']}-এর প্রকৃত ওজন ১০% সীমা অতিক্রম করায় নতুন বিল ৳{$newTotal} অনুমোদন করুন।",
                    "Actual weight for order #{$order['order_number']} exceeded the 10% limit. Please approve new total BDT {$newTotal}.",
                ]);
            }

            $remark = $exceededTolerance
                ? "স্কেল ওজন এন্ট্রি (+১০% সীমা অতিক্রম — গ্রাহক অনুমোদন অপেক্ষমাণ, নতুন বিল: ৳{$newTotal})"
                : "স্কেল ওজন এন্ট্রি সম্পন্ন (সমন্বিত বিল: ৳{$newTotal})";

            $tx->prepare(
                'INSERT INTO order_status_history (order_id, status, changed_by_user_id, remarks) VALUES (?, ?, ?, ?)'
            )->execute([$orderId, $order['order_status'], $adminUserId, $remark]);

            AuditLogger::log($tx, $adminUserId, 'VARIABLE_WEIGHT_RECORDED', [
                'order_id'               => $orderId,
                'order_number'           => $order['order_number'],
                'new_total'              => $newTotal,
                'weight_approval_status' => $approvalStatus,
                'items'                  => $updatedItems,
            ]);

            return [
                'order_id'               => $orderId,
                'order_number'           => $order['order_number'],
                'original_total'         => $order['total_amount'],
                'final_adjusted_amount'  => $newTotal,
                'weight_approval_status' => $approvalStatus,
                'requires_customer_ack'  => $exceededTolerance,
                'items'                  => $updatedItems,
            ];
        });
    }

    public function customerApproveWeight(string $orderIdentifier, bool $approved, ?int $customerId, ?string $customerPhone): array
    {
        $db = Database::getConnection();
        $isNumeric = ctype_digit($orderIdentifier);

        $stmt = $db->prepare(
            $isNumeric
                ? 'SELECT * FROM orders WHERE id = ? LIMIT 1'
                : 'SELECT * FROM orders WHERE order_number = ? LIMIT 1'
        );
        $stmt->execute([$isNumeric ? (int)$orderIdentifier : $orderIdentifier]);
        $order = $stmt->fetch();

        if (!$order) {
            throw new RuntimeException('অর্ডারটি খুঁজে পাওয়া যায়নি।', 404);
        }

        // Verify ownership (logged-in customer_id OR matching phone for guest orders)
        $matchesUser  = $customerId !== null && (int)$order['customer_id'] === $customerId;
        $stdPhone     = $customerPhone ? substr(preg_replace('/^\+?88/', '', $customerPhone), -11) : '';
        $matchesPhone = $stdPhone !== '' && $order['customer_phone'] === $stdPhone;

        if (!$matchesUser && !$matchesPhone) {
            throw new RuntimeException('এই অর্ডারের ওজন অনুমোদন করার অনুমতি আপনার নেই।', 403);
        }

        if ($order['weight_approval_status'] !== 'PENDING_CUSTOMER') {
            throw new RuntimeException('এই অর্ডারে কোনো অপেক্ষমাণ ওজন অনুমোদন নেই।', 422);
        }

        $orderId = (int)$order['id'];

        if (!$approved) {
            $stateService = new OrderStateService();
            Database::transaction(function (PDO $tx) use ($orderId): void {
                $tx->prepare('UPDATE orders SET weight_approval_status = "REJECTED" WHERE id = ?')
                   ->execute([$orderId]);
            });
            $cancelled = $stateService->transition(
                $orderId,
                'CANCELLED',
                $customerId,
                'গ্রাহক বর্ধিত ওজনের মূল্য প্রত্যাখ্যান করে অর্ডার বাতিল করেছেন'
            );
            return [
                'order_number'           => $order['order_number'],
                'weight_approval_status' => 'REJECTED',
                'order_status'           => $cancelled['order_status'],
            ];
        }

        return Database::transaction(function (PDO $tx) use ($orderId, $order, $customerId): array {
            $finalAmount = $order['final_adjusted_amount'] ?? $order['total_amount'];

            $tx->prepare(
                'UPDATE orders SET weight_approval_status = "APPROVED", variable_weight_confirmed = 1 WHERE id = ?'
            )->execute([$orderId]);

            $tx->prepare('UPDATE payments SET amount = ? WHERE order_id = ?')
               ->execute([$finalAmount, $orderId]);

            $tx->prepare(
                'INSERT INTO order_status_history (order_id, status, changed_by_user_id, remarks) VALUES (?, ?, ?, ?)'
            )->execute([$orderId, $order['order_status'], $customerId, "গ্রাহক সমন্বিত বিল ৳{$finalAmount} অনুমোদন করেছেন"]);

            return [
                'order_number'           => $order['order_number'],
                'weight_approval_status' => 'APPROVED',
                'final_adjusted_amount'  => $finalAmount,
                'order_status'           => $order['order_status'],
            ];
        });
    }
}

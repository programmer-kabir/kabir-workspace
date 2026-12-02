<?php
declare(strict_types=1);

namespace SunamShop\Services;

use PDO;
use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;

final class InventoryService
{
    public function syncProductStock(PDO $tx, int $productId, float $availableStock): void
    {
        $status = $availableStock > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK';
        $tx->prepare(
            'UPDATE products SET stock_quantity = ?, availability_status = ? WHERE id = ?'
        )->execute([round($availableStock, 2), $status, $productId]);
    }

    public function ensureInventoryRow(PDO $tx, int $productId): array
    {
        $stmt = $tx->prepare('SELECT * FROM inventory WHERE product_id = ? FOR UPDATE');
        $stmt->execute([$productId]);
        $row = $stmt->fetch();
        if ($row) {
            return $row;
        }

        $prodStmt = $tx->prepare('SELECT stock_quantity FROM products WHERE id = ? LIMIT 1');
        $prodStmt->execute([$productId]);
        $initial = (float)($prodStmt->fetchColumn() ?: 0);

        $tx->prepare(
            'INSERT INTO inventory (product_id, current_stock, reserved_stock, available_stock, reorder_threshold)
             VALUES (?, ?, 0.00, ?, 5.00)'
        )->execute([$productId, $initial, $initial]);

        $stmt->execute([$productId]);
        return $stmt->fetch();
    }

    public function tryReserveStock(PDO $tx, int $productId, float $qty, string $orderNumber, bool $throwOnInsufficient = true): bool
    {
        $inv = $this->ensureInventoryRow($tx, $productId);
        $avail = (float)$inv['available_stock'];

        if ($avail < $qty) {
            if ($throwOnInsufficient) {
                throw new RuntimeException("দুঃখিত, পণ্যের পর্যাপ্ত মজুদ নেই (অবশিষ্ট: {$avail})।", 422);
            }
            return false;
        }

        $newReserved = round((float)$inv['reserved_stock'] + $qty, 2);
        $newAvail    = round($avail - $qty, 2);

        $tx->prepare('UPDATE inventory SET reserved_stock = ?, available_stock = ? WHERE id = ?')
           ->execute([$newReserved, $newAvail, $inv['id']]);

        $tx->prepare(
            'INSERT INTO stock_movements (product_id, movement_type, quantity, previous_stock, new_stock, reference_id, remarks)
             VALUES (?, "ORDER_RESERVE", ?, ?, ?, ?, ?)'
        )->execute([$productId, $qty, $avail, $newAvail, $orderNumber, 'Customer order reservation']);

        $this->syncProductStock($tx, $productId, $newAvail);
        return true;
    }

    public function releaseReservedStock(PDO $tx, int $productId, float $qty, string $orderNumber, string $remarks = 'Order cancelled stock release'): void
    {
        $inv = $this->ensureInventoryRow($tx, $productId);
        $reserved = (float)$inv['reserved_stock'];
        $releaseQty = min($qty, $reserved);
        if ($releaseQty <= 0) {
            return;
        }

        $prevAvail   = (float)$inv['available_stock'];
        $newReserved = round($reserved - $releaseQty, 2);
        $newAvail    = round($prevAvail + $releaseQty, 2);

        $tx->prepare('UPDATE inventory SET reserved_stock = ?, available_stock = ? WHERE id = ?')
           ->execute([$newReserved, $newAvail, $inv['id']]);

        $tx->prepare(
            'INSERT INTO stock_movements (product_id, movement_type, quantity, previous_stock, new_stock, reference_id, remarks)
             VALUES (?, "ORDER_RELEASE", ?, ?, ?, ?, ?)'
        )->execute([$productId, $releaseQty, $prevAvail, $newAvail, $orderNumber, $remarks]);

        $this->syncProductStock($tx, $productId, $newAvail);
    }

    public function commitReservedStock(PDO $tx, int $productId, float $qty, string $orderNumber): void
    {
        $inv = $this->ensureInventoryRow($tx, $productId);
        $current  = (float)$inv['current_stock'];
        $reserved = (float)$inv['reserved_stock'];

        $deductReserve = min($qty, $reserved);
        $newCurrent    = max(0.0, round($current - $qty, 2));
        $newReserved   = round($reserved - $deductReserve, 2);
        $newAvail      = max(0.0, round($newCurrent - $newReserved, 2));

        $tx->prepare('UPDATE inventory SET current_stock = ?, reserved_stock = ?, available_stock = ? WHERE id = ?')
           ->execute([$newCurrent, $newReserved, $newAvail, $inv['id']]);

        $tx->prepare(
            'INSERT INTO stock_movements (product_id, movement_type, quantity, previous_stock, new_stock, reference_id, remarks)
             VALUES (?, "STOCK_OUT", ?, ?, ?, ?, ?)'
        )->execute([$productId, $qty, $current, $newCurrent, $orderNumber, 'Order delivered final stock deduction']);

        $this->syncProductStock($tx, $productId, $newAvail);
    }

    public function adjustStock(int $productId, string $movementType, float $quantity, string $remarks, ?int $adminUserId, ?string $referenceId = null): array
    {
        $allowed = ['STOCK_IN', 'STOCK_OUT', 'ADJUSTMENT', 'DAMAGED', 'WASTED'];
        if (!in_array($movementType, $allowed, true)) {
            throw new RuntimeException('অবৈধ স্টক মুভমেন্ট টাইপ।', 422);
        }
        if ($quantity < 0 || ($movementType !== 'ADJUSTMENT' && $quantity <= 0)) {
            throw new RuntimeException('স্টকের পরিমাণ শূন্যের চেয়ে বেশি হতে হবে।', 422);
        }

        return Database::transaction(function (PDO $tx) use ($productId, $movementType, $quantity, $remarks, $adminUserId, $referenceId): array {
            $prodStmt = $tx->prepare('SELECT id, name_bn, sourcing_type FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE');
            $prodStmt->execute([$productId]);
            $product = $prodStmt->fetch();
            if (!$product) {
                throw new RuntimeException('পণ্যটি পাওয়া যায়নি।', 404);
            }

            $inv = $this->ensureInventoryRow($tx, $productId);
            $prevCurrent  = (float)$inv['current_stock'];
            $reserved     = (float)$inv['reserved_stock'];
            $prevAvail    = (float)$inv['available_stock'];

            if ($movementType === 'STOCK_IN') {
                $newCurrent = round($prevCurrent + $quantity, 2);
            } elseif (in_array($movementType, ['STOCK_OUT', 'DAMAGED', 'WASTED'], true)) {
                if ($prevAvail < $quantity) {
                    throw new RuntimeException("উপলব্ধ স্টক ({$prevAvail}) পর্যাপ্ত নয়।", 422);
                }
                $newCurrent = round($prevCurrent - $quantity, 2);
            } else {
                // ADJUSTMENT sets exact physical count
                if ($quantity < $reserved) {
                    throw new RuntimeException("নতুন স্টক চলমান রিজার্ভ স্টক ({$reserved})-এর চেয়ে কম হতে পারবে না।", 422);
                }
                $newCurrent = round($quantity, 2);
            }

            $newAvail = max(0.0, round($newCurrent - $reserved, 2));

            $tx->prepare('UPDATE inventory SET current_stock = ?, available_stock = ? WHERE id = ?')
               ->execute([$newCurrent, $newAvail, $inv['id']]);

            $tx->prepare(
                'INSERT INTO stock_movements (product_id, movement_type, quantity, previous_stock, new_stock, reference_id, remarks)
                 VALUES (?, ?, ?, ?, ?, ?, ?)'
            )->execute([$productId, $movementType, $quantity, $prevCurrent, $newCurrent, $referenceId, $remarks ?: $movementType]);

            $this->syncProductStock($tx, $productId, $newAvail);

            $result = [
                'product_id'      => $productId,
                'product_name_bn' => $product['name_bn'],
                'movement_type'   => $movementType,
                'previous_stock'  => $prevCurrent,
                'new_stock'       => $newCurrent,
                'available_stock' => $newAvail,
            ];

            AuditLogger::log($tx, $adminUserId, 'INVENTORY_ADJUST', $result);
            return $result;
        });
    }

    public function recordPurchase(int $supplierId, array $items, float $paidAmount, string $purchaseDate, ?string $invoiceNumber, ?int $adminUserId): array
    {
        if (empty($items)) {
            throw new RuntimeException('ক্রয় তালিকায় কমপক্ষে একটি পণ্য থাকতে হবে।', 422);
        }

        return Database::transaction(function (PDO $tx) use ($supplierId, $items, $paidAmount, $purchaseDate, $invoiceNumber, $adminUserId): array {
            $supStmt = $tx->prepare('SELECT * FROM suppliers WHERE id = ? FOR UPDATE');
            $supStmt->execute([$supplierId]);
            $supplier = $supStmt->fetch();
            if (!$supplier) {
                throw new RuntimeException('সাপ্লায়ার খুঁজে পাওয়া যায়নি।', 404);
            }

            $totalAmount = '0.00';
            $prepared = [];

            foreach ($items as $item) {
                $productId = (int)($item['product_id'] ?? 0);
                $qty       = (float)($item['quantity'] ?? 0);
                $unitCost  = (float)($item['unit_cost'] ?? 0);

                if ($productId <= 0 || $qty <= 0 || $unitCost < 0) {
                    throw new RuntimeException('পারচেজ আইটেমের পরিমাণ ও ক্রয়মূল্য সঠিক নয়।', 422);
                }

                $lineCost = bcmul(number_format($qty, 2, '.', ''), number_format($unitCost, 2, '.', ''), 2);
                $totalAmount = bcadd($totalAmount, $lineCost, 2);

                $prepared[] = [
                    'product_id' => $productId,
                    'quantity'   => $qty,
                    'unit_cost'  => $unitCost,
                    'total_cost' => (float)$lineCost,
                ];
            }

            $invNumber = trim((string)$invoiceNumber) !== ''
                ? trim((string)$invoiceNumber)
                : ('PUR-' . date('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 5)));

            $tx->prepare(
                'INSERT INTO purchases (supplier_id, invoice_number, total_amount, paid_amount, purchase_date)
                 VALUES (?, ?, ?, ?, ?)'
            )->execute([$supplierId, $invNumber, $totalAmount, number_format($paidAmount, 2, '.', ''), $purchaseDate]);

            $purchaseId = (int)$tx->lastInsertId();

            $itemInsert = $tx->prepare(
                'INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_cost, total_cost)
                 VALUES (?, ?, ?, ?, ?)'
            );

            foreach ($prepared as $line) {
                $itemInsert->execute([
                    $purchaseId,
                    $line['product_id'],
                    $line['quantity'],
                    $line['unit_cost'],
                    $line['total_cost'],
                ]);

                // Update product cost_price & increment warehouse inventory inside this transaction
                $tx->prepare('UPDATE products SET cost_price = ? WHERE id = ?')
                   ->execute([$line['unit_cost'], $line['product_id']]);

                $inv = $this->ensureInventoryRow($tx, $line['product_id']);
                $prevCurrent = (float)$inv['current_stock'];
                $newCurrent  = round($prevCurrent + $line['quantity'], 2);
                $newAvail    = round((float)$inv['available_stock'] + $line['quantity'], 2);

                $tx->prepare('UPDATE inventory SET current_stock = ?, available_stock = ? WHERE id = ?')
                   ->execute([$newCurrent, $newAvail, $inv['id']]);

                $tx->prepare(
                    'INSERT INTO stock_movements (product_id, movement_type, quantity, previous_stock, new_stock, reference_id, remarks)
                     VALUES (?, "STOCK_IN", ?, ?, ?, ?, ?)'
                )->execute([$line['product_id'], $line['quantity'], $prevCurrent, $newCurrent, $invNumber, "Supplier purchase #{$invNumber}"]);

                $this->syncProductStock($tx, $line['product_id'], $newAvail);
            }

            // Update supplier due balance
            $dueDelta = bcsub($totalAmount, number_format($paidAmount, 2, '.', ''), 2);
            $newBalance = bcadd((string)$supplier['current_balance'], $dueDelta, 2);
            $tx->prepare('UPDATE suppliers SET current_balance = ? WHERE id = ?')
               ->execute([$newBalance, $supplierId]);

            $result = [
                'purchase_id'      => $purchaseId,
                'invoice_number'   => $invNumber,
                'supplier_id'      => $supplierId,
                'total_amount'     => $totalAmount,
                'paid_amount'      => number_format($paidAmount, 2, '.', ''),
                'supplier_balance' => $newBalance,
                'items_count'      => count($prepared),
            ];

            AuditLogger::log($tx, $adminUserId, 'PURCHASE_RECORDED', $result);
            return $result;
        });
    }

    public function listInventory(bool $lowStockOnly = false): array
    {
        $db = Database::getConnection();
        $having = $lowStockOnly ? 'WHERE i.available_stock <= i.reorder_threshold' : '';
        $sql = "SELECT i.*, p.name_bn, p.name_en, p.sku, p.unit, p.sourcing_type, p.cost_price, p.selling_price, p.availability_status,
                       (i.available_stock <= i.reorder_threshold) as is_low_stock
                FROM inventory i
                JOIN products p ON i.product_id = p.id
                $having
                ORDER BY is_low_stock DESC, i.available_stock ASC";
        return $db->query($sql)->fetchAll();
    }

    public function listMovements(?int $productId = null, int $limit = 50): array
    {
        $db = Database::getConnection();
        $limit = min(200, max(1, $limit));
        if ($productId) {
            $stmt = $db->prepare(
                "SELECT sm.*, p.name_bn, p.sku, p.unit
                 FROM stock_movements sm
                 JOIN products p ON sm.product_id = p.id
                 WHERE sm.product_id = ?
                 ORDER BY sm.id DESC
                 LIMIT $limit"
            );
            $stmt->execute([$productId]);
            return $stmt->fetchAll();
        }

        return $db->query(
            "SELECT sm.*, p.name_bn, p.sku, p.unit
             FROM stock_movements sm
             JOIN products p ON sm.product_id = p.id
             ORDER BY sm.id DESC
             LIMIT $limit"
        )->fetchAll();
    }
}

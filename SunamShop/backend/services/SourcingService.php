<?php
declare(strict_types=1);

namespace SunamShop\Services;

use PDO;
use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;

final class SourcingService
{
    public function getPendingSourcingList(string $status = 'PENDING'): array
    {
        $db = Database::getConnection();
        $allowed = ['PENDING', 'PROCURED', 'UNAVAILABLE', 'ALL'];
        $status = strtoupper($status);
        if (!in_array($status, $allowed, true)) {
            $status = 'PENDING';
        }

        $where = $status === 'ALL'
            ? "o.order_status NOT IN ('CANCELLED', 'REFUNDED')"
            : "os.sourcing_status = ? AND o.order_status NOT IN ('CANCELLED', 'REFUNDED')";

        $sql = "SELECT os.*, o.order_number, o.order_status, o.customer_name,
                       oi.product_id, oi.product_name_bn, oi.product_name_en, oi.unit,
                       oi.ordered_quantity, oi.unit_price_snapshot,
                       s.name_bn as supplier_name_bn, s.market_location as supplier_market
                FROM order_sourcing os
                JOIN orders o ON os.order_id = o.id
                JOIN order_items oi ON os.order_item_id = oi.id
                LEFT JOIN suppliers s ON os.supplier_id = s.id
                WHERE $where
                ORDER BY os.id DESC";

        $stmt = $db->prepare($sql);
        if ($status === 'ALL') {
            $stmt->execute();
        } else {
            $stmt->execute([$status]);
        }

        return $stmt->fetchAll();
    }

    public function markItemProcured(int $sourcingId, int $supplierId, float $procuredQty, float $actualCost, int $adminUserId): array
    {
        if ($procuredQty <= 0 || $actualCost < 0) {
            throw new RuntimeException('সংগ্রহের পরিমাণ এবং ক্রয়মূল্য সঠিক হতে হবে।', 422);
        }

        return Database::transaction(function (PDO $tx) use ($sourcingId, $supplierId, $procuredQty, $actualCost, $adminUserId): array {
            $stmt = $tx->prepare('SELECT * FROM order_sourcing WHERE id = ? FOR UPDATE');
            $stmt->execute([$sourcingId]);
            $sourcing = $stmt->fetch();

            if (!$sourcing) {
                throw new RuntimeException('সোর্সিং রেকর্ডটি পাওয়া যায়নি।', 404);
            }

            $supStmt = $tx->prepare('SELECT id, name_bn FROM suppliers WHERE id = ? LIMIT 1');
            $supStmt->execute([$supplierId]);
            $supplier = $supStmt->fetch();
            if (!$supplier) {
                throw new RuntimeException('নির্বাচিত সাপ্লায়ার খুঁজে পাওয়া যায়নি।', 404);
            }

            $procuredStr = number_format($procuredQty, 2, '.', '');
            $costStr     = number_format($actualCost, 2, '.', '');
            $unitCost    = bcdiv($costStr, $procuredStr, 2);

            $tx->prepare(
                'UPDATE order_sourcing
                 SET supplier_id = ?, sourcing_status = "PROCURED", procured_quantity = ?, actual_procured_cost = ?, procured_at = NOW()
                 WHERE id = ?'
            )->execute([$supplierId, $procuredStr, $costStr, $sourcingId]);

            // Update cost_price_snapshot on order_items (NOTE: never touches warehouse inventory!)
            $tx->prepare('UPDATE order_items SET cost_price_snapshot = ? WHERE id = ?')
               ->execute([$unitCost, (int)$sourcing['order_item_id']]);

            $result = [
                'sourcing_id'          => $sourcingId,
                'order_id'             => (int)$sourcing['order_id'],
                'order_item_id'        => (int)$sourcing['order_item_id'],
                'supplier_name_bn'     => $supplier['name_bn'],
                'procured_quantity'    => $procuredStr,
                'actual_procured_cost' => $costStr,
                'unit_cost'            => $unitCost,
                'sourcing_status'      => 'PROCURED',
            ];

            AuditLogger::log($tx, $adminUserId, 'LOCAL_MARKET_PROCURED', $result);
            return $result;
        });
    }

    public function listSuppliers(): array
    {
        $db = Database::getConnection();
        return $db->query('SELECT * FROM suppliers ORDER BY id DESC')->fetchAll();
    }

    public function createSupplier(array $data, ?int $adminUserId): array
    {
        $nameBn   = trim((string)($data['name_bn'] ?? ''));
        $nameEn   = trim((string)($data['name_en'] ?? ''));
        $phone    = trim((string)($data['phone'] ?? ''));
        $location = trim((string)($data['market_location'] ?? ''));

        if ($nameBn === '' || $phone === '' || $location === '') {
            throw new RuntimeException('সাপ্লায়ারের নাম, মোবাইল ও বাজারের অবস্থান আবশ্যক।', 422);
        }

        $db = Database::getConnection();
        $stmt = $db->prepare(
            'INSERT INTO suppliers (name_bn, name_en, phone, market_location, current_balance, is_active)
             VALUES (?, ?, ?, ?, 0.00, 1)'
        );
        $stmt->execute([$nameBn, $nameEn ?: null, $phone, $location]);
        $id = (int)$db->lastInsertId();

        AuditLogger::log($db, $adminUserId, 'SUPPLIER_CREATED', ['supplier_id' => $id, 'name_bn' => $nameBn]);

        return ['id' => $id, 'name_bn' => $nameBn, 'phone' => $phone, 'market_location' => $location];
    }
}

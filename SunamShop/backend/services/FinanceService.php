<?php
declare(strict_types=1);

namespace SunamShop\Services;

use PDO;
use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;

final class FinanceService
{
    public function getProfitLossReport(string $startDate, string $endDate): array
    {
        $db = Database::getConnection();

        // 1. Delivered Orders Revenue & Delivery Income (using exact DECIMAL sums)
        $revStmt = $db->prepare(
            'SELECT
                COUNT(*) as delivered_orders,
                COALESCE(SUM(COALESCE(final_adjusted_amount, total_amount)), 0.00) as gross_billed_total,
                COALESCE(SUM(delivery_fee), 0.00) as delivery_income,
                COALESCE(SUM(discount_amount), 0.00) as total_discounts
             FROM orders
             WHERE order_status = "DELIVERED"
               AND DATE(created_at) BETWEEN ? AND ?'
        );
        $revStmt->execute([$startDate, $endDate]);
        $rev = $revStmt->fetch();

        $grossBilled    = number_format((float)$rev['gross_billed_total'], 2, '.', '');
        $deliveryIncome = number_format((float)$rev['delivery_income'], 2, '.', '');
        $productRevenue = bcsub($grossBilled, $deliveryIncome, 2);

        // 2. Exact COGS: uses actual_procured_cost for LOCAL_MARKET items, else cost_price_snapshot * actual/ordered qty
        $cogsStmt = $db->prepare(
            'SELECT COALESCE(SUM(
                COALESCE(
                    os.actual_procured_cost,
                    ROUND(oi.cost_price_snapshot * COALESCE(oi.actual_quantity, oi.ordered_quantity), 2)
                )
             ), 0.00) as total_cogs
             FROM order_items oi
             JOIN orders o ON oi.order_id = o.id
             LEFT JOIN order_sourcing os ON os.order_item_id = oi.id AND os.sourcing_status = "PROCURED"
             WHERE o.order_status = "DELIVERED"
               AND DATE(o.created_at) BETWEEN ? AND ?'
        );
        $cogsStmt->execute([$startDate, $endDate]);
        $totalCogs = number_format((float)$cogsStmt->fetchColumn(), 2, '.', '');

        // 3. Operating Expenses
        $expStmt = $db->prepare(
            'SELECT COALESCE(SUM(amount), 0.00) FROM expenses WHERE expense_date BETWEEN ? AND ?'
        );
        $expStmt->execute([$startDate, $endDate]);
        $totalExpenses = number_format((float)$expStmt->fetchColumn(), 2, '.', '');

        $expCatStmt = $db->prepare(
            'SELECT expense_category, COALESCE(SUM(amount), 0.00) as total
             FROM expenses
             WHERE expense_date BETWEEN ? AND ?
             GROUP BY expense_category'
        );
        $expCatStmt->execute([$startDate, $endDate]);
        $expensesByCategory = $expCatStmt->fetchAll();

        // 4. Completed Refunds
        $refStmt = $db->prepare(
            'SELECT COALESCE(SUM(refund_amount), 0.00) FROM refunds WHERE status = "COMPLETED" AND DATE(created_at) BETWEEN ? AND ?'
        );
        $refStmt->execute([$startDate, $endDate]);
        $totalRefunds = number_format((float)$refStmt->fetchColumn(), 2, '.', '');

        // Exact bcmath Profit Calculations
        $grossProfit = bcsub($productRevenue, $totalCogs, 2);
        $totalIncome = bcadd($grossProfit, $deliveryIncome, 2);
        $netProfit   = bcsub(bcsub($totalIncome, $totalExpenses, 2), $totalRefunds, 2);

        return [
            'period'               => ['start_date' => $startDate, 'end_date' => $endDate],
            'delivered_orders'     => (int)$rev['delivered_orders'],
            'product_revenue'      => $productRevenue,
            'delivery_income'      => $deliveryIncome,
            'gross_billed_total'   => $grossBilled,
            'cogs'                 => $totalCogs,
            'gross_profit'         => $grossProfit,
            'operating_expenses'   => $totalExpenses,
            'expenses_by_category' => $expensesByCategory,
            'refunds'              => $totalRefunds,
            'net_profit'           => $netProfit,
        ];
    }

    public function getDashboardStats(): array
    {
        $db = Database::getConnection();
        $today = date('Y-m-d');
        $monthStart = date('Y-m-01');

        $todayOrdersStmt = $db->prepare(
            'SELECT COUNT(*) as total_orders,
                    COALESCE(SUM(CASE WHEN order_status != "CANCELLED" THEN COALESCE(final_adjusted_amount, total_amount) ELSE 0 END), 0.00) as total_sales
             FROM orders
             WHERE DATE(created_at) = ?'
        );
        $todayOrdersStmt->execute([$today]);
        $todayRow = $todayOrdersStmt->fetch();

        $pendingCount = (int)$db->query(
            'SELECT COUNT(*) FROM orders WHERE order_status IN ("NEW","CONFIRMED","SOURCING","PACKING","READY_FOR_DELIVERY","OUT_FOR_DELIVERY")'
        )->fetchColumn();

        $lowStockCount = (int)$db->query(
            'SELECT COUNT(*) FROM inventory WHERE available_stock <= reorder_threshold'
        )->fetchColumn();

        $pendingSourcingCount = (int)$db->query(
            'SELECT COUNT(*) FROM order_sourcing os JOIN orders o ON os.order_id = o.id WHERE os.sourcing_status = "PENDING" AND o.order_status NOT IN ("CANCELLED","REFUNDED")'
        )->fetchColumn();

        $customersCount = (int)$db->query(
            'SELECT COUNT(*) FROM users WHERE role_id = 5 AND deleted_at IS NULL'
        )->fetchColumn();

        $todayPnl = $this->getProfitLossReport($today, $today);
        $monthPnl = $this->getProfitLossReport($monthStart, $today);

        return [
            'today_sales'           => (float)$todayRow['total_sales'],
            'today_orders'          => (int)$todayRow['total_orders'],
            'pending_orders'        => $pendingCount,
            'low_stock_items'       => $lowStockCount,
            'pending_sourcing'      => $pendingSourcingCount,
            'total_customers'       => $customersCount,
            'gross_profit'          => (float)$todayPnl['gross_profit'],
            'net_profit'            => (float)$todayPnl['net_profit'],
            'monthly_revenue'       => (float)$monthPnl['gross_billed_total'],
            'monthly_net_profit'    => (float)$monthPnl['net_profit'],
        ];
    }

    public function getSalesReport(string $startDate, string $endDate): array
    {
        $db = Database::getConnection();
        $stmt = $db->prepare(
            'SELECT DATE(created_at) as sale_date,
                    COUNT(*) as orders_count,
                    COALESCE(SUM(COALESCE(final_adjusted_amount, total_amount)), 0.00) as total_sales
             FROM orders
             WHERE order_status != "CANCELLED"
               AND DATE(created_at) BETWEEN ? AND ?
             GROUP BY DATE(created_at)
             ORDER BY sale_date DESC'
        );
        $stmt->execute([$startDate, $endDate]);
        return $stmt->fetchAll();
    }

    public function listExpenses(string $startDate, string $endDate): array
    {
        $db = Database::getConnection();
        $stmt = $db->prepare(
            'SELECT * FROM expenses WHERE expense_date BETWEEN ? AND ? ORDER BY expense_date DESC, id DESC'
        );
        $stmt->execute([$startDate, $endDate]);
        return $stmt->fetchAll();
    }

    public function createExpense(array $data, ?int $adminUserId): array
    {
        $category = trim((string)($data['expense_category'] ?? 'General'));
        $title    = trim((string)($data['title'] ?? ''));
        $amount   = (float)($data['amount'] ?? 0);
        $date     = trim((string)($data['expense_date'] ?? date('Y-m-d')));
        $notes    = trim((string)($data['notes'] ?? ''));

        if ($title === '' || $amount <= 0) {
            throw new RuntimeException('খরচের শিরোনাম এবং পরিমাণ সঠিক হতে হবে।', 422);
        }

        $db = Database::getConnection();
        $amountStr = number_format($amount, 2, '.', '');
        $stmt = $db->prepare(
            'INSERT INTO expenses (expense_category, title, amount, expense_date, created_by_user_id, notes)
             VALUES (?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([$category, $title, $amountStr, $date, $adminUserId, $notes ?: null]);
        $id = (int)$db->lastInsertId();

        $record = [
            'id'               => $id,
            'expense_category' => $category,
            'title'            => $title,
            'amount'           => $amountStr,
            'expense_date'     => $date,
        ];
        AuditLogger::log($db, $adminUserId, 'EXPENSE_CREATED', $record);
        return $record;
    }

    public function processRefund(int $orderId, float $refundAmount, string $reason, int $adminUserId): array
    {
        if ($refundAmount <= 0 || trim($reason) === '') {
            throw new RuntimeException('রিফান্ডের পরিমাণ ও কারণ আবশ্যক।', 422);
        }

        return Database::transaction(function (PDO $tx) use ($orderId, $refundAmount, $reason, $adminUserId): array {
            $stmt = $tx->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
            $stmt->execute([$orderId]);
            $order = $stmt->fetch();

            if (!$order) {
                throw new RuntimeException('অর্ডারটি খুঁজে পাওয়া যায়নি।', 404);
            }

            if (!in_array($order['order_status'], ['DELIVERED', 'REFUND_PENDING'], true)) {
                throw new RuntimeException('কেবল ডেলিভার্ড বা রিফান্ড-পেন্ডিং অর্ডারেই রিফান্ড করা যাবে।', 422);
            }

            $maxRefundable = (float)($order['final_adjusted_amount'] ?? $order['total_amount']);
            if ($refundAmount > $maxRefundable) {
                throw new RuntimeException("রিফান্ডের পরিমাণ অর্ডারের মোট বিলের (৳{$maxRefundable}) বেশি হতে পারবে না।", 422);
            }

            $payStmt = $tx->prepare('SELECT id FROM payments WHERE order_id = ? LIMIT 1');
            $payStmt->execute([$orderId]);
            $paymentId = $payStmt->fetchColumn() ?: null;

            $amountStr = number_format($refundAmount, 2, '.', '');
            $tx->prepare(
                'INSERT INTO refunds (order_id, payment_id, refund_amount, reason, authorized_by_user_id, status)
                 VALUES (?, ?, ?, ?, ?, "COMPLETED")'
            )->execute([$orderId, $paymentId, $amountStr, trim($reason), $adminUserId]);

            $refundId = (int)$tx->lastInsertId();

            $tx->prepare('UPDATE orders SET order_status = "REFUNDED", payment_status = "REFUNDED" WHERE id = ?')
               ->execute([$orderId]);

            if ($paymentId) {
                $tx->prepare('UPDATE payments SET payment_status = "REFUNDED" WHERE id = ?')
                   ->execute([$paymentId]);
            }

            $tx->prepare(
                'INSERT INTO order_status_history (order_id, status, changed_by_user_id, remarks) VALUES (?, "REFUNDED", ?, ?)'
            )->execute([$orderId, $adminUserId, "রিফান্ড সম্পন্ন (৳{$amountStr}): {$reason}"]);

            $res = [
                'refund_id'     => $refundId,
                'order_id'      => $orderId,
                'order_number'  => $order['order_number'],
                'refund_amount' => $amountStr,
                'order_status'  => 'REFUNDED',
            ];
            AuditLogger::log($tx, $adminUserId, 'ORDER_REFUNDED', $res);
            return $res;
        });
    }
}

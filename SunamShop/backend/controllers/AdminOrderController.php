<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use RuntimeException;
use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;
use SunamShop\Services\OrderStateService;
use SunamShop\Services\VariableWeightService;

final class AdminOrderController
{
    public function index(Request $request): void
    {
        $db = Database::getConnection();
        $status = strtoupper(trim((string)$request->getQuery('status', '')));
        $search = trim((string)$request->getQuery('search', ''));
        $page   = max(1, (int)$request->getQuery('page', 1));
        $limit  = min(100, max(1, (int)$request->getQuery('limit', 20)));
        $offset = ($page - 1) * $limit;

        $conditions = ['1=1'];
        $params = [];

        if ($status !== '' && $status !== 'ALL') {
            $conditions[] = 'o.order_status = ?';
            $params[] = $status;
        }

        if ($search !== '') {
            $conditions[] = '(o.order_number LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)';
            $term = '%' . $search . '%';
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
        }

        $where = implode(' AND ', $conditions);

        $countStmt = $db->prepare("SELECT COUNT(*) FROM orders o WHERE $where");
        $countStmt->execute($params);
        $totalItems = (int)$countStmt->fetchColumn();

        $sql = "SELECT o.*, dz.zone_name_bn, dz.zone_name_en,
                       d.id AS delivery_id, d.status AS delivery_status, d.rider_user_id,
                       d.cash_to_collect, d.cash_collected, d.cash_settled, d.failure_reason,
                       r.full_name AS rider_name, r.phone AS rider_phone,
                       (SELECT COUNT(*) FROM order_items WHERE order_id = o.id) as items_count
                FROM orders o
                JOIN delivery_zones dz ON o.delivery_zone_id = dz.id
                LEFT JOIN deliveries d ON d.order_id = o.id
                LEFT JOIN users r ON d.rider_user_id = r.id
                WHERE $where
                ORDER BY o.id DESC
                LIMIT $limit OFFSET $offset";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $orders = $stmt->fetchAll();

        Response::success($orders, 'Orders retrieved successfully.', 200, [
            'pagination' => [
                'current_page' => $page,
                'limit'        => $limit,
                'total_items'  => $totalItems,
                'total_pages'  => max(1, (int)ceil($totalItems / $limit)),
            ],
        ]);
    }

    public function show(Request $request, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        $db = Database::getConnection();

        $stmt = $db->prepare(
            'SELECT o.*, dz.zone_name_bn, dz.zone_name_en, dz.estimated_delivery_time
             FROM orders o
             JOIN delivery_zones dz ON o.delivery_zone_id = dz.id
             WHERE o.id = ? LIMIT 1'
        );
        $stmt->execute([$id]);
        $order = $stmt->fetch();

        if (!$order) {
            Response::notFound('অর্ডারটি খুঁজে পাওয়া যায়নি।');
            return;
        }

        $itemsStmt = $db->prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC');
        $itemsStmt->execute([$id]);
        $order['items'] = $itemsStmt->fetchAll();

        $histStmt = $db->prepare('SELECT * FROM order_status_history WHERE order_id = ? ORDER BY id ASC');
        $histStmt->execute([$id]);
        $order['status_history'] = $histStmt->fetchAll();

        $srcStmt = $db->prepare(
            'SELECT os.*, s.name_bn as supplier_name_bn
             FROM order_sourcing os
             LEFT JOIN suppliers s ON os.supplier_id = s.id
             WHERE os.order_id = ?'
        );
        $srcStmt->execute([$id]);
        $order['sourcing'] = $srcStmt->fetchAll();

        $delStmt = $db->prepare(
            'SELECT d.*, r.full_name AS rider_name, r.phone AS rider_phone
             FROM deliveries d
             LEFT JOIN users r ON d.rider_user_id = r.id
             WHERE d.order_id = ? LIMIT 1'
        );
        $delStmt->execute([$id]);
        $order['delivery'] = $delStmt->fetch() ?: null;

        Response::success($order, 'Order details retrieved successfully.');
    }

    public function updateStatus(Request $request, array $params): void
    {
        $orderId = (int)($params['id'] ?? 0);
        $status  = (string)$request->input('status', '');
        $remarks = trim((string)$request->input('remarks', ''));
        $actorId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($orderId <= 0 || trim($status) === '') {
            Response::error('অর্ডার ID এবং নতুন স্ট্যাটাস আবশ্যক।', 422);
            return;
        }

        try {
            $service = new OrderStateService();
            $res = $service->transition($orderId, $status, $actorId, $remarks);
            Response::success($res, 'অর্ডারের স্ট্যাটাস সফলভাবে আপডেট করা হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }

    public function recordWeight(Request $request, array $params): void
    {
        $orderId = (int)($params['id'] ?? 0);
        $items   = $request->input('items', []);
        $actorId = (int)($request->user['user_id'] ?? 0);

        if ($orderId <= 0 || !is_array($items) || empty($items)) {
            Response::error('অর্ডার ID এবং আইটেমের প্রকৃত ওজন আবশ্যক।', 422);
            return;
        }

        try {
            $service = new VariableWeightService();
            $res = $service->recordActualWeight($orderId, $items, $actorId);
            Response::success($res, 'প্রকৃত ওজন এবং বিল সফলভাবে সংরক্ষিত হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }
}

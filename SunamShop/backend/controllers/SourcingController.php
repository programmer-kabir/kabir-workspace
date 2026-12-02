<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;
use SunamShop\Services\SourcingService;

final class SourcingController
{
    public function pending(Request $request): void
    {
        $status = (string)$request->getQuery('status', 'PENDING');
        $service = new SourcingService();
        $list = $service->getPendingSourcingList($status);
        Response::success($list, 'Local market sourcing list retrieved successfully.');
    }

    public function procure(Request $request, array $params): void
    {
        $sourcingId  = (int)($params['id'] ?? 0);
        $supplierId  = (int)$request->input('supplier_id', 0);
        $procuredQty = (float)$request->input('procured_quantity', 0);
        $actualCost  = (float)$request->input('actual_procured_cost', 0);
        $adminId     = (int)($request->user['user_id'] ?? 0);

        if ($sourcingId <= 0 || $supplierId <= 0) {
            Response::error('সোর্সিং ID এবং সাপ্লায়ার নির্বাচন করা আবশ্যক।', 422);
            return;
        }

        try {
            $service = new SourcingService();
            $res = $service->markItemProcured($sourcingId, $supplierId, $procuredQty, $actualCost, $adminId);
            Response::success($res, 'বাজার সংগ্রহ সফলভাবে রেকর্ড করা হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }

    public function suppliers(Request $request): void
    {
        $service = new SourcingService();
        Response::success($service->listSuppliers(), 'Suppliers retrieved successfully.');
    }

    public function createSupplier(Request $request): void
    {
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;
        try {
            $service = new SourcingService();
            $res = $service->createSupplier($request->getBody(), $adminId);
            Response::success($res, 'সাপ্লায়ার সফলভাবে যোগ করা হয়েছে।', 201);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
        }
    }

    public function paySupplier(Request $request, array $params): void
    {
        $supplierId = (int)($params['id'] ?? 0);
        $amount     = (float)$request->input('amount', 0);
        $adminId    = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($supplierId <= 0 || $amount <= 0) {
            Response::error('সাপ্লায়ার ও সঠিক পেমেন্ট পরিমাণ আবশ্যক।', 422);
            return;
        }

        $db = Database::getConnection();
        $stmt = $db->prepare('SELECT * FROM suppliers WHERE id = ? LIMIT 1');
        $stmt->execute([$supplierId]);
        $supplier = $stmt->fetch();
        if (!$supplier) {
            Response::notFound('সাপ্লায়ার খুঁজে পাওয়া যায়নি।');
            return;
        }

        $newBal = bcsub((string)$supplier['current_balance'], number_format($amount, 2, '.', ''), 2);
        $db->prepare('UPDATE suppliers SET current_balance = ? WHERE id = ?')->execute([$newBal, $supplierId]);
        AuditLogger::log($db, $adminId, 'SUPPLIER_PAYMENT', ['supplier_id' => $supplierId, 'paid' => $amount, 'new_balance' => $newBal]);

        Response::success(['supplier_id' => $supplierId, 'current_balance' => $newBal], 'সাপ্লায়ার বকেয়া পরিশোধ রেকর্ড করা হয়েছে।');
    }
}

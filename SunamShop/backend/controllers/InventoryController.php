<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use RuntimeException;
use SunamShop\Core\Request;
use SunamShop\Core\Response;
use SunamShop\Services\InventoryService;

final class InventoryController
{
    public function index(Request $request): void
    {
        $lowOnly = $request->getQuery('low_stock') === '1' || $request->getQuery('low_stock') === 'true';
        $service = new InventoryService();
        Response::success($service->listInventory($lowOnly), 'Inventory retrieved successfully.');
    }

    public function adjust(Request $request): void
    {
        $productId    = (int)$request->input('product_id', 0);
        $movementType = strtoupper(trim((string)$request->input('movement_type', '')));
        $quantity     = (float)$request->input('quantity', 0);
        $remarks      = trim((string)$request->input('remarks', ''));
        $adminId      = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($productId <= 0 || $movementType === '') {
            Response::error('পণ্য ID এবং মুভমেন্ট টাইপ আবশ্যক।', 422);
            return;
        }

        try {
            $service = new InventoryService();
            $res = $service->adjustStock($productId, $movementType, $quantity, $remarks, $adminId);
            Response::success($res, 'ইনভেন্টরি সফলভাবে আপডেট করা হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }

    public function movements(Request $request): void
    {
        $productId = $request->getQuery('product_id') ? (int)$request->getQuery('product_id') : null;
        $limit     = (int)$request->getQuery('limit', 50);
        $service   = new InventoryService();
        Response::success($service->listMovements($productId, $limit), 'Stock movements retrieved successfully.');
    }

    public function recordPurchase(Request $request): void
    {
        $supplierId   = (int)$request->input('supplier_id', 0);
        $items        = $request->input('items', []);
        $paidAmount   = (float)$request->input('paid_amount', 0);
        $purchaseDate = trim((string)$request->input('purchase_date', date('Y-m-d')));
        $invoiceNo    = $request->input('invoice_number');
        $adminId      = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($supplierId <= 0 || !is_array($items) || empty($items)) {
            Response::error('সাপ্লায়ার এবং ক্রয় আইটেম তালিকা আবশ্যক।', 422);
            return;
        }

        try {
            $service = new InventoryService();
            $res = $service->recordPurchase($supplierId, $items, $paidAmount, $purchaseDate, $invoiceNo, $adminId);
            Response::success($res, 'পাইকারি ক্রয় ইনভয়েস ও স্টক সফলভাবে সংরক্ষিত হয়েছে।', 201);
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }
}

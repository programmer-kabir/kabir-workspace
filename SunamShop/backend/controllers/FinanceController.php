<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use RuntimeException;
use SunamShop\Core\Request;
use SunamShop\Core\Response;
use SunamShop\Services\FinanceService;

final class FinanceController
{
    public function dashboardStats(Request $request): void
    {
        $service = new FinanceService();
        Response::success($service->getDashboardStats(), 'Admin dashboard statistics retrieved successfully.');
    }

    public function profitLoss(Request $request): void
    {
        $startDate = trim((string)$request->getQuery('start_date', date('Y-m-01')));
        $endDate   = trim((string)$request->getQuery('end_date', date('Y-m-d')));
        $service   = new FinanceService();
        Response::success($service->getProfitLossReport($startDate, $endDate), 'Profit & Loss report retrieved successfully.');
    }

    public function salesReport(Request $request): void
    {
        $startDate = trim((string)$request->getQuery('start_date', date('Y-m-01')));
        $endDate   = trim((string)$request->getQuery('end_date', date('Y-m-d')));
        $service   = new FinanceService();
        Response::success($service->getSalesReport($startDate, $endDate), 'Sales report retrieved successfully.');
    }

    public function expenses(Request $request): void
    {
        $startDate = trim((string)$request->getQuery('start_date', date('Y-m-01')));
        $endDate   = trim((string)$request->getQuery('end_date', date('Y-m-d')));
        $service   = new FinanceService();
        Response::success($service->listExpenses($startDate, $endDate), 'Expenses retrieved successfully.');
    }

    public function createExpense(Request $request): void
    {
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;
        try {
            $service = new FinanceService();
            $res = $service->createExpense($request->getBody(), $adminId);
            Response::success($res, 'খরচের হিসাব সফলভাবে যুক্ত করা হয়েছে।', 201);
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), 422);
        }
    }

    public function refund(Request $request, array $params): void
    {
        $orderId = (int)($params['id'] ?? 0);
        $amount  = (float)$request->input('refund_amount', 0);
        $reason  = trim((string)$request->input('reason', ''));
        $adminId = (int)($request->user['user_id'] ?? 0);

        try {
            $service = new FinanceService();
            $res = $service->processRefund($orderId, $amount, $reason, $adminId);
            Response::success($res, 'রিফান্ড সফলভাবে সম্পন্ন করা হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }
}

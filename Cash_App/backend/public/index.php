<?php
/**
 * My Cash — Single Entry REST API Front Controller (/api/v1/...)
 */

declare(strict_types=1);

$config = require dirname(__DIR__) . '/config/env.php';
date_default_timezone_set($config['timezone'] ?? 'Asia/Dhaka');

require_once dirname(__DIR__) . '/helpers/Response.php';
require_once dirname(__DIR__) . '/middleware/CorsMiddleware.php';
require_once dirname(__DIR__) . '/middleware/AuthMiddleware.php';
require_once dirname(__DIR__) . '/config/database.php';
require_once dirname(__DIR__) . '/controllers/AuthController.php';
require_once dirname(__DIR__) . '/controllers/WalletController.php';
require_once dirname(__DIR__) . '/controllers/CategoryController.php';
require_once dirname(__DIR__) . '/controllers/TransactionController.php';
require_once dirname(__DIR__) . '/controllers/ReceiptController.php';
require_once dirname(__DIR__) . '/controllers/PartyLedgerController.php';
require_once dirname(__DIR__) . '/controllers/EmiController.php';
require_once dirname(__DIR__) . '/controllers/BillController.php';
require_once dirname(__DIR__) . '/controllers/SavingsAssetController.php';
require_once dirname(__DIR__) . '/controllers/BudgetController.php';
require_once dirname(__DIR__) . '/controllers/DashboardController.php';
require_once dirname(__DIR__) . '/controllers/ReportController.php';

CorsMiddleware::handle($config);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$requestUri = $_SERVER['REQUEST_URI'] ?? '/';
$path = parse_url($requestUri, PHP_URL_PATH) ?: '/';

// Support both PHP built-in server (/api/v1/...) and Apache subdirectory hosting
$apiPos = strpos($path, '/api/v1');
$route = $apiPos !== false ? substr($path, $apiPos) : $path;
$route = rtrim($route, '/') ?: '/';

try {
    $pdo = Database::connect($config);

    // Public Routes
    if ($method === 'GET' && ($route === '/api/v1/health' || $route === '/')) {
        $dbVersion = $pdo->query('SELECT VERSION()')->fetchColumn();
        $categoryCount = (int) $pdo->query('SELECT COUNT(*) FROM categories WHERE is_active = 1')->fetchColumn();

        Response::success('My Cash API সচল আছে', [
            'app' => $config['app_name'],
            'phase' => 'Phase 5 Ready',
            'php_version' => PHP_VERSION,
            'db_version' => $dbVersion,
            'default_categories' => $categoryCount,
            'server_time' => date('c'),
        ]);
    }

    if ($method === 'POST' && $route === '/api/v1/auth/register') {
        AuthController::register($pdo, $config);
    }
    if ($method === 'POST' && $route === '/api/v1/auth/login') {
        AuthController::login($pdo, $config);
    }

    // Authenticated Routes
    $user = AuthMiddleware::authenticate($pdo, $config);

    if ($method === 'POST' && $route === '/api/v1/auth/logout-all') {
        AuthController::logoutAll($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/auth/pin-verify') {
        AuthController::pinVerify($pdo, $user);
    }
    if ($method === 'GET' && $route === '/api/v1/profile') {
        AuthController::getProfile($user);
    }
    if ($method === 'PUT' && $route === '/api/v1/profile') {
        AuthController::updateProfile($pdo, $config, $user);
    }

    // Full Monitoring Board, Reports, Backup & Audit Logs
    if ($method === 'GET' && $route === '/api/v1/dashboard/monitor') {
        DashboardController::monitor($pdo, $user);
    }
    if ($method === 'GET' && $route === '/api/v1/reports/export') {
        ReportController::exportReport($pdo, $user);
    }
    if ($method === 'GET' && $route === '/api/v1/backup/export') {
        ReportController::backup($pdo, $user);
    }
    if ($method === 'GET' && $route === '/api/v1/audit-logs') {
        ReportController::auditLogs($pdo, $user);
    }

    // Wallets & Transfers
    if ($method === 'GET' && $route === '/api/v1/wallets') {
        WalletController::index($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/wallets') {
        WalletController::store($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/wallets/onboarding') {
        WalletController::onboarding($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/wallets/transfer') {
        TransactionController::transfer($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/wallets/reconcile') {
        WalletController::reconcile($pdo, $user);
    }
    if (preg_match('#^/api/v1/wallets/(\d+)$#', $route, $m)) {
        $walletId = (int) $m[1];
        if ($method === 'PUT') WalletController::update($pdo, $user, $walletId);
        if ($method === 'DELETE') WalletController::destroy($pdo, $user, $walletId);
    }

    // Categories
    if ($method === 'GET' && $route === '/api/v1/categories') {
        CategoryController::index($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/categories') {
        CategoryController::store($pdo, $user);
    }
    if (preg_match('#^/api/v1/categories/(\d+)$#', $route, $m)) {
        $categoryId = (int) $m[1];
        if ($method === 'PUT') CategoryController::update($pdo, $user, $categoryId);
        if ($method === 'DELETE') CategoryController::destroy($pdo, $user, $categoryId);
    }

    // Transactions & Split Bills
    if ($method === 'GET' && $route === '/api/v1/transactions') {
        TransactionController::index($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/transactions') {
        TransactionController::store($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/transactions/split') {
        TransactionController::split($pdo, $user);
    }
    if (preg_match('#^/api/v1/transactions/(\d+)$#', $route, $m)) {
        $txId = (int) $m[1];
        if ($method === 'PUT') TransactionController::update($pdo, $user, $txId);
        if ($method === 'DELETE') TransactionController::destroy($pdo, $user, $txId);
    }

    // Protected Receipts
    if ($method === 'POST' && $route === '/api/v1/receipts/upload') {
        ReceiptController::upload($config, $user);
    }
    if ($method === 'GET' && preg_match('#^/api/v1/receipts/([^/]+)$#', $route, $m)) {
        ReceiptController::show($config, $user, $m[1]);
    }

    // Parties, Loans & Shop Baki
    if ($method === 'GET' && $route === '/api/v1/parties') {
        PartyLedgerController::indexParties($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/parties') {
        PartyLedgerController::storeParty($pdo, $user);
    }
    if ($method === 'PUT' && preg_match('#^/api/v1/parties/(\d+)$#', $route, $m)) {
        PartyLedgerController::updateParty($pdo, $user, (int) $m[1]);
    }
    if ($method === 'GET' && preg_match('#^/api/v1/parties/(\d+)/ledger$#', $route, $m)) {
        PartyLedgerController::partyLedger($pdo, $user, (int) $m[1]);
    }
    if ($method === 'POST' && $route === '/api/v1/ledger/loan') {
        PartyLedgerController::recordLoan($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/ledger/baki') {
        PartyLedgerController::recordBaki($pdo, $user);
    }
    if ($method === 'DELETE' && preg_match('#^/api/v1/ledger/(\d+)$#', $route, $m)) {
        PartyLedgerController::deleteLedgerEntry($pdo, $user, (int) $m[1]);
    }

    // EMI Loans
    if ($method === 'GET' && $route === '/api/v1/emi') {
        EmiController::index($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/emi') {
        EmiController::store($pdo, $user);
    }
    if ($method === 'POST' && preg_match('#^/api/v1/emi/(\d+)/pay$#', $route, $m)) {
        EmiController::pay($pdo, $user, (int) $m[1]);
    }
    if ($method === 'DELETE' && preg_match('#^/api/v1/emi/(\d+)$#', $route, $m)) {
        EmiController::destroy($pdo, $user, (int) $m[1]);
    }

    // Recurring Bills
    if ($method === 'GET' && $route === '/api/v1/bills') {
        BillController::index($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/bills') {
        BillController::store($pdo, $user);
    }
    if ($method === 'POST' && preg_match('#^/api/v1/bills/(\d+)/pay$#', $route, $m)) {
        BillController::pay($pdo, $user, (int) $m[1]);
    }
    if ($method === 'DELETE' && preg_match('#^/api/v1/bills/(\d+)$#', $route, $m)) {
        BillController::destroy($pdo, $user, (int) $m[1]);
    }

    // Savings, DPS & FDR
    if ($method === 'GET' && $route === '/api/v1/savings') {
        SavingsAssetController::indexSavings($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/savings') {
        SavingsAssetController::storeSaving($pdo, $user);
    }
    if ($method === 'POST' && preg_match('#^/api/v1/savings/(\d+)/deposit$#', $route, $m)) {
        SavingsAssetController::depositSaving($pdo, $user, (int) $m[1]);
    }
    if ($method === 'POST' && preg_match('#^/api/v1/savings/(\d+)/withdraw$#', $route, $m)) {
        SavingsAssetController::withdrawSaving($pdo, $user, (int) $m[1]);
    }
    if ($method === 'DELETE' && preg_match('#^/api/v1/savings/(\d+)$#', $route, $m)) {
        SavingsAssetController::destroySaving($pdo, $user, (int) $m[1]);
    }

    // Refundable Deposits & Assets
    if ($method === 'GET' && $route === '/api/v1/assets') {
        SavingsAssetController::indexAssets($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/assets') {
        SavingsAssetController::storeAsset($pdo, $user);
    }
    if (preg_match('#^/api/v1/assets/(\d+)$#', $route, $m)) {
        $assetId = (int) $m[1];
        if ($method === 'PUT') SavingsAssetController::updateAsset($pdo, $user, $assetId);
        if ($method === 'DELETE') SavingsAssetController::destroyAsset($pdo, $user, $assetId);
    }
    if ($method === 'POST' && preg_match('#^/api/v1/assets/(\d+)/refund$#', $route, $m)) {
        SavingsAssetController::refundAsset($pdo, $user, (int) $m[1]);
    }

    // Monthly Budgets
    if ($method === 'GET' && $route === '/api/v1/budgets') {
        BudgetController::index($pdo, $user);
    }
    if ($method === 'POST' && $route === '/api/v1/budgets') {
        BudgetController::store($pdo, $user);
    }
    if ($method === 'DELETE' && preg_match('#^/api/v1/budgets/(\d+)$#', $route, $m)) {
        BudgetController::destroy($pdo, $user, (int) $m[1]);
    }

    Response::error('নির্দিষ্ট API রুট পাওয়া যায়নি', [
        'method' => $method,
        'route' => $route,
    ], 404);
} catch (Throwable $e) {
    $details = ($config['app_env'] === 'local') ? ['error' => $e->getMessage()] : null;
    Response::error('সার্ভার বা ডাটাবেজ কানেকশনে সমস্যা হয়েছে', $details, 500);
}

<?php

declare(strict_types=1);

$baseDir = dirname(__DIR__);

require_once $baseDir . '/core/Config.php';
Config::load();

// CORS handling (strict origin allowlist — never reflect arbitrary origins with credentials)
$configuredOrigins = array_values(array_filter(array_map(
    'trim',
    explode(',', (string) Config::get('CORS_ALLOWED_ORIGINS', 'https://sunam.shop,https://www.sunam.shop,https://admin.sunam.shop,https://app.sunam.shop,http://localhost:5173,http://localhost:5174,http://127.0.0.1:5173,http://127.0.0.1:5174'))
)));
$reqOrigin = isset($_SERVER['HTTP_ORIGIN']) ? rtrim((string) $_SERVER['HTTP_ORIGIN'], '/') : '';
header('Vary: Origin');
if ($reqOrigin !== '' && in_array($reqOrigin, array_map(static fn(string $o): string => rtrim($o, '/'), $configuredOrigins), true)) {
    header("Access-Control-Allow-Origin: {$reqOrigin}");
    header('Access-Control-Allow-Credentials: true');
}
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-CSRF-Token');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Max-Age: 86400');

// Fast-exit OPTIONS preflight BEFORE loading remaining core classes
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

require_once $baseDir . '/core/Database.php';
require_once $baseDir . '/core/Response.php';
require_once $baseDir . '/core/Router.php';
require_once $baseDir . '/core/Models/User.php';
require_once $baseDir . '/core/Services/CsvHelper.php';
require_once $baseDir . '/core/Services/CatalogCrud.php';
require_once $baseDir . '/core/Services/StockService.php';
require_once $baseDir . '/core/Services/SalesService.php';
require_once $baseDir . '/core/Services/AccountService.php';
require_once $baseDir . '/core/Services/CashLedgerService.php';
require_once $baseDir . '/core/Services/ReportService.php';
require_once $baseDir . '/core/Services/BusinessRules.php';
require_once $baseDir . '/core/Services/OfferService.php';
require_once $baseDir . '/core/Services/RewardCreditService.php';
require_once $baseDir . '/core/Services/InvestorService.php';
require_once $baseDir . '/core/Services/MailService.php';
require_once $baseDir . '/core/Services/NotificationService.php';
require_once $baseDir . '/core/Services/ImageService.php';
require_once $baseDir . '/core/Middleware/AuthMiddleware.php';
require_once $baseDir . '/core/Middleware/PermissionMiddleware.php';

try {
    Router::dispatch($_SERVER['REQUEST_URI'] ?? '/');
} catch (Throwable $e) {
    $debug = Config::get('APP_DEBUG', 'false') === 'true';
    Response::error(
        $debug ? $e->getMessage() : 'Internal server error.',
        500
    );
}

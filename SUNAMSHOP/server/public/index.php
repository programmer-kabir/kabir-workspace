<?php

declare(strict_types=1);

$baseDir = dirname(__DIR__);

require_once $baseDir . '/core/Config.php';
require_once $baseDir . '/core/Database.php';
require_once $baseDir . '/core/Response.php';
require_once $baseDir . '/core/Router.php';
require_once $baseDir . '/core/Models/User.php';
require_once $baseDir . '/core/Services/CsvHelper.php';
require_once $baseDir . '/core/Services/CatalogCrud.php';
require_once $baseDir . '/core/Services/StockService.php';
require_once $baseDir . '/core/Services/SalesService.php';
require_once $baseDir . '/core/Services/AccountService.php';
require_once $baseDir . '/core/Services/ReportService.php';
require_once $baseDir . '/core/Services/BusinessRules.php';
require_once $baseDir . '/core/Services/InvestorService.php';
require_once $baseDir . '/core/Services/MailService.php';
require_once $baseDir . '/core/Services/NotificationService.php';
require_once $baseDir . '/core/Services/ImageService.php';
require_once $baseDir . '/core/Middleware/AuthMiddleware.php';
require_once $baseDir . '/core/Middleware/PermissionMiddleware.php';

Config::load();

// Local XAMPP & Vite dev CORS handling
$origin = $_SERVER['HTTP_ORIGIN'] ?? '*';
header("Access-Control-Allow-Origin: {$origin}");
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, X-CSRF-Token');
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

try {
    Router::dispatch($_SERVER['REQUEST_URI'] ?? '/');
} catch (Throwable $e) {
    $debug = Config::get('APP_DEBUG', 'false') === 'true';
    Response::error(
        $debug ? $e->getMessage() : 'Internal server error.',
        500
    );
}

<?php
declare(strict_types=1);

/**
 * SUNAM SHOP — Master RESTful Front Controller
 * Location: Sunamganj Sadar, Bangladesh
 */

// Enable strict error reporting in development
error_reporting(E_ALL);
ini_set('display_errors', '1');

// Autoload core namespaces (case-safe directory mapping for Linux Shared Hosting)
spl_autoload_register(function (string $class): void {
    $prefix = 'SunamShop\\';
    if (!str_starts_with($class, $prefix)) {
        return;
    }

    $relative = substr($class, strlen($prefix));
    $parts = explode('\\', $relative);
    $fileName = array_pop($parts);
    $dirPath = implode('/', array_map('strtolower', $parts));
    $path = __DIR__ . '/../' . ($dirPath !== '' ? $dirPath . '/' : '') . $fileName . '.php';

    if (file_exists($path)) {
        require_once $path;
    }
});

use SunamShop\Core\Request;
use SunamShop\Core\Router;
use SunamShop\Middleware\CorsMiddleware;
use SunamShop\Middleware\AuthMiddleware;
use SunamShop\Middleware\RoleMiddleware;
use SunamShop\Controllers\HealthController;
use SunamShop\Controllers\AuthController;
use SunamShop\Controllers\CategoryController;
use SunamShop\Controllers\ProductController;
use SunamShop\Controllers\DeliveryZoneController;
use SunamShop\Controllers\OrderController;
use SunamShop\Controllers\AddressController;
use SunamShop\Controllers\AdminOrderController;
use SunamShop\Controllers\SourcingController;
use SunamShop\Controllers\InventoryController;
use SunamShop\Controllers\FinanceController;
use SunamShop\Controllers\AdminCatalogController;
use SunamShop\Controllers\AdminSystemController;
use SunamShop\Controllers\AdminDeliveryController;
use SunamShop\Controllers\RiderController;

$request = new Request();
$router = new Router();

// 1. Global CORS Middleware
$router->addGlobalMiddleware([CorsMiddleware::class, 'handle']);

// 2. Health & Diagnostic Routes
$router->get('/api/v1/health', [HealthController::class, 'check']);

// 3. Authentication Routes
$router->post('/api/v1/auth/register', [AuthController::class, 'register']);
$router->post('/api/v1/auth/login', [AuthController::class, 'login']);
$router->get('/api/v1/auth/me', [AuthController::class, 'me'], [[AuthMiddleware::class, 'handle']]);

// 4. Catalog & Location Routes (Public)
$router->get('/api/v1/categories', [CategoryController::class, 'index']);
$router->get('/api/v1/products', [ProductController::class, 'index']);
$router->get('/api/v1/products/{slug}', [ProductController::class, 'show']);
$router->get('/api/v1/delivery-zones', [DeliveryZoneController::class, 'index']);

// 5. Orders & Account Routes
$router->post('/api/v1/orders', [OrderController::class, 'store']);
$router->get('/api/v1/orders/my-orders', [OrderController::class, 'myOrders'], [[AuthMiddleware::class, 'handle']]);
$router->get('/api/v1/orders/{orderNumber}/track', [OrderController::class, 'track']);
$router->post('/api/v1/orders/{orderNumber}/approve-weight', [OrderController::class, 'approveWeight']);

$router->get('/api/v1/account/addresses', [AddressController::class, 'index'], [[AuthMiddleware::class, 'handle']]);
$router->post('/api/v1/account/addresses', [AddressController::class, 'store'], [[AuthMiddleware::class, 'handle']]);
$router->delete('/api/v1/account/addresses/{id}', [AddressController::class, 'destroy'], [[AuthMiddleware::class, 'handle']]);

// 6. Admin Protected Routes (Role: 1 = SUPER_ADMIN, 2 = ADMIN, 3 = STORE_MANAGER)
$adminAuth = [[AuthMiddleware::class, 'handle'], RoleMiddleware::hasAny([1, 2, 3])];

// Dashboard & Financial Reports
$router->get('/api/v1/admin/dashboard/stats', [FinanceController::class, 'dashboardStats'], $adminAuth);
$router->get('/api/v1/admin/reports/profit-loss', [FinanceController::class, 'profitLoss'], $adminAuth);
$router->get('/api/v1/admin/reports/sales', [FinanceController::class, 'salesReport'], $adminAuth);
$router->get('/api/v1/admin/expenses', [FinanceController::class, 'expenses'], $adminAuth);
$router->post('/api/v1/admin/expenses', [FinanceController::class, 'createExpense'], $adminAuth);

// Order Lifecycle, Variable Weight Scaling & Refunds
$router->get('/api/v1/admin/orders', [AdminOrderController::class, 'index'], $adminAuth);
$router->get('/api/v1/admin/orders/{id}', [AdminOrderController::class, 'show'], $adminAuth);
$router->patch('/api/v1/admin/orders/{id}/status', [AdminOrderController::class, 'updateStatus'], $adminAuth);
$router->patch('/api/v1/admin/orders/{id}/record-weight', [AdminOrderController::class, 'recordWeight'], $adminAuth);
$router->post('/api/v1/admin/orders/{id}/refund', [FinanceController::class, 'refund'], $adminAuth);

// Local Market Sourcing & Suppliers
$router->get('/api/v1/admin/sourcing/pending', [SourcingController::class, 'pending'], $adminAuth);
$router->patch('/api/v1/admin/sourcing/{id}/procure', [SourcingController::class, 'procure'], $adminAuth);
$router->get('/api/v1/admin/suppliers', [SourcingController::class, 'suppliers'], $adminAuth);
$router->post('/api/v1/admin/suppliers', [SourcingController::class, 'createSupplier'], $adminAuth);
$router->post('/api/v1/admin/suppliers/{id}/pay', [SourcingController::class, 'paySupplier'], $adminAuth);

// Warehouse Inventory, Movements & Purchases
$router->get('/api/v1/admin/inventory', [InventoryController::class, 'index'], $adminAuth);
$router->post('/api/v1/admin/inventory/adjust', [InventoryController::class, 'adjust'], $adminAuth);
$router->get('/api/v1/admin/inventory/movements', [InventoryController::class, 'movements'], $adminAuth);
$router->post('/api/v1/admin/purchases', [InventoryController::class, 'recordPurchase'], $adminAuth);

// Admin Catalog (Products & Categories CRUD)
$router->get('/api/v1/admin/products', [AdminCatalogController::class, 'products'], $adminAuth);
$router->post('/api/v1/admin/products', [AdminCatalogController::class, 'storeProduct'], $adminAuth);
$router->put('/api/v1/admin/products/{id}', [AdminCatalogController::class, 'updateProduct'], $adminAuth);
$router->delete('/api/v1/admin/products/{id}', [AdminCatalogController::class, 'deleteProduct'], $adminAuth);
$router->get('/api/v1/admin/categories', [AdminCatalogController::class, 'categories'], $adminAuth);
$router->post('/api/v1/admin/categories', [AdminCatalogController::class, 'storeCategory'], $adminAuth);
$router->put('/api/v1/admin/categories/{id}', [AdminCatalogController::class, 'updateCategory'], $adminAuth);

// Store Settings & Audit Logs
$router->get('/api/v1/admin/settings', [AdminSystemController::class, 'settings'], $adminAuth);
$router->put('/api/v1/admin/settings', [AdminSystemController::class, 'updateSettings'], $adminAuth);
$router->get('/api/v1/admin/audit-logs', [AdminSystemController::class, 'auditLogs'], $adminAuth);

// Phase 5: Delivery Zones, Areas, Dispatch & COD Reconciliation (Admin)
$router->get('/api/v1/admin/delivery-zones', [AdminDeliveryController::class, 'zones'], $adminAuth);
$router->post('/api/v1/admin/delivery-zones', [AdminDeliveryController::class, 'storeZone'], $adminAuth);
$router->put('/api/v1/admin/delivery-zones/{id}', [AdminDeliveryController::class, 'updateZone'], $adminAuth);
$router->post('/api/v1/admin/delivery-areas', [AdminDeliveryController::class, 'storeArea'], $adminAuth);
$router->put('/api/v1/admin/delivery-areas/{id}', [AdminDeliveryController::class, 'updateArea'], $adminAuth);
$router->delete('/api/v1/admin/delivery-areas/{id}', [AdminDeliveryController::class, 'deleteArea'], $adminAuth);

$router->get('/api/v1/admin/riders', [AdminDeliveryController::class, 'riders'], $adminAuth);
$router->post('/api/v1/admin/riders', [AdminDeliveryController::class, 'storeRider'], $adminAuth);
$router->patch('/api/v1/admin/riders/{id}/status', [AdminDeliveryController::class, 'updateRiderStatus'], $adminAuth);
$router->post('/api/v1/admin/riders/{id}/settle-cod', [AdminDeliveryController::class, 'settleRiderCod'], $adminAuth);

$router->get('/api/v1/admin/deliveries', [AdminDeliveryController::class, 'deliveries'], $adminAuth);
$router->post('/api/v1/admin/orders/{id}/assign-delivery', [AdminDeliveryController::class, 'assignOrder'], $adminAuth);
$router->post('/api/v1/admin/deliveries/{id}/settle-cod', [AdminDeliveryController::class, 'settleCod'], $adminAuth);

// 7. Delivery Rider Portal Routes (Role: 4 = DELIVERY_STAFF)
$riderAuth = [[AuthMiddleware::class, 'handle'], RoleMiddleware::hasAny([4])];
$router->get('/api/v1/rider/deliveries', [RiderController::class, 'deliveries'], $riderAuth);
$router->get('/api/v1/rider/deliveries/{id}', [RiderController::class, 'show'], $riderAuth);
$router->patch('/api/v1/rider/deliveries/{id}/status', [RiderController::class, 'updateStatus'], $riderAuth);

// Dispatch incoming request
$router->dispatch($request);

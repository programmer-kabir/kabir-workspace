<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['home.view', 'quotation.view', 'sell.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

$quotations = SalesService::fetchSalesList($pdo, $businessId, [
    'status'      => 'quotation',
    'location_id' => (int) ($_GET['location_id'] ?? 0),
]);

Response::json(['quotations' => array_slice($quotations, 0, 20)]);

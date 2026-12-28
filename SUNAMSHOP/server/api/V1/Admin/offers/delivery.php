<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'sell.update', 'settings.manage']);

if ($method === 'GET') {
    Response::json([
        'settings'          => OfferService::getDeliveryOfferSettings($pdo, $businessId),
        'migration_pending' => !OfferService::tablesReady($pdo),
    ]);
}

if ($method === 'POST' || $method === 'PUT') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'settings.manage']);
    $input = Response::requestJson();
    $saved = OfferService::saveDeliveryOfferSettings($pdo, $businessId, $input);
    Response::json(['message' => 'Free delivery & offer settings saved.', 'settings' => $saved]);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'pos.view', 'draft.view', 'quotation.view', 'shipment.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

$detail = SalesService::fetchSaleDetail($pdo, $businessId, $id);
if (!$detail) {
    Response::error('Sale not found.', 404);
}

Response::json($detail);

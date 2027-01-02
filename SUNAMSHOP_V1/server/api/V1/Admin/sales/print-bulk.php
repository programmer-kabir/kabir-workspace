<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'pos.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();
$ids        = array_values(array_unique(array_filter(array_map('intval', (array) ($input['ids'] ?? [])))));

if (empty($ids)) {
    Response::error('Select at least one sale.', 422);
}

$results = [];
foreach ($ids as $id) {
    $detail = SalesService::fetchSaleDetail($pdo, $businessId, $id);
    if ($detail) {
        $results[] = $detail;
    }
}

Response::json(['invoices' => $results]);

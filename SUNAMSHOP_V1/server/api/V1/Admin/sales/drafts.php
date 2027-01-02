<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['draft.view', 'sell.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

$drafts = SalesService::fetchSalesList($pdo, $businessId, [
    'auth_user'   => $authUser,
    'status'      => 'draft',
    'location_id' => (int) ($_GET['location_id'] ?? 0),
    'contact_id'  => (int) ($_GET['contact_id'] ?? 0),
    'created_by'  => (int) ($_GET['created_by'] ?? 0),
    'product_id'  => (int) ($_GET['product_id'] ?? 0),
    'start_date'  => trim((string) ($_GET['start_date'] ?? '')),
    'end_date'    => trim((string) ($_GET['end_date'] ?? '')),
    'search'      => trim((string) ($_GET['search'] ?? '')),
]);

Response::json(['drafts' => $drafts]);

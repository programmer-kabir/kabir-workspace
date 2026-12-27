<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'pos.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

$sales = SalesService::fetchSalesList($pdo, $businessId, [
    'auth_user'       => $authUser,
    'final_only'      => empty($_GET['status']) && empty($_GET['include_drafts']),
    'status'          => trim((string) ($_GET['status'] ?? '')),
    'is_direct_sale'  => isset($_GET['is_direct_sale']) && $_GET['is_direct_sale'] !== '' ? (int) $_GET['is_direct_sale'] : null,
    'location_id'     => (int) ($_GET['location_id'] ?? 0),
    'contact_id'      => (int) ($_GET['contact_id'] ?? 0),
    'created_by'      => (int) ($_GET['created_by'] ?? 0),
    'payment_status'  => trim((string) ($_GET['payment_status'] ?? '')),
    'shipping_status' => trim((string) ($_GET['shipping_status'] ?? '')),
    'start_date'      => trim((string) ($_GET['start_date'] ?? '')),
    'end_date'        => trim((string) ($_GET['end_date'] ?? '')),
    'product_id'      => (int) ($_GET['product_id'] ?? 0),
    'search'          => trim((string) ($_GET['search'] ?? '')),
]);

Response::json(['sales' => $sales]);

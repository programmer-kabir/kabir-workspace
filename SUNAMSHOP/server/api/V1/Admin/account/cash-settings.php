<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage', 'account.approve']);
    Response::json([
        'settings'         => CashLedgerService::getApprovalSettings($pdo, $businessId),
        'active_approvers' => CashLedgerService::countActiveApprovers($pdo, $businessId),
    ]);
}

if ($method === 'POST' || $method === 'PUT') {
    PermissionMiddleware::requirePermission($authUser, 'account.approve');
    $input = Response::requestJson();
    $saved = CashLedgerService::saveApprovalSettings($pdo, $businessId, $input);
    Response::json([
        'message'  => 'Cash approval settings saved.',
        'settings' => $saved,
    ]);
}

Response::error('Method not allowed.', 405);

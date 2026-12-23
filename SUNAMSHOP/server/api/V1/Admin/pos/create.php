<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'pos.create');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();
if (!empty($input['is_suspended'])) {
    $input['status'] = 'draft';
}
$status     = strtolower(trim((string) ($input['status'] ?? 'final')));

if ($status === 'final') {
    $openReg = SalesService::getOpenRegister($pdo, $businessId, (int) $authUser['id']);
    if (!$openReg) {
        Response::error('Open a cash register before finalizing POS sales.', 422);
    }
}

$result = Database::transaction(function (PDO $db) use ($authUser, $input): array {
    return SalesService::createOrUpdateSale($db, $authUser, $input, true, !empty($input['id']) ? (int) $input['id'] : null);
});

Response::json($result, 201);

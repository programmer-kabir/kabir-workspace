<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['sell.create', 'pos.create']);

$input  = Response::requestJson();
$result = Database::transaction(function (PDO $db) use ($authUser, $input): array {
    return SalesService::createOrUpdateSale($db, $authUser, $input, false, null);
});

Response::json($result, 201);

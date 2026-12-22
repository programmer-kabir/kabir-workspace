<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['pos.create', 'cash_register.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$userId     = (int) $authUser['id'];
$input      = Response::requestJson();

$existing = SalesService::getOpenRegister($pdo, $businessId, $userId);
if ($existing) {
    Response::json(['register' => $existing, 'message' => 'Cash register is already open.']);
}

$locationId = (int) ($input['location_id'] ?? 0);
if ($locationId <= 0) {
    $defStmt = $pdo->prepare('SELECT id FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC LIMIT 1');
    $defStmt->execute([':biz' => $businessId]);
    $locationId = (int) ($defStmt->fetchColumn() ?: 0);
}
if ($locationId <= 0) {
    Response::error('Active business location is required.', 422);
}

$locChk = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
$locChk->execute([':id' => $locationId, ':biz' => $businessId]);
if (!$locChk->fetch()) {
    Response::error('Business location not found.', 404);
}
BusinessRules::enforceLocationAccess($authUser, $locationId);

$cashInHand = max(0.0, (float) ($input['cash_in_hand'] ?? 0));

$register = Database::transaction(function (PDO $db) use ($businessId, $locationId, $userId, $cashInHand): array {
    $db->prepare(
        'INSERT INTO cash_registers (business_id, location_id, user_id, status)
         VALUES (:biz, :lid, :uid, "open")'
    )->execute([
        ':biz' => $businessId,
        ':lid' => $locationId,
        ':uid' => $userId,
    ]);
    $regId = (int) $db->lastInsertId();

    $db->prepare(
        'INSERT INTO cash_register_transactions (cash_register_id, amount, pay_method, type, transaction_type)
         VALUES (:rid, :amt, "cash", "credit", "initial")'
    )->execute([
        ':rid' => $regId,
        ':amt' => $cashInHand,
    ]);

    $db->prepare(
        'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
         VALUES (:biz, :uid, :subj, :sid, "register_opened", :desc)'
    )->execute([
        ':biz'  => $businessId,
        ':uid'  => $userId,
        ':subj' => 'App\\CashRegister',
        ':sid'  => $regId,
        ':desc' => "Opened Cash Register #{$regId} with Cash in hand {$cashInHand}",
    ]);

    return SalesService::getOpenRegister($db, $businessId, $userId) ?? [];
});

Response::json(['register' => $register, 'message' => 'Cash register opened successfully.'], 201);

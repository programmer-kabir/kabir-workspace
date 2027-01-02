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

$existingId = !empty($input['id']) ? (int) $input['id'] : null;
if ($existingId !== null) {
    $chkStmt = $pdo->prepare(
        'SELECT id, status, is_suspended FROM transactions WHERE id = :id AND business_id = :biz AND type = "sell" LIMIT 1'
    );
    $chkStmt->execute([':id' => $existingId, ':biz' => $businessId]);
    $chkRow = $chkStmt->fetch(PDO::FETCH_ASSOC);
    if (!$chkRow) {
        Response::error('Suspended transaction not found.', 404);
    }
    $isSuspendedDraft = ($chkRow['status'] ?? '') === 'draft' && (int) ($chkRow['is_suspended'] ?? 0) === 1;
    if (!$isSuspendedDraft) {
        PermissionMiddleware::requirePermission($authUser, 'pos.update');
    }
}

$result = Database::transaction(function (PDO $db) use ($authUser, $input, $existingId): array {
    return SalesService::createOrUpdateSale($db, $authUser, $input, true, $existingId);
});

Response::json($result, 201);

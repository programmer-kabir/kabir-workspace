<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();

$id       = (int) ($input['id'] ?? $_GET['id'] ?? 0);
$isActive = filter_var($input['is_active'] ?? false, FILTER_VALIDATE_BOOLEAN) ? 1 : 0;

if ($id <= 0) {
    Response::error('Valid contact id is required.', 422);
}

$stmt = $pdo->prepare('SELECT id, type, is_default FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$contact = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$contact) {
    Response::error('Contact not found.', 404);
}

PermissionMiddleware::requireAnyPermission(
    $authUser,
    $contact['type'] === 'supplier'
        ? ['supplier.update']
        : ($contact['type'] === 'both' ? ['customer.update', 'supplier.update'] : ['customer.update'])
);

if ((int) $contact['is_default'] === 1 && $isActive === 0) {
    Response::error('Default Walk-In Customer cannot be deactivated.', 422);
}

$pdo->prepare('UPDATE contacts SET is_active = :st WHERE id = :id AND business_id = :biz')
    ->execute([':st' => $isActive, ':id' => $id, ':biz' => $businessId]);

Response::json([
    'id'        => $id,
    'is_active' => $isActive,
    'message'   => $isActive === 1 ? 'Contact activated successfully.' : 'Contact deactivated successfully.',
]);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

$stmt = $pdo->prepare('SELECT id, type, is_default FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$contact = $stmt->fetch();

if (!$contact) {
    Response::error('Contact not found.', 404);
}

PermissionMiddleware::requirePermission($authUser, $contact['type'] === 'supplier' ? 'supplier.delete' : 'customer.delete');

if ((int) $contact['is_default'] === 1) {
    Response::error('Default Walk-In Customer cannot be deleted.', 422);
}

$pdo->prepare('DELETE FROM contacts WHERE id = :id')->execute([':id' => $id]);
Response::json(['message' => 'Contact deleted successfully.']);

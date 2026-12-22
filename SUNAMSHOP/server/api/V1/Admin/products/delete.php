<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'product.delete');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

$stmt = $pdo->prepare('DELETE FROM products WHERE id = :id AND business_id = :biz');
$stmt->execute([':id' => $id, ':biz' => $businessId]);

if ($stmt->rowCount() === 0) {
    Response::error('Product not found.', 404);
}

ImageService::deleteProductFolder($id);

Response::json(['message' => 'Product deleted successfully.']);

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

$fetchStmt = $pdo->prepare('SELECT brochure_path FROM products WHERE id = :id AND business_id = :biz LIMIT 1');
$fetchStmt->execute([':id' => $id, ':biz' => $businessId]);
$row = $fetchStmt->fetch(PDO::FETCH_ASSOC);
if (!$row) {
    Response::error('Product not found.', 404);
}

$stmt = $pdo->prepare('DELETE FROM products WHERE id = :id AND business_id = :biz');
$stmt->execute([':id' => $id, ':biz' => $businessId]);

$pdo->prepare('DELETE FROM combo_product_items WHERE business_id = :biz AND (product_id = :pid1 OR component_product_id = :pid2)')
    ->execute([':biz' => $businessId, ':pid1' => $id, ':pid2' => $id]);

ImageService::deleteProductFolder($id);
if (!empty($row['brochure_path'])) {
    ImageService::deleteRelativeFile((string) $row['brochure_path']);
}

Response::json(['message' => 'Product deleted successfully.']);

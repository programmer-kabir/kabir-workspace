<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();

$action     = (string) ($input['action'] ?? '');
$productIds = array_values(array_unique(array_filter(array_map('intval', (array) ($input['product_ids'] ?? [])))));
$locationId = (int) ($input['location_id'] ?? 0);

if (empty($productIds)) {
    Response::error('Select at least one product.', 422);
}

$placeholders = implode(',', array_fill(0, count($productIds), '?'));

if ($action === 'delete') {
    PermissionMiddleware::requirePermission($authUser, 'product.delete');
    $bStmt = $pdo->prepare("SELECT id, brochure_path FROM products WHERE business_id = ? AND id IN ({$placeholders})");
    $bStmt->execute(array_merge([$businessId], $productIds));
    $toDelete = $bStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    $stmt = $pdo->prepare("DELETE FROM products WHERE business_id = ? AND id IN ({$placeholders})");
    $stmt->execute(array_merge([$businessId], $productIds));
    $affected = $stmt->rowCount();

    $pdo->prepare("DELETE FROM combo_product_items WHERE business_id = ? AND (product_id IN ({$placeholders}) OR component_product_id IN ({$placeholders}))")
        ->execute(array_merge([$businessId], $productIds, $productIds));

    foreach ($toDelete as $d) {
        ImageService::deleteProductFolder((int) $d['id']);
        if (!empty($d['brochure_path'])) {
            ImageService::deleteRelativeFile((string) $d['brochure_path']);
        }
    }
    Response::json(['affected' => $affected]);
}

if ($action === 'deactivate' || $action === 'activate') {
    PermissionMiddleware::requirePermission($authUser, 'product.update');
    $val  = $action === 'deactivate' ? 1 : 0;
    $stmt = $pdo->prepare("UPDATE products SET is_inactive = ? WHERE business_id = ? AND id IN ({$placeholders})");
    $stmt->execute(array_merge([$val, $businessId], $productIds));
    Response::json(['affected' => $stmt->rowCount()]);
}

if (($action === 'add_to_location' || $action === 'remove_from_location') && $locationId > 0) {
    PermissionMiddleware::requirePermission($authUser, 'product.update');

    $locCheck = $pdo->prepare('SELECT id FROM business_locations WHERE id = :lid AND business_id = :biz LIMIT 1');
    $locCheck->execute([':lid' => $locationId, ':biz' => $businessId]);
    if (!$locCheck->fetch()) {
        Response::error('Location not found.', 404);
    }

    if ($action === 'add_to_location') {
        $vStmt = $pdo->prepare(
            "SELECT v.id, v.product_id
             FROM variations v
             INNER JOIN products p ON p.id = v.product_id
             WHERE p.business_id = ? AND v.product_id IN ({$placeholders})"
        );
        $vStmt->execute(array_merge([$businessId], $productIds));
        $ins = $pdo->prepare(
            'INSERT IGNORE INTO variation_location_details (product_id, variation_id, location_id, qty_available)
             VALUES (:pid, :vid, :lid, 0)'
        );
        foreach ($vStmt->fetchAll() as $v) {
            $ins->execute([':pid' => $v['product_id'], ':vid' => $v['id'], ':lid' => $locationId]);
        }
    } else {
        $chkStock = $pdo->prepare(
            "SELECT COUNT(*)
             FROM variation_location_details vld
             INNER JOIN products p ON p.id = vld.product_id
             WHERE p.business_id = ? AND vld.location_id = ? AND vld.product_id IN ({$placeholders}) AND ABS(vld.qty_available) > 0.0001"
        );
        $chkStock->execute(array_merge([$businessId, $locationId], $productIds));
        if ((int) $chkStock->fetchColumn() > 0) {
            Response::error('Cannot remove product from a location while it has non-zero stock.', 422);
        }

        $stmt = $pdo->prepare(
            "DELETE vld FROM variation_location_details vld
             INNER JOIN products p ON p.id = vld.product_id
             WHERE p.business_id = ? AND vld.location_id = ? AND vld.product_id IN ({$placeholders})"
        );
        $stmt->execute(array_merge([$businessId, $locationId], $productIds));
    }
    Response::json(['message' => 'Locations updated.']);
}

Response::error('Invalid bulk action.', 422);

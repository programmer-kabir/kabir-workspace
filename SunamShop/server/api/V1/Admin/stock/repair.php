<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'settings.manage');

$businessId = (int) $authUser['business_id'];

$summary = Database::transaction(function (PDO $db) use ($businessId, $authUser): array {
    $res = StockService::recalculateStockForBusiness($db, $businessId);
    $db->prepare(
        'INSERT INTO activity_logs (business_id, user_id, subject_type, action, description)
         VALUES (:biz, :uid, :subj, "stock_repair", :desc)'
    )->execute([
        ':biz'  => $businessId,
        ':uid'  => $authUser['id'],
        ':subj' => 'App\\Product',
        ':desc' => "Checked {$res['checked']} SKU-location rows, repaired {$res['repaired']}.",
    ]);
    return $res;
});

Response::json($summary);

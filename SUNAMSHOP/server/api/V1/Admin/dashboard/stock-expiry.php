<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['home.view', 'report.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$locationId = (int) ($_GET['location_id'] ?? 0);

$setStmt = $pdo->prepare('SELECT settings_json FROM business_settings WHERE business_id = :biz AND setting_group = "dashboard" LIMIT 1');
$setStmt->execute([':biz' => $businessId]);
$setJson = $setStmt->fetchColumn();
$days = (int) ((is_string($setJson) ? (json_decode($setJson, true)['stock_expiry_alert_days'] ?? 30) : 30));
$cutoff = (new DateTimeImmutable('now', new DateTimeZone('Asia/Dhaka')))->modify("+{$days} days")->format('Y-m-d');

$sql = 'SELECT pl.id, p.name AS product_name, p.sku, pl.lot_number, pl.exp_date,
               bl.name AS location_name,
               (pl.quantity - pl.quantity_sold - pl.quantity_adjusted - pl.quantity_returned) AS stock_left
        FROM purchase_lines pl
        INNER JOIN transactions t ON t.id = pl.transaction_id
        INNER JOIN products p ON p.id = pl.product_id
        LEFT JOIN business_locations bl ON bl.id = t.location_id
        WHERE t.business_id = :biz AND t.type IN ("purchase", "opening_stock") AND t.status = "received"
          AND pl.exp_date IS NOT NULL AND pl.exp_date <= :cutoff
          AND (pl.quantity - pl.quantity_sold - pl.quantity_adjusted - pl.quantity_returned) > 0';
$params = [':biz' => $businessId, ':cutoff' => $cutoff];
if ($locationId > 0) {
    $sql .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
$sql .= ' ORDER BY pl.exp_date ASC LIMIT 25';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['items' => $stmt->fetchAll()]);

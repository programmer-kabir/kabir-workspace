<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'report.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$supplierId = (int) ($_GET['supplier_id'] ?? 0);
$locationId = (int) ($_GET['location_id'] ?? 0);
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($supplierId > 0) {
    $where .= ' AND tp.contact_id = :sid';
    $params[':sid'] = $supplierId;
}
if ($locationId > 0) {
    $where .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
$where .= ReportService::appendDateFilter('tp.paid_on', $range['start'], $range['end'], $params, 'dt');

$cNameExpr = UserModel::nameExpr('cu');
$sql = "SELECT tp.id, tp.payment_ref_no, tp.paid_on, tp.amount, tp.method, tp.note,
               tp.contact_id AS supplier_id, {$cNameExpr} AS supplier_name, t.ref_no AS purchase_ref_no, t.id AS transaction_id
        FROM transaction_payments tp
        INNER JOIN transactions t ON t.id = tp.transaction_id
        LEFT JOIN contacts c ON c.id = tp.contact_id
        LEFT JOIN users cu ON cu.id = c.user_id
        WHERE tp.business_id = :biz AND t.type IN ('purchase', 'purchase_return') {$where}
        ORDER BY tp.paid_on DESC, tp.id DESC
        LIMIT 300";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['payments' => $stmt->fetchAll()]);

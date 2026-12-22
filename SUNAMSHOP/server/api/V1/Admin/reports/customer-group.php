<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'report.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$groupId    = (int) ($_GET['customer_group_id'] ?? 0);
$locationId = (int) ($_GET['location_id'] ?? 0);
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$txWhere = 't.type = "sell" AND t.status = "final" AND t.business_id = :b2';
$params  = [':biz' => $businessId, ':b2' => $businessId];
if ($locationId > 0) {
    $txWhere .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
$txWhere .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$sql = "SELECT cg.id, cg.name AS group_name,
               COUNT(DISTINCT t.id) AS invoice_count,
               COALESCE(SUM(t.final_total), 0) AS total_sell
        FROM customer_groups cg
        LEFT JOIN contacts c ON c.customer_group_id = cg.id
        LEFT JOIN transactions t ON t.contact_id = c.id AND {$txWhere}
        WHERE cg.business_id = :biz";
if ($groupId > 0) {
    $sql .= ' AND cg.id = :cgid';
    $params[':cgid'] = $groupId;
}
$sql .= ' GROUP BY cg.id, cg.name ORDER BY total_sell DESC';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

Response::json(['groups' => $stmt->fetchAll()]);

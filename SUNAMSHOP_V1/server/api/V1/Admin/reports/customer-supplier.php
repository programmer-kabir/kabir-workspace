<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'report.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$type       = trim((string) ($_GET['type'] ?? ''));
$groupId    = (int) ($_GET['customer_group_id'] ?? 0);
$locationId = (int) ($_GET['location_id'] ?? 0);
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$txWhere = 't.business_id = :b2';
$params  = [':biz' => $businessId, ':b2' => $businessId];
if ($locationId > 0) {
    $txWhere .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
$txWhere .= ReportService::appendDateFilter('t.transaction_date', $range['start'], $range['end'], $params, 'dt');

$cNameExpr = UserModel::nameExpr('cu');
$sql = "SELECT c.id, c.contact_id, {$cNameExpr} AS name, c.supplier_business_name, c.type, cu.phone AS mobile, c.opening_balance,
               COALESCE(SUM(CASE WHEN t.type='purchase' AND t.status='received' THEN t.final_total ELSE 0 END), 0) AS total_purchase,
               COALESCE(SUM(CASE WHEN t.type='purchase_return' THEN t.final_total ELSE 0 END), 0) AS total_purchase_return,
               COALESCE(SUM(CASE WHEN t.type='sell' AND t.status='final' THEN t.final_total ELSE 0 END), 0) AS total_sell,
               COALESCE(SUM(CASE WHEN t.type='sell_return' THEN t.final_total ELSE 0 END), 0) AS total_sell_return,
               COALESCE(SUM(CASE WHEN t.type='sell' AND t.status='final' THEN COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) ELSE 0 END), 0) AS sell_paid,
               COALESCE(SUM(CASE WHEN t.type='purchase' AND t.status='received' THEN COALESCE((SELECT SUM(tp2.amount) FROM transaction_payments tp2 WHERE tp2.transaction_id = t.id), 0) ELSE 0 END), 0) AS purchase_paid
        FROM contacts c
        INNER JOIN users cu ON cu.id = c.user_id
        LEFT JOIN transactions t ON t.contact_id = c.id AND {$txWhere}
        WHERE c.business_id = :biz";

if ($type !== '' && in_array($type, ['customer', 'supplier', 'both'], true)) {
    $sql .= ' AND c.type = :ctype';
    $params[':ctype'] = $type;
}
if ($groupId > 0) {
    $sql .= ' AND c.customer_group_id = :cgid';
    $params[':cgid'] = $groupId;
}
$sql .= " GROUP BY c.id, c.contact_id, {$cNameExpr}, c.supplier_business_name, c.type, cu.phone, c.opening_balance
          ORDER BY c.id ASC LIMIT 300";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();

foreach ($rows as &$r) {
    $sellNet = (float) $r['total_sell'] - (float) $r['total_sell_return'];
    $purNet  = (float) $r['total_purchase'] - (float) $r['total_purchase_return'];
    $sellDue = max(0.0, $sellNet - (float) $r['sell_paid']);
    $purDue  = max(0.0, $purNet - (float) $r['purchase_paid']);
    $r['due'] = $r['type'] === 'supplier' ? $purDue : ($sellDue - $purDue + (float) $r['opening_balance']);
}
unset($r);

Response::json(['contacts' => $rows]);

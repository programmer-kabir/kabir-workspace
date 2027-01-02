<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['home.view', 'purchase.view', 'report.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$locationId = (int) ($_GET['location_id'] ?? 0);

$nameExpr = UserModel::nameExpr('cu');
$sql = "SELECT t.id, t.ref_no, t.transaction_date, t.final_total,
               {$nameExpr} AS supplier_name, c.supplier_business_name,
               bl.name AS location_name,
               COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
        FROM transactions t
        LEFT JOIN contacts c ON c.id = t.contact_id
        LEFT JOIN users cu ON cu.id = c.user_id
        LEFT JOIN business_locations bl ON bl.id = t.location_id
        WHERE t.business_id = :biz AND t.type = \"purchase\" AND t.status = \"received\" AND t.payment_status IN (\"due\", \"partial\")";
$params = [':biz' => $businessId];
if ($locationId > 0) {
    $sql .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
$sql .= ' ORDER BY t.transaction_date DESC LIMIT 25';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll();
foreach ($rows as &$r) {
    $r['due_amount'] = max(0.0, (float) $r['final_total'] - (float) $r['paid_amount']);
}
unset($r);

Response::json(['dues' => $rows]);

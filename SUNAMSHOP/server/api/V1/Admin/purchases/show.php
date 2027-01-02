<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'purchase.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

$cNameExpr = UserModel::nameExpr('cu');
$stmt = $pdo->prepare(
    "SELECT t.*, bl.name AS location_name, {$cNameExpr} AS supplier_name, c.supplier_business_name, cu.phone AS supplier_mobile
     FROM transactions t
     LEFT JOIN business_locations bl ON bl.id = t.location_id
     LEFT JOIN contacts c ON c.id = t.contact_id
     LEFT JOIN users cu ON cu.id = c.user_id
     WHERE t.id = :id AND t.business_id = :biz AND t.type = \"purchase\"
     LIMIT 1"
);
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$purchase = $stmt->fetch();

if (!$purchase) {
    Response::error('Purchase not found.', 404);
}
BusinessRules::enforceLocationAccess($authUser, (int) $purchase['location_id']);

$linesStmt = $pdo->prepare(
    'SELECT pl.*, p.name AS product_name, p.sku, v.sub_sku, v.default_sell_price, v.sell_price_inc_tax, u.short_name AS unit_short_name
     FROM purchase_lines pl
     INNER JOIN products p ON p.id = pl.product_id
     INNER JOIN variations v ON v.id = pl.variation_id
     LEFT JOIN units u ON u.id = p.unit_id
     WHERE pl.transaction_id = :tx
     ORDER BY pl.id ASC'
);
$linesStmt->execute([':tx' => $id]);

$payStmt = $pdo->prepare('SELECT * FROM transaction_payments WHERE transaction_id = :tx ORDER BY id ASC');
$payStmt->execute([':tx' => $id]);
$payments = $payStmt->fetchAll();

$paidAmount = 0.0;
foreach ($payments as $pRow) {
    $paidAmount += (float) ($pRow['amount'] ?? 0);
}
$paidAmount = round($paidAmount, 2);
$finalTotal = round((float) ($purchase['final_total'] ?? 0), 2);
$purchase['paid_amount'] = $paidAmount;
$purchase['due_amount']  = round(max(0.0, $finalTotal - $paidAmount), 2);

Response::json([
    'purchase' => $purchase,
    'lines'    => $linesStmt->fetchAll(),
    'payments' => $payments,
]);

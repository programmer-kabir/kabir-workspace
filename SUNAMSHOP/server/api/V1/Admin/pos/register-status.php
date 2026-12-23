<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['pos.view', 'pos.create', 'cash_register.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$register   = SalesService::getOpenRegister($pdo, $businessId, (int) $authUser['id']);

$nameExpr = UserModel::nameExpr('cu');
$suspStmt = $pdo->prepare(
    "SELECT t.id, t.invoice_no, t.ref_no, t.transaction_date, t.final_total, {$nameExpr} AS customer_name
     FROM transactions t
     LEFT JOIN contacts c ON c.id = t.contact_id
     LEFT JOIN users cu ON cu.id = c.user_id
     WHERE t.business_id = :biz AND t.type = \"sell\" AND t.is_suspended = 1
     ORDER BY t.id DESC
     LIMIT 30"
);
$suspStmt->execute([':biz' => $businessId]);

$discStmt = $pdo->prepare(
    'SELECT * FROM discounts
     WHERE business_id = :biz AND is_active = 1
       AND (starts_at IS NULL OR starts_at <= NOW())
       AND (ends_at IS NULL OR ends_at >= NOW())
     ORDER BY priority DESC, id ASC'
);
$discStmt->execute([':biz' => $businessId]);
$discounts = array_map(function (array $d): array {
    $d['product_ids'] = is_string($d['product_ids_json'] ?? null)
        ? array_map('intval', json_decode($d['product_ids_json'], true) ?? [])
        : [];
    return $d;
}, $discStmt->fetchAll());

Response::json([
    'has_open_register' => $register !== null,
    'register'          => $register,
    'suspended_sales'   => $suspStmt->fetchAll(),
    'active_discounts'  => $discounts,
]);

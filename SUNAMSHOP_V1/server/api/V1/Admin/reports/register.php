<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['report.view', 'cash_register.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$detailId   = (int) ($_GET['id'] ?? 0);

// Register Details Modal payload
if ($detailId > 0) {
    $stmt = $pdo->prepare(
        'SELECT cr.*, bl.name AS location_name, u.first_name AS user_name
         FROM cash_registers cr
         LEFT JOIN business_locations bl ON bl.id = cr.location_id
         LEFT JOIN users u ON u.id = cr.user_id
         WHERE cr.id = :id AND cr.business_id = :biz
         LIMIT 1'
    );
    $stmt->execute([':id' => $detailId, ':biz' => $businessId]);
    $reg = $stmt->fetch();
    if (!$reg) {
        Response::error('Register record not found.', 404);
    }

    $hydrated = SalesService::hydrateRegisterSummary($pdo, $reg);

    $soldStmt = $pdo->prepare(
        'SELECT p.sku, p.name AS product_name,
                COALESCE(SUM(tsl.quantity), 0) AS quantity,
                COALESCE(SUM(tsl.quantity * tsl.unit_price_inc_tax), 0) AS total_amount
         FROM cash_register_transactions crt
         INNER JOIN transactions t ON t.id = crt.transaction_id AND crt.transaction_type = "sell"
         INNER JOIN transaction_sell_lines tsl ON tsl.transaction_id = t.id
         INNER JOIN products p ON p.id = tsl.product_id
         WHERE crt.cash_register_id = :rid
         GROUP BY p.id, p.sku, p.name
         ORDER BY total_amount DESC'
    );
    $soldStmt->execute([':rid' => $detailId]);

    Response::json([
        'register'   => $hydrated,
        'sold_items' => $soldStmt->fetchAll(),
    ]);
}

$userId = (int) ($_GET['user_id'] ?? 0);
$status = trim((string) ($_GET['status'] ?? ''));
$range  = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($userId > 0) {
    $where .= ' AND cr.user_id = :uid';
    $params[':uid'] = $userId;
}
if ($status !== '' && in_array($status, ['open', 'close'], true)) {
    $where .= ' AND cr.status = :st';
    $params[':st'] = $status;
}
$where .= ReportService::appendDateFilter('cr.created_at', $range['start'], $range['end'], $params, 'dt');

$stmt = $pdo->prepare(
    "SELECT cr.*, bl.name AS location_name, u.first_name AS user_name
     FROM cash_registers cr
     LEFT JOIN business_locations bl ON bl.id = cr.location_id
     LEFT JOIN users u ON u.id = cr.user_id
     WHERE cr.business_id = :biz {$where}
     ORDER BY cr.id DESC
     LIMIT 200"
);
$stmt->execute($params);
$registers = [];
foreach ($stmt->fetchAll() as $reg) {
    $registers[] = SalesService::hydrateRegisterSummary($pdo, $reg);
}

Response::json(['registers' => $registers]);

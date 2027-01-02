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

$tz    = new DateTimeZone('Asia/Dhaka');
$today = new DateTimeImmutable('now', $tz);
$start = $today->modify('-29 days')->format('Y-m-d');
$end   = $today->format('Y-m-d');

$sql = 'SELECT DATE(transaction_date) AS dt,
               COALESCE(SUM(CASE WHEN type = "sell" AND status = "final" THEN final_total ELSE 0 END), 0) AS total_sell,
               COALESCE(SUM(CASE WHEN type = "purchase" AND status = "received" THEN final_total ELSE 0 END), 0) AS total_purchase,
               COALESCE(SUM(CASE WHEN type = "expense" THEN final_total ELSE 0 END), 0) AS total_expense
        FROM transactions
        WHERE business_id = :biz AND DATE(transaction_date) BETWEEN :sd AND :ed';
$params = [':biz' => $businessId, ':sd' => $start, ':ed' => $end];
if ($locationId > 0) {
    $sql .= ' AND location_id = :lid';
    $params[':lid'] = $locationId;
}
$sql .= ' GROUP BY DATE(transaction_date)';

$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$byDate = [];
foreach ($stmt->fetchAll() as $row) {
    $byDate[$row['dt']] = $row;
}

$points = [];
for ($i = 29; $i >= 0; $i--) {
    $d = $today->modify("-{$i} days");
    $k = $d->format('Y-m-d');
    $r = $byDate[$k] ?? null;
    $points[] = [
        'date'           => $k,
        'label'          => $d->format('d M'),
        'total_sell'     => $r ? (float) $r['total_sell'] : 0.0,
        'total_purchase' => $r ? (float) $r['total_purchase'] : 0.0,
        'total_expense'  => $r ? (float) $r['total_expense'] : 0.0,
    ];
}

Response::json(['start_date' => $start, 'end_date' => $end, 'points' => $points]);

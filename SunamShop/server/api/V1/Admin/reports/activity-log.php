<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['report.view', 'settings.manage']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$userId     = (int) ($_GET['user_id'] ?? 0);
$subjType   = trim((string) ($_GET['subject_type'] ?? ''));
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);

$params = [':biz' => $businessId];
$where  = '';
if ($userId > 0) {
    $where .= ' AND al.user_id = :uid';
    $params[':uid'] = $userId;
}
if ($subjType !== '') {
    $where .= ' AND al.subject_type = :stype';
    $params[':stype'] = $subjType;
}
$where .= ReportService::appendDateFilter('al.created_at', $range['start'], $range['end'], $params, 'dt');

$stmt = $pdo->prepare(
    "SELECT al.*, u.first_name AS user_name
     FROM activity_logs al
     LEFT JOIN users u ON u.id = al.user_id
     WHERE al.business_id = :biz {$where}
     ORDER BY al.created_at DESC, al.id DESC
     LIMIT 300"
);
$stmt->execute($params);

Response::json(['logs' => $stmt->fetchAll()]);

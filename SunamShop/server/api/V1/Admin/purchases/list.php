<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'purchase.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

$search        = trim((string) ($_GET['search'] ?? ''));
$locationId    = isset($_GET['location_id']) && $_GET['location_id'] !== '' ? (int) $_GET['location_id'] : 0;
$supplierId    = isset($_GET['supplier_id']) && $_GET['supplier_id'] !== '' ? (int) $_GET['supplier_id'] : 0;
$status        = trim((string) ($_GET['status'] ?? ''));
$paymentStatus = trim((string) ($_GET['payment_status'] ?? ''));
$startDate     = trim((string) ($_GET['start_date'] ?? ''));
$endDate       = trim((string) ($_GET['end_date'] ?? ''));

$sql = 'SELECT t.*,
               bl.name AS location_name,
               c.name AS supplier_name,
               c.supplier_business_name,
               u.first_name AS added_by_name,
               COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
        FROM transactions t
        LEFT JOIN business_locations bl ON bl.id = t.location_id
        LEFT JOIN contacts c ON c.id = t.contact_id
        LEFT JOIN users u ON u.id = t.created_by
        WHERE t.business_id = :biz AND t.type = "purchase"';

$params = [':biz' => $businessId];
if ($locationId > 0) {
    $sql .= ' AND t.location_id = :lid';
    $params[':lid'] = $locationId;
}
if ($supplierId > 0) {
    $sql .= ' AND t.contact_id = :sid';
    $params[':sid'] = $supplierId;
}
if ($status !== '') {
    $sql .= ' AND t.status = :status';
    $params[':status'] = $status;
}
if ($paymentStatus !== '') {
    $sql .= ' AND t.payment_status = :pstatus';
    $params[':pstatus'] = $paymentStatus;
}
if ($startDate !== '') {
    $sql .= ' AND DATE(t.transaction_date) >= :sd';
    $params[':sd'] = $startDate;
}
if ($endDate !== '') {
    $sql .= ' AND DATE(t.transaction_date) <= :ed';
    $params[':ed'] = $endDate;
}
if ($search !== '') {
    $sql .= ' AND (t.ref_no LIKE :q1 OR c.name LIKE :q2 OR c.supplier_business_name LIKE :q3)';
    $like = '%' . $search . '%';
    $params[':q1'] = $like;
    $params[':q2'] = $like;
    $params[':q3'] = $like;
}

$sql .= ' ORDER BY t.transaction_date DESC, t.id DESC';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);

$purchases = array_map(function (array $row): array {
    $total = (float) $row['final_total'];
    $paid  = (float) $row['paid_amount'];
    $row['due_amount'] = max(0, $total - $paid);
    return $row;
}, $stmt->fetchAll());

$locStmt = $pdo->prepare('SELECT id, location_id, name FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC');
$locStmt->execute([':biz' => $businessId]);

$supStmt = $pdo->prepare('SELECT id, contact_id, name, supplier_business_name, mobile, advance_balance FROM contacts WHERE business_id = :biz AND (type = "supplier" OR type = "both") AND is_active = 1 ORDER BY name ASC');
$supStmt->execute([':biz' => $businessId]);

$retStmt = $pdo->prepare('SELECT COALESCE(SUM(final_total), 0) FROM transactions WHERE business_id = :biz AND type = "purchase_return"');
$retStmt->execute([':biz' => $businessId]);

Response::json([
    'purchases'            => $purchases,
    'total_purchase_return'=> (float) $retStmt->fetchColumn(),
    'meta'                 => [
        'locations' => $locStmt->fetchAll(),
        'suppliers' => $supStmt->fetchAll(),
    ],
]);

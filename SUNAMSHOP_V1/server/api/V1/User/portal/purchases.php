<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('user');
$userId     = (int) $authUser['id'];
$businessId = (int) ($authUser['business_id'] ?? 1);
$pdo        = Database::connection();

$cStmt = $pdo->prepare('SELECT id FROM contacts WHERE user_id = :uid AND business_id = :biz');
$cStmt->execute([':uid' => $userId, ':biz' => $businessId]);
$contactIds = array_map('intval', $cStmt->fetchAll(PDO::FETCH_COLUMN));

if (empty($contactIds)) {
    Response::json(['invoices' => [], 'total' => 0, 'page' => 1, 'per_page' => 20]);
}

$page          = max(1, (int) ($_GET['page'] ?? 1));
$perPage       = min(50, max(5, (int) ($_GET['per_page'] ?? 20)));
$offset        = ($page - 1) * $perPage;
$search        = trim((string) ($_GET['search'] ?? ''));
$paymentStatus = trim((string) ($_GET['payment_status'] ?? ''));

$inPlaceholders = implode(',', array_fill(0, count($contactIds), '?'));
$where  = [
    "t.business_id = ?",
    "t.contact_id IN ({$inPlaceholders})",
    "t.type = 'sell'",
    "(t.status = 'final' OR (t.sub_type = 'online_order' AND t.status IN ('draft', 'cancelled')))",
];
$params = array_merge([$businessId], $contactIds);

if ($search !== '') {
    $where[]  = 't.invoice_no LIKE ?';
    $params[] = '%' . $search . '%';
}

if (in_array($paymentStatus, ['paid', 'partial', 'due'], true)) {
    $where[]  = 't.payment_status = ?';
    $params[] = $paymentStatus;
}

$whereSql = implode(' AND ', $where);

$countStmt = $pdo->prepare("SELECT COUNT(*) FROM transactions t WHERE {$whereSql}");
$countStmt->execute($params);
$total = (int) $countStmt->fetchColumn();

$sql = "
    SELECT t.id, t.invoice_no, t.transaction_date, t.status AS order_status, t.sub_type,
           t.shipping_status, t.total_before_tax, t.discount_type, t.discount_amount,
           t.tax_amount, t.shipping_charges,
           t.investor_discount_percent, t.investor_discount_amount,
           t.final_total, t.payment_status, t.additional_notes,
           (SELECT COUNT(*) FROM transaction_sell_lines tsl WHERE tsl.transaction_id = t.id) AS item_count,
           COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount,
           (SELECT GROUP_CONCAT(DISTINCT tp2.method SEPARATOR ',') FROM transaction_payments tp2 WHERE tp2.transaction_id = t.id) AS payment_methods
    FROM transactions t
    WHERE {$whereSql}
    ORDER BY t.transaction_date DESC, t.id DESC
    LIMIT {$perPage} OFFSET {$offset}
";
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

foreach ($rows as &$r) {
    $r['total_before_tax']          = round((float) $r['total_before_tax'], 2);
    $r['discount_amount']           = round((float) $r['discount_amount'], 2);
    $r['tax_amount']                = round((float) $r['tax_amount'], 2);
    $r['shipping_charges']          = round((float) $r['shipping_charges'], 2);
    $r['investor_discount_percent'] = round((float) ($r['investor_discount_percent'] ?? 0), 2);
    $r['investor_discount_amount']  = round((float) ($r['investor_discount_amount'] ?? 0), 2);
    $r['final_total']               = round((float) $r['final_total'], 2);
    $r['paid_amount']               = round((float) $r['paid_amount'], 2);
    $r['due_amount']                = $r['order_status'] === 'cancelled'
        ? 0.0
        : max(0.0, round($r['final_total'] - $r['paid_amount'], 2));
    $r['item_count']                = (int) $r['item_count'];
}
unset($r);

Response::json([
    'invoices' => $rows,
    'total'    => $total,
    'page'     => $page,
    'per_page' => $perPage,
]);

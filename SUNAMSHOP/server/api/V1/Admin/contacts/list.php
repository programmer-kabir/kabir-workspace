<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

$type   = ($_GET['type'] ?? 'customer') === 'supplier' ? 'supplier' : 'customer';
$search = trim((string) ($_GET['search'] ?? ''));
$groupId = isset($_GET['group_id']) && $_GET['group_id'] !== '' ? (int) $_GET['group_id'] : 0;

PermissionMiddleware::requireAnyPermission(
    $authUser,
    $type === 'supplier'
        ? ['supplier.view', 'purchase.create', 'purchase.view', 'expense.manage', 'report.view']
        : ['customer.view', 'pos.create', 'pos.view', 'sell.create', 'sell.view', 'expense.manage', 'report.view']
);

if ($type === 'customer') {
    $missingInv = $pdo->prepare(
        'SELECT i.user_id, u.first_name, u.last_name, u.phone, u.email
         FROM investors i
         INNER JOIN users u ON u.id = i.user_id
         WHERE i.status = "approved"
           AND i.user_id IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM contacts c WHERE c.user_id = i.user_id AND c.business_id = :biz)'
    );
    $missingInv->execute([':biz' => $businessId]);
    foreach ($missingInv->fetchAll(PDO::FETCH_ASSOC) as $invUser) {
        UserModel::ensureCustomerAccess($pdo, (int) $invUser['user_id'], [
            'business_id' => $businessId,
            'first_name'  => $invUser['first_name'] ?? 'Investor',
            'last_name'   => $invUser['last_name'] ?? '',
            'phone'       => $invUser['phone'] ?? '',
            'email'       => $invUser['email'] ?? '',
        ]);
    }
}

$nameExpr  = UserModel::nameExpr('u');
$photoExpr = UserModel::publicPhotoExpr('u');

$sql = "SELECT c.*, u.prefix, u.first_name, u.middle_name, u.last_name,
        {$nameExpr} AS name, u.email, u.phone AS mobile, {$photoExpr} AS image, u.is_active,
        cg.name AS customer_group_name,
        COALESCE((SELECT SUM(t.final_total) FROM transactions t WHERE t.contact_id = c.id AND t.type = \"purchase\" AND t.status = \"received\"), 0) AS total_purchase,
        COALESCE((SELECT SUM(t.final_total) FROM transactions t WHERE t.contact_id = c.id AND t.type = \"sell\" AND t.status = \"final\"), 0) AS total_sell,
        COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp INNER JOIN transactions t ON t.id = tp.transaction_id WHERE t.contact_id = c.id AND t.type = \"purchase\"), 0) AS total_purchase_paid,
        COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp INNER JOIN transactions t ON t.id = tp.transaction_id WHERE t.contact_id = c.id AND t.type = \"sell\"), 0) AS total_sell_paid,
        COALESCE((SELECT SUM(t.final_total) FROM transactions t WHERE t.contact_id = c.id AND t.type = \"purchase_return\"), 0) AS total_purchase_return,
        COALESCE((SELECT SUM(t.final_total) FROM transactions t WHERE t.contact_id = c.id AND t.type = \"sell_return\"), 0) AS total_sell_return,
        EXISTS(
            SELECT 1 FROM investors inv
            INNER JOIN user_roles ur ON ur.user_id = inv.user_id
            INNER JOIN roles r ON r.id = ur.role_id AND r.name = \"investor\"
            WHERE inv.user_id = c.user_id AND inv.status = \"approved\"
        ) AS is_approved_investor
        FROM contacts c
        INNER JOIN users u ON u.id = c.user_id
        LEFT JOIN customer_groups cg ON cg.id = c.customer_group_id
        WHERE c.business_id = :biz AND (c.type = :type OR c.type = \"both\")";

$params = [':biz' => $businessId, ':type' => $type];

if ($groupId > 0) {
    $sql .= ' AND c.customer_group_id = :gid';
    $params[':gid'] = $groupId;
}

if ($search !== '') {
    $sql .= " AND ({$nameExpr} LIKE :s1 OR c.contact_id LIKE :s2 OR u.phone LIKE :s3 OR c.supplier_business_name LIKE :s4 OR u.email LIKE :s5)";
    $like = '%' . $search . '%';
    $params[':s1'] = $like;
    $params[':s2'] = $like;
    $params[':s3'] = $like;
    $params[':s4'] = $like;
    $params[':s5'] = $like;
}

$sql .= ' ORDER BY c.id ASC';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);

$contacts = array_map(function (array $row): array {
    $row['custom_fields_json'] = is_string($row['custom_fields_json'])
        ? (json_decode($row['custom_fields_json'], true) ?? [])
        : [];
    $row['purchase_due'] = max(0, (float) $row['total_purchase'] - (float) $row['total_purchase_paid']);
    $row['sell_due']     = max(0, (float) $row['total_sell'] - (float) $row['total_sell_paid']);
    $row['is_approved_investor'] = (bool) ($row['is_approved_investor'] ?? false);
    return $row;
}, $stmt->fetchAll());

$groupsStmt = $pdo->prepare('SELECT id, name FROM customer_groups WHERE business_id = :biz ORDER BY id ASC');
$groupsStmt->execute([':biz' => $businessId]);

Response::json([
    'contacts'        => $contacts,
    'customer_groups' => $groupsStmt->fetchAll(),
]);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['expense.manage', 'report.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

$cNameExpr = UserModel::nameExpr('cu');
$sql = "SELECT t.*,
               bl.name AS location_name,
               ec.name AS category_name,
               esc.name AS sub_category_name,
               {$cNameExpr} AS contact_name,
               tr.name AS tax_name,
               u.first_name AS added_by_name,
               eu.first_name AS expense_for_name,
               COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
        FROM transactions t
        LEFT JOIN business_locations bl ON bl.id = t.location_id
        LEFT JOIN expense_categories ec ON ec.id = t.expense_category_id
        LEFT JOIN expense_categories esc ON esc.id = t.expense_sub_category_id
        LEFT JOIN contacts c ON c.id = t.contact_id
        LEFT JOIN users cu ON cu.id = c.user_id
        LEFT JOIN tax_rates tr ON tr.id = t.tax_id
        LEFT JOIN users u ON u.id = t.created_by
        LEFT JOIN users eu ON eu.id = t.commission_agent
        WHERE t.business_id = :biz AND t.type = \"expense\"";

$params = [':biz' => $businessId];

if (!empty($_GET['location_id'])) {
    $sql .= ' AND t.location_id = :lid';
    $params[':lid'] = (int) $_GET['location_id'];
}
if (!empty($_GET['category_id'])) {
    $sql .= ' AND t.expense_category_id = :ecid';
    $params[':ecid'] = (int) $_GET['category_id'];
}
if (!empty($_GET['sub_category_id'])) {
    $sql .= ' AND t.expense_sub_category_id = :scid';
    $params[':scid'] = (int) $_GET['sub_category_id'];
}
if (!empty($_GET['contact_id'])) {
    $sql .= ' AND t.contact_id = :cid';
    $params[':cid'] = (int) $_GET['contact_id'];
}
if (!empty($_GET['expense_for'])) {
    $sql .= ' AND t.commission_agent = :efor';
    $params[':efor'] = (int) $_GET['expense_for'];
}
if (!empty($_GET['payment_status'])) {
    $sql .= ' AND t.payment_status = :ps';
    $params[':ps'] = trim((string) $_GET['payment_status']);
}
if (!empty($_GET['start_date'])) {
    $sql .= ' AND DATE(t.transaction_date) >= :sd';
    $params[':sd'] = trim((string) $_GET['start_date']);
}
if (!empty($_GET['end_date'])) {
    $sql .= ' AND DATE(t.transaction_date) <= :ed';
    $params[':ed'] = trim((string) $_GET['end_date']);
}
if (!empty($_GET['search'])) {
    $sql .= " AND (t.ref_no LIKE :q1 OR t.additional_notes LIKE :q2 OR ec.name LIKE :q3 OR {$cNameExpr} LIKE :q4)";
    $like = '%' . trim((string) $_GET['search']) . '%';
    $params[':q1'] = $like;
    $params[':q2'] = $like;
    $params[':q3'] = $like;
    $params[':q4'] = $like;
}

$sql .= ' ORDER BY t.transaction_date DESC, t.id DESC LIMIT 250';
$stmt = $pdo->prepare($sql);
$stmt->execute($params);
$expenses = $stmt->fetchAll();

if (!empty($expenses)) {
    $ids = array_map(fn (array $e) => (int) $e['id'], $expenses);
    $ph  = implode(',', array_fill(0, count($ids), '?'));
    $lStmt = $pdo->prepare(
        "SELECT el.*, ec.name AS category_name, esc.name AS sub_category_name
         FROM expense_lines el
         LEFT JOIN expense_categories ec ON ec.id = el.expense_category_id
         LEFT JOIN expense_categories esc ON esc.id = el.sub_category_id
         WHERE el.transaction_id IN ({$ph})
         ORDER BY el.id ASC"
    );
    $lStmt->execute($ids);
    $linesByTx = [];
    foreach ($lStmt->fetchAll() as $line) {
        $linesByTx[(int) $line['transaction_id']][] = $line;
    }

    $approvalByTx = [];
    if (class_exists('CashLedgerService') && CashLedgerService::tablesReady($pdo)) {
        $clStmt = $pdo->prepare(
            "SELECT transaction_id, approval_status
             FROM cash_ledger
             WHERE business_id = ? AND transaction_id IN ({$ph})
             ORDER BY id DESC"
        );
        $clStmt->execute(array_merge([$businessId], $ids));
        foreach ($clStmt->fetchAll(PDO::FETCH_ASSOC) as $cr) {
            $tid = (int) $cr['transaction_id'];
            if (!isset($approvalByTx[$tid])) {
                $approvalByTx[$tid] = (string) $cr['approval_status'];
            }
        }
    }

    foreach ($expenses as &$e) {
        $e['lines']                = $linesByTx[(int) $e['id']] ?? [];
        $e['payment_due']          = max(0.0, (float) $e['final_total'] - (float) $e['paid_amount']);
        $e['cash_approval_status'] = $approvalByTx[(int) $e['id']] ?? null;
    }
    unset($e);
}

Response::json(['expenses' => $expenses]);

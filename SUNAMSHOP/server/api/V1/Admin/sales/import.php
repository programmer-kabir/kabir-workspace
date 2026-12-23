<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && isset($_GET['template'])) {
    CsvHelper::sendCsvDownload('import_sales_template.csv', [
        'invoice_no', 'customer_name', 'customer_phone', 'customer_email',
        'sale_date', 'product_name', 'sku', 'quantity', 'unit_price',
        'item_tax', 'item_discount', 'item_description', 'order_total',
    ]);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['sell.create', 'sell.view']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT t.import_batch,
                MIN(t.created_at) AS import_time,
                u.first_name AS created_by_name,
                COUNT(t.id) AS invoice_count,
                GROUP_CONCAT(t.invoice_no ORDER BY t.id ASC SEPARATOR ", ") AS invoices
         FROM transactions t
         LEFT JOIN users u ON u.id = t.created_by
         WHERE t.business_id = :biz AND t.type = "sell" AND t.import_batch IS NOT NULL AND t.import_batch <> ""
         GROUP BY t.import_batch, u.first_name
         ORDER BY import_time DESC
         LIMIT 50'
    );
    $stmt->execute([':biz' => $businessId]);
    Response::json(['imports' => $stmt->fetchAll()]);
}

if ($method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

PermissionMiddleware::requirePermission($authUser, 'sell.create');
$rows = CsvHelper::parseUploadedRows();

$defLoc = (int) ($pdo->query("SELECT id FROM business_locations WHERE business_id = {$businessId} ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 1);
$defCust = (int) ($pdo->query("SELECT id FROM contacts WHERE business_id = {$businessId} AND type IN ('customer','both') ORDER BY is_default DESC, id ASC LIMIT 1")->fetchColumn() ?: 1);

$batchId  = 'IMP-' . date('YmdHis');
$imported = 0;
$skipped  = 0;

Database::transaction(function (PDO $db) use ($rows, $businessId, $authUser, $defLoc, $defCust, $batchId, &$imported, &$skipped): void {
    // Group rows by invoice_no (or auto-assign per row when invoice_no blank)
    $grouped = [];
    foreach ($rows as $idx => $r) {
        $sku  = trim((string) ($r['sku'] ?? ''));
        $qty  = (float) ($r['quantity'] ?? 0);
        if ($sku === '' || $qty <= 0) {
            $skipped++;
            continue;
        }
        $invKey = trim((string) ($r['invoice_no'] ?? '')) ?: ('ROW-' . ($idx + 1));
        $grouped[$invKey][] = $r;
    }

    $prodLookup = $db->prepare(
        'SELECT p.id AS product_id, v.id AS variation_id, v.default_sell_price
         FROM variations v
         INNER JOIN products p ON p.id = v.product_id
         WHERE p.business_id = :biz AND (v.sub_sku = :s1 OR p.sku = :s2)
         LIMIT 1'
    );
    $nameExpr = UserModel::nameExpr('u');
    $custLookup = $db->prepare(
        "SELECT c.id FROM contacts c
         INNER JOIN users u ON u.id = c.user_id
         WHERE c.business_id = :biz AND (u.phone = :m OR {$nameExpr} = :n) LIMIT 1"
    );

    foreach ($grouped as $invKey => $groupRows) {
        $first = $groupRows[0];
        $contactId = $defCust;
        $cName  = trim((string) ($first['customer_name'] ?? ''));
        $cPhone = trim((string) ($first['customer_phone'] ?? ''));
        if ($cName !== '' || $cPhone !== '') {
            $custLookup->execute([':biz' => $businessId, ':m' => $cPhone, ':n' => $cName]);
            $foundCid = (int) ($custLookup->fetchColumn() ?: 0);
            if ($foundCid > 0) {
                $contactId = $foundCid;
            }
        }

        $items = [];
        foreach ($groupRows as $gr) {
            $sku = trim((string) ($gr['sku'] ?? ''));
            $prodLookup->execute([':biz' => $businessId, ':s1' => $sku, ':s2' => $sku]);
            $p = $prodLookup->fetch();
            if (!$p) {
                continue;
            }
            $up = isset($gr['unit_price']) && $gr['unit_price'] !== ''
                ? (float) $gr['unit_price']
                : (float) $p['default_sell_price'];
            $items[] = [
                'product_id'                 => (int) $p['product_id'],
                'variation_id'               => (int) $p['variation_id'],
                'quantity'                   => (float) ($gr['quantity'] ?? 1),
                'unit_price_before_discount' => $up,
                'line_discount_type'         => 'fixed',
                'line_discount_amount'       => (float) ($gr['item_discount'] ?? 0),
                'sell_line_note'             => trim((string) ($gr['item_description'] ?? '')),
            ];
        }

        if (empty($items)) {
            $skipped += count($groupRows);
            continue;
        }

        $invNo = str_starts_with($invKey, 'ROW-') ? '' : $invKey;
        $saleDate = trim((string) ($first['sale_date'] ?? date('Y-m-d')));
        SalesService::createOrUpdateSale($db, $authUser, [
            'location_id'      => !empty($first['location_id']) ? (int) $first['location_id'] : $defLoc,
            'contact_id'       => $contactId,
            'status'           => 'final',
            'invoice_no'       => $invNo,
            'transaction_date' => $saleDate,
            'import_batch'     => $batchId,
            'items'            => $items,
            'save_mode'        => 'due',
        ], false, null);
        $imported++;
    }
});

Response::json([
    'batch_id' => $batchId,
    'imported' => $imported,
    'skipped'  => $skipped,
]);

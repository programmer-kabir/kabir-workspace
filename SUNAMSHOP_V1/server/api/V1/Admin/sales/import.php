<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && isset($_GET['template'])) {
    CsvHelper::sendCsvDownload('import_sales_template.csv', [
        'invoice_no', 'customer_name', 'customer_phone', 'customer_email', 'customer_address',
        'sale_date', 'product_name', 'product_unit', 'sku', 'quantity', 'unit_price',
        'item_tax', 'item_discount', 'item_description', 'order_total',
    ]);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.create', 'sell.view']);
    $impParams = [':biz' => $businessId];
    $impLocSql = BusinessRules::locationFilterSql($authUser, 't.location_id', $impParams, 'imloc');
    $stmt = $pdo->prepare(
        "SELECT t.import_batch,
                MIN(t.created_at) AS import_time,
                u.first_name AS created_by_name,
                COUNT(t.id) AS invoice_count,
                GROUP_CONCAT(t.invoice_no ORDER BY t.id ASC SEPARATOR \", \") AS invoices
         FROM transactions t
         LEFT JOIN users u ON u.id = t.created_by
         WHERE t.business_id = :biz AND t.type = \"sell\" AND t.import_batch IS NOT NULL AND t.import_batch <> \"\"{$impLocSql}
         GROUP BY t.import_batch, u.first_name
         ORDER BY import_time DESC
         LIMIT 50"
    );
    $stmt->execute($impParams);
    Response::json(['imports' => $stmt->fetchAll()]);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.delete', 'pos.delete']);
    $batch = trim((string) ($_GET['batch'] ?? ''));
    if ($batch === '') {
        Response::error('Import batch ID is required.', 422);
    }

    $deletedCount = Database::transaction(function (PDO $db) use ($businessId, $batch, $authUser): int {
        $stmt = $db->prepare(
            'SELECT * FROM transactions
             WHERE business_id = :biz AND type = "sell" AND import_batch = :batch
             FOR UPDATE'
        );
        $stmt->execute([':biz' => $businessId, ':batch' => $batch]);
        $sales = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        if (empty($sales)) {
            Response::error('Import batch not found.', 404);
        }

        $retChk = $db->prepare('SELECT COUNT(*) FROM transactions WHERE return_parent_id = :id AND type = "sell_return"');
        $linesStmt = $db->prepare(
            'SELECT tsl.product_id, tsl.variation_id, (tsl.quantity - tsl.quantity_returned) AS net_qty, p.enable_stock
             FROM transaction_sell_lines tsl
             INNER JOIN products p ON p.id = tsl.product_id
             WHERE tsl.transaction_id = :tx'
        );

        foreach ($sales as $sale) {
            BusinessRules::enforceLocationAccess($authUser, (int) $sale['location_id']);
            BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $sale['transaction_date']);

            $retChk->execute([':id' => (int) $sale['id']]);
            if ((int) $retChk->fetchColumn() > 0) {
                throw new RuntimeException('Cannot rollback batch: invoice ' . ($sale['invoice_no'] ?? $sale['id']) . ' already has sell returns.');
            }
        }

        foreach ($sales as $sale) {
            $sid = (int) $sale['id'];
            if ($sale['status'] === 'final') {
                $linesStmt->execute([':tx' => $sid]);
                foreach ($linesStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $l) {
                    if ((int) $l['enable_stock'] === 1 && (float) $l['net_qty'] > 0) {
                        SalesService::restoreLineStock(
                            $db,
                            $businessId,
                            (int) $sale['location_id'],
                            (int) $l['product_id'],
                            (int) $l['variation_id'],
                            (float) $l['net_qty']
                        );
                    }
                }
            }

            AccountService::deleteEntriesForTransaction($db, $businessId, $sid);
            $db->prepare('DELETE FROM cash_register_transactions WHERE transaction_id = :tx AND transaction_type = "sell"')
               ->execute([':tx' => $sid]);
            $db->prepare('DELETE FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz')
               ->execute([':tx' => $sid, ':biz' => $businessId]);
            $db->prepare('DELETE FROM transactions WHERE id = :id AND business_id = :biz')
               ->execute([':id' => $sid, ':biz' => $businessId]);
        }

        $db->prepare(
            'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
             VALUES (:biz, :uid, :subj, 0, "sales_import_rollback", :desc)'
        )->execute([
            ':biz'  => $businessId,
            ':uid'  => $authUser['id'],
            ':subj' => 'App\\Transaction',
            ':desc' => 'Rolled back import batch ' . $batch . ' (' . count($sales) . ' invoices)',
        ]);

        return count($sales);
    });

    Response::json(['message' => "Rolled back {$deletedCount} invoice(s) from batch {$batch}.", 'deleted' => $deletedCount]);
}

if ($method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

PermissionMiddleware::requirePermission($authUser, 'sell.create');
$rows = CsvHelper::parseUploadedRows();

$defLoc = (int) ($pdo->query("SELECT id FROM business_locations WHERE business_id = {$businessId} ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 1);
$defCust = (int) ($pdo->query("SELECT id FROM contacts WHERE business_id = {$businessId} AND type IN ('customer','both') ORDER BY is_default DESC, id ASC LIMIT 1")->fetchColumn() ?: 1);

$batchId  = 'IMP-' . date('YmdHis') . '-' . strtoupper(bin2hex(random_bytes(2)));
$imported = 0;
$skipped  = 0;
$warnings = [];

Database::transaction(function (PDO $db) use ($rows, $businessId, $authUser, $defLoc, $defCust, $batchId, &$imported, &$skipped, &$warnings): void {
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
         WHERE c.business_id = :biz AND (
            (:m <> '' AND u.phone = :m2)
            OR (:e <> '' AND u.email = :e2)
            OR (:n <> '' AND {$nameExpr} = :n2)
         ) LIMIT 1"
    );

    $taxByName = [];
    $taxStmt = $db->prepare('SELECT id, name FROM tax_rates WHERE business_id = :biz');
    $taxStmt->execute([':biz' => $businessId]);
    foreach ($taxStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $tr) {
        $tKey = strtolower(trim((string) ($tr['name'] ?? '')));
        if ($tKey !== '') {
            $taxByName[$tKey] = (int) $tr['id'];
        }
    }

    foreach ($grouped as $invKey => $groupRows) {
        $first = $groupRows[0];
        $rawSaleDate = trim((string) ($first['sale_date'] ?? ''));
        $saleDate = BusinessRules::tryNormalizeDateTime($rawSaleDate);
        if ($saleDate === null) {
            $skipped += count($groupRows);
            $warnings[] = "Invalid sale_date skipped ({$invKey}): {$rawSaleDate}";
            continue;
        }

        $contactId = $defCust;
        $cName  = trim((string) ($first['customer_name'] ?? ''));
        $cPhone = trim((string) ($first['customer_phone'] ?? ''));
        $cEmail = trim((string) ($first['customer_email'] ?? ''));
        $cAddr  = trim((string) ($first['customer_address'] ?? ''));
        if ($cName !== '' || $cPhone !== '' || $cEmail !== '') {
            $custLookup->execute([
                ':biz' => $businessId,
                ':m'   => $cPhone, ':m2' => $cPhone,
                ':e'   => $cEmail, ':e2' => $cEmail,
                ':n'   => $cName,  ':n2' => $cName,
            ]);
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
                $warnings[] = "SKU not found: {$sku}";
                continue;
            }
            $up = isset($gr['unit_price']) && $gr['unit_price'] !== ''
                ? (float) $gr['unit_price']
                : (float) $p['default_sell_price'];
            $unit = trim((string) ($gr['product_unit'] ?? ''));
            $desc = trim((string) ($gr['item_description'] ?? ''));
            if ($unit !== '') {
                $desc = $desc !== '' ? "{$desc} [Unit: {$unit}]" : "[Unit: {$unit}]";
            }
            $rawTax = trim((string) ($gr['item_tax'] ?? ''));
            $lineTaxPayload = [];
            if ($rawTax !== '') {
                $tKey = strtolower($rawTax);
                if (isset($taxByName[$tKey])) {
                    $lineTaxPayload['tax_id'] = $taxByName[$tKey];
                } elseif (is_numeric($rawTax)) {
                    $lineTaxPayload['item_tax'] = max(0.0, (float) $rawTax);
                } else {
                    $warnings[] = "Unknown item_tax ignored: {$rawTax}";
                }
            }
            $items[] = array_merge([
                'product_id'                 => (int) $p['product_id'],
                'variation_id'               => (int) $p['variation_id'],
                'quantity'                   => (float) ($gr['quantity'] ?? 1),
                'unit_price_before_discount' => $up,
                'line_discount_type'         => 'fixed',
                'line_discount_amount'       => (float) ($gr['item_discount'] ?? 0),
                'sell_line_note'             => $desc,
            ], $lineTaxPayload);
        }

        if (empty($items)) {
            $skipped += count($groupRows);
            continue;
        }

        $invNo = str_starts_with($invKey, 'ROW-') ? '' : $invKey;
        SalesService::createOrUpdateSale($db, $authUser, [
            'location_id'      => !empty($first['location_id']) ? (int) $first['location_id'] : $defLoc,
            'contact_id'       => $contactId,
            'status'           => 'final',
            'invoice_no'       => $invNo,
            'transaction_date' => $saleDate,
            'shipping_details' => $cAddr !== '' ? $cAddr : null,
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
    'warnings' => array_values(array_unique($warnings)),
]);

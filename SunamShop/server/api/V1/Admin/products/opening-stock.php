<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && isset($_GET['template'])) {
    CsvHelper::sendCsvDownload('import_opening_stock_template.csv', [
        'sku', 'location_code', 'quantity', 'unit_cost_before_tax', 'lot_number', 'expiry_date',
    ]);
}

if ($method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'product.create');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$rows       = CsvHelper::parseUploadedRows();

$defLoc = (int) ($pdo->query("SELECT id FROM business_locations WHERE business_id = {$businessId} ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 1);

$updated = 0;
Database::transaction(function (PDO $db) use ($rows, $businessId, $authUser, $defLoc, &$updated): void {
    foreach ($rows as $r) {
        $sku = trim((string) ($r['sku'] ?? ''));
        $qty = (float) ($r['quantity'] ?? 0);
        if ($sku === '' || $qty <= 0) {
            continue;
        }

        $vStmt = $db->prepare(
            'SELECT v.id AS variation_id, v.product_id, v.default_purchase_price
             FROM variations v
             INNER JOIN products p ON p.id = v.product_id
             WHERE p.business_id = :biz AND (v.sub_sku = :s1 OR p.sku = :s2)
             LIMIT 1'
        );
        $vStmt->execute([':biz' => $businessId, ':s1' => $sku, ':s2' => $sku]);
        $var = $vStmt->fetch();
        if (!$var) {
            continue;
        }

        $locId = $defLoc;
        $locCode = trim((string) ($r['location_code'] ?? ''));
        if ($locCode !== '') {
            $lStmt = $db->prepare('SELECT id FROM business_locations WHERE business_id = :biz AND location_id = :code LIMIT 1');
            $lStmt->execute([':biz' => $businessId, ':code' => $locCode]);
            $foundLoc = (int) ($lStmt->fetchColumn() ?: 0);
            if ($foundLoc > 0) {
                $locId = $foundLoc;
            }
        }

        $cost = ($r['unit_cost_before_tax'] ?? '') !== '' ? (float) $r['unit_cost_before_tax'] : (float) $var['default_purchase_price'];

        $db->prepare(
            'INSERT INTO variation_location_details (product_id, variation_id, location_id, qty_available)
             VALUES (:pid, :vid, :lid, :qty)
             ON DUPLICATE KEY UPDATE qty_available = qty_available + VALUES(qty_available)'
        )->execute([
            ':pid' => $var['product_id'],
            ':vid' => $var['variation_id'],
            ':lid' => $locId,
            ':qty' => $qty,
        ]);

        $db->prepare(
            'INSERT INTO transactions (business_id, location_id, type, status, payment_status, transaction_date, total_before_tax, final_total, created_by)
             VALUES (:biz, :lid, "opening_stock", "received", "paid", NOW(), :t1, :t2, :uid)'
        )->execute([
            ':biz' => $businessId,
            ':lid' => $locId,
            ':t1'  => $qty * $cost,
            ':t2'  => $qty * $cost,
            ':uid' => $authUser['id'],
        ]);
        $txId = (int) $db->lastInsertId();

        $db->prepare(
            'INSERT INTO purchase_lines (transaction_id, product_id, variation_id, quantity, purchase_price, purchase_price_inc_tax, lot_number, exp_date)
             VALUES (:tx, :pid, :vid, :qty, :pp, :pp2, :lot, :exp)'
        )->execute([
            ':tx'  => $txId,
            ':pid' => $var['product_id'],
            ':vid' => $var['variation_id'],
            ':qty' => $qty,
            ':pp'  => $cost,
            ':pp2' => $cost,
            ':lot' => $r['lot_number'] ?? null,
            ':exp' => !empty($r['expiry_date']) ? $r['expiry_date'] : null,
        ]);

        $updated++;
    }
});

Response::json(['updated' => $updated]);

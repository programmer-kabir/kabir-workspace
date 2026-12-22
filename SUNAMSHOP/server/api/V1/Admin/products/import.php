<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && isset($_GET['template'])) {
    CsvHelper::sendCsvDownload('import_products_template.csv', [
        'name', 'brand', 'unit', 'category', 'sub_category', 'sku', 'barcode_type',
        'manage_stock', 'alert_quantity', 'product_type', 'tax_type',
        'purchase_price', 'profit_percent', 'selling_price', 'opening_stock',
        'description', 'not_for_selling', 'custom_field_1', 'custom_field_2',
        'custom_field_3', 'custom_field_4',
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

$defUnit = (int) ($pdo->query("SELECT id FROM units WHERE business_id = {$businessId} ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 1);
$defLoc  = (int) ($pdo->query("SELECT id FROM business_locations WHERE business_id = {$businessId} ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 1);

$imported = 0;
$skipped  = 0;

Database::transaction(function (PDO $db) use ($rows, $businessId, $defUnit, $defLoc, &$imported, &$skipped): void {
    $cntStmt = $db->prepare('SELECT COUNT(*) FROM products WHERE business_id = :biz');
    $cntStmt->execute([':biz' => $businessId]);
    $seq = (int) $cntStmt->fetchColumn();

    $dupStmt = $db->prepare('SELECT id FROM products WHERE business_id = :biz AND sku = :sku LIMIT 1');

    foreach ($rows as $r) {
        $name = trim((string) ($r['name'] ?? ''));
        if ($name === '') {
            $skipped++;
            continue;
        }
        $seq++;
        $sku = trim((string) ($r['sku'] ?? '')) ?: str_pad((string) ($seq + 1000), 4, '0', STR_PAD_LEFT);

        $dupStmt->execute([':biz' => $businessId, ':sku' => $sku]);
        if ($dupStmt->fetch()) {
            $skipped++;
            continue;
        }

        // Match or create Unit
        $unitId = $defUnit;
        $unitStr = trim((string) ($r['unit'] ?? ''));
        if ($unitStr !== '') {
            $uStmt = $db->prepare('SELECT id FROM units WHERE business_id = :biz AND (short_name = :u1 OR actual_name = :u2) LIMIT 1');
            $uStmt->execute([':biz' => $businessId, ':u1' => $unitStr, ':u2' => $unitStr]);
            $foundUnit = (int) ($uStmt->fetchColumn() ?: 0);
            if ($foundUnit > 0) {
                $unitId = $foundUnit;
            } else {
                $db->prepare('INSERT INTO units (business_id, actual_name, short_name, allow_decimal) VALUES (:biz, :an, :sn, 0)')
                   ->execute([':biz' => $businessId, ':an' => $unitStr, ':sn' => $unitStr]);
                $unitId = (int) $db->lastInsertId();
            }
        }

        // Match or create Brand
        $brandId = null;
        $brandStr = trim((string) ($r['brand'] ?? ''));
        if ($brandStr !== '') {
            $bStmt = $db->prepare('SELECT id FROM brands WHERE business_id = :biz AND name = :n LIMIT 1');
            $bStmt->execute([':biz' => $businessId, ':n' => $brandStr]);
            $brandId = (int) ($bStmt->fetchColumn() ?: 0);
            if ($brandId === 0) {
                $db->prepare('INSERT INTO brands (business_id, name) VALUES (:biz, :n)')
                   ->execute([':biz' => $businessId, ':n' => $brandStr]);
                $brandId = (int) $db->lastInsertId();
            }
        }

        // Match or create Category / Sub-category
        $catId = null;
        $catStr = trim((string) ($r['category'] ?? ''));
        if ($catStr !== '') {
            $cStmt = $db->prepare('SELECT id FROM categories WHERE business_id = :biz AND name = :n AND parent_id = 0 LIMIT 1');
            $cStmt->execute([':biz' => $businessId, ':n' => $catStr]);
            $catId = (int) ($cStmt->fetchColumn() ?: 0);
            if ($catId === 0) {
                $db->prepare('INSERT INTO categories (business_id, name, parent_id, category_type) VALUES (:biz, :n, 0, "product")')
                   ->execute([':biz' => $businessId, ':n' => $catStr]);
                $catId = (int) $db->lastInsertId();
            }
        }

        $subCatId = null;
        $subCatStr = trim((string) ($r['sub_category'] ?? ''));
        if ($subCatStr !== '' && $catId) {
            $scStmt = $db->prepare('SELECT id FROM categories WHERE business_id = :biz AND name = :n AND parent_id = :pid LIMIT 1');
            $scStmt->execute([':biz' => $businessId, ':n' => $subCatStr, ':pid' => $catId]);
            $subCatId = (int) ($scStmt->fetchColumn() ?: 0);
            if ($subCatId === 0) {
                $db->prepare('INSERT INTO categories (business_id, name, parent_id, category_type) VALUES (:biz, :n, :pid, "product")')
                   ->execute([':biz' => $businessId, ':n' => $subCatStr, ':pid' => $catId]);
                $subCatId = (int) $db->lastInsertId();
            }
        }

        $dpp     = (float) ($r['purchase_price'] ?? 0);
        $margin  = (float) ($r['profit_percent'] ?? 25);
        $dsp     = ($r['selling_price'] ?? '') !== '' ? (float) $r['selling_price'] : $dpp * (1 + $margin / 100);
        $openQty = (float) ($r['opening_stock'] ?? 0);

        $db->prepare(
            'INSERT INTO products (business_id, name, type, unit_id, brand_id, category_id, sub_category_id, tax_type, enable_stock, alert_quantity, sku, not_for_selling, description)
             VALUES (:biz, :name, "single", :unit, :brand, :cat, :subcat, :ttype, :estock, :alert, :sku, :nfs, :desc)'
        )->execute([
            ':biz'    => $businessId,
            ':name'   => $name,
            ':unit'   => $unitId,
            ':brand'  => $brandId,
            ':cat'    => $catId,
            ':subcat' => $subCatId,
            ':ttype'  => ($r['tax_type'] ?? 'exclusive') === 'inclusive' ? 'inclusive' : 'exclusive',
            ':estock' => ($r['manage_stock'] ?? '1') !== '0' ? 1 : 0,
            ':alert'  => (float) ($r['alert_quantity'] ?? 0),
            ':sku'    => $sku,
            ':nfs'    => !empty($r['not_for_selling']) ? 1 : 0,
            ':desc'   => $r['description'] ?? '',
        ]);
        $pid = (int) $db->lastInsertId();

        $db->prepare(
            'INSERT INTO variations (product_id, name, sub_sku, default_purchase_price, dpp_inc_tax, profit_percent, default_sell_price, sell_price_inc_tax)
             VALUES (:pid, "DUMMY", :sku, :dpp, :dpp2, :margin, :dsp, :dsp2)'
        )->execute([
            ':pid'    => $pid,
            ':sku'    => $sku,
            ':dpp'    => $dpp,
            ':dpp2'   => $dpp,
            ':margin' => $margin,
            ':dsp'    => $dsp,
            ':dsp2'   => $dsp,
        ]);
        $vid = (int) $db->lastInsertId();

        $db->prepare(
            'INSERT INTO variation_location_details (product_id, variation_id, location_id, qty_available)
             VALUES (:pid, :vid, :lid, :qty)'
        )->execute([':pid' => $pid, ':vid' => $vid, ':lid' => $defLoc, ':qty' => $openQty]);

        $imported++;
    }
});

Response::json(['imported' => $imported, 'skipped' => $skipped]);

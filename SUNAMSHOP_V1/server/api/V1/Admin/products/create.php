<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'product.create');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
[$input, $imagePath] = CatalogCrud::parseJsonOrMultipartWithImage('image', 'products', 'prod_' . $businessId);

// Optional product brochure upload (PDF / Image, max 10 MB) — Hostinger public_html aware
$brochurePath = null;
if (isset($_FILES['brochure']) && is_array($_FILES['brochure'])) {
    $bFile = $_FILES['brochure'];
    $bErr  = (int) ($bFile['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($bErr !== UPLOAD_ERR_NO_FILE) {
        if ($bErr !== UPLOAD_ERR_OK) {
            Response::error('Brochure upload failed (check file size limit).', 422);
        }
        $bSize = (int) ($bFile['size'] ?? 0);
        $bTmp  = (string) ($bFile['tmp_name'] ?? '');
        if ($bSize <= 0 || $bSize > 10 * 1024 * 1024) {
            Response::error('Brochure size must be between 1 byte and 10 MB.', 422);
        }
        if ($bTmp === '' || !is_uploaded_file($bTmp)) {
            Response::error('Invalid brochure upload.', 422);
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $bMime = $finfo->file($bTmp) ?: '';
        $bExtMap = ['application/pdf' => 'pdf', 'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        if (!isset($bExtMap[$bMime])) {
            Response::error('Brochure must be a PDF, JPG, PNG, or WEBP file.', 422);
        }
        $publicRoot = ImageService::publicRoot();
        $bDir = $publicRoot . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'brochures';
        if (!is_dir($bDir) && !@mkdir($bDir, 0755, true) && !is_dir($bDir)) {
            Response::error('Unable to create brochures upload folder.', 500);
        }
        $bName = 'brochure_' . $businessId . '_' . bin2hex(random_bytes(8)) . '.' . $bExtMap[$bMime];
        if (!move_uploaded_file($bTmp, $bDir . DIRECTORY_SEPARATOR . $bName)) {
            Response::error('Failed to store brochure file.', 500);
        }
        $brochurePath = 'uploads/brochures/' . $bName;
    }
}

$name   = trim((string) ($input['name'] ?? ''));
$unitId = (int) ($input['unit_id'] ?? 0);
if ($name === '' || $unitId <= 0) {
    if ($imagePath) ImageService::deleteRelativeFile($imagePath);
    if ($brochurePath) ImageService::deleteRelativeFile($brochurePath);
    Response::error('Product name and unit are required.', 422);
}

$sku = trim((string) ($input['sku'] ?? ''));
if ($sku === '') {
    $maxStmt = $pdo->prepare('SELECT COALESCE(MAX(id), 0) FROM products WHERE business_id = :biz');
    $maxStmt->execute([':biz' => $businessId]);
    $seq = (int) $maxStmt->fetchColumn();
    $skuChk = $pdo->prepare('SELECT id FROM products WHERE business_id = :biz AND sku = :sku LIMIT 1');
    do {
        $seq++;
        $sku = str_pad((string) ($seq + 1000), 4, '0', STR_PAD_LEFT);
        $skuChk->execute([':biz' => $businessId, ':sku' => $sku]);
    } while ($skuChk->fetch());
}

$dup = $pdo->prepare('SELECT id FROM products WHERE business_id = :biz AND sku = :sku LIMIT 1');
$dup->execute([':biz' => $businessId, ':sku' => $sku]);
if ($dup->fetch()) {
    if ($imagePath) ImageService::deleteRelativeFile($imagePath);
    if ($brochurePath) ImageService::deleteRelativeFile($brochurePath);
    Response::error('SKU already exists.', 422);
}

$taxId   = !empty($input['tax_id']) ? (int) $input['tax_id'] : null;
$taxRate = 0.0;
if ($taxId) {
    $tStmt = $pdo->prepare('SELECT amount FROM tax_rates WHERE id = :id AND business_id = :biz LIMIT 1');
    $tStmt->execute([':id' => $taxId, ':biz' => $businessId]);
    $taxRate = (float) ($tStmt->fetchColumn() ?: 0);
}

$checkTenantFk = static function (PDO $db, int $bizId, string $table, int $val, string $label) use ($imagePath, $brochurePath): void {
    $st = $db->prepare("SELECT id FROM {$table} WHERE id = :id AND business_id = :biz LIMIT 1");
    $st->execute([':id' => $val, ':biz' => $bizId]);
    if (!$st->fetchColumn()) {
        if ($imagePath) ImageService::deleteRelativeFile($imagePath);
        if ($brochurePath) ImageService::deleteRelativeFile($brochurePath);
        Response::error("Invalid {$label} selected.", 422);
    }
};
$checkTenantFk($pdo, $businessId, 'units', $unitId, 'unit');
if (!empty($input['brand_id'])) $checkTenantFk($pdo, $businessId, 'brands', (int) $input['brand_id'], 'brand');
if (!empty($input['category_id'])) $checkTenantFk($pdo, $businessId, 'categories', (int) $input['category_id'], 'category');
if (!empty($input['sub_category_id'])) $checkTenantFk($pdo, $businessId, 'categories', (int) $input['sub_category_id'], 'sub-category');
if (!empty($input['warranty_id'])) $checkTenantFk($pdo, $businessId, 'warranties', (int) $input['warranty_id'], 'warranty');

$rawTaxType  = $input['tax_type'] ?? 'exclusive';
$taxType     = $rawTaxType === 'inclusive' ? 'inclusive' : 'exclusive';
$rawType     = $input['type'] ?? 'single';
$type        = in_array($rawType, ['single', 'variable', 'combo'], true) ? $rawType : 'single';
$enableStock = !empty($input['enable_stock']) ? 1 : 0;

$locationIds = array_values(array_filter(array_map('intval', (array) ($input['location_ids'] ?? []))));
if (!empty($locationIds)) {
    $lChk = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
    $locationIds = array_values(array_unique(array_filter($locationIds, static function (int $lid) use ($lChk, $businessId): bool {
        $lChk->execute([':id' => $lid, ':biz' => $businessId]);
        return (bool) $lChk->fetchColumn();
    })));
    if (empty($locationIds)) {
        if ($imagePath) ImageService::deleteRelativeFile($imagePath);
        if ($brochurePath) ImageService::deleteRelativeFile($brochurePath);
        Response::error('Invalid business location selected.', 422);
    }
}
if (empty($locationIds)) {
    $defLoc = $pdo->prepare('SELECT id FROM business_locations WHERE business_id = :biz ORDER BY id ASC LIMIT 1');
    $defLoc->execute([':biz' => $businessId]);
    $lid = (int) ($defLoc->fetchColumn() ?: 0);
    if ($lid > 0) {
        $locationIds = [$lid];
    }
}

$variationsInput = (array) ($input['variations'] ?? []);
if (empty($variationsInput)) {
    $dpp = (float) ($input['default_purchase_price'] ?? 0);
    $margin = (float) ($input['profit_percent'] ?? 25);
    $dsp = isset($input['default_sell_price']) && $input['default_sell_price'] !== ''
        ? (float) $input['default_sell_price']
        : $dpp * (1 + $margin / 100);
    $variationsInput = [[
        'name'                   => 'DUMMY',
        'sub_sku'                => $sku,
        'default_purchase_price' => $dpp,
        'profit_percent'         => $margin,
        'default_sell_price'     => $dsp,
        'opening_stock'          => (float) ($input['opening_stock'] ?? 0),
    ]];
}

$subUnitIdsRaw = array_values(array_unique(array_filter(array_map('intval', (array) ($input['sub_unit_ids'] ?? [])))));
if (!empty($subUnitIdsRaw)) {
    $uChk = $pdo->prepare('SELECT id FROM units WHERE id = :id AND business_id = :biz LIMIT 1');
    $subUnitIdsRaw = array_values(array_filter($subUnitIdsRaw, static function (int $uid) use ($uChk, $businessId): bool {
        $uChk->execute([':id' => $uid, ':biz' => $businessId]);
        return (bool) $uChk->fetchColumn();
    }));
}
$subUnitIdsStr = !empty($subUnitIdsRaw) ? implode(',', $subUnitIdsRaw) : null;
$expPeriod     = isset($input['expiry_period']) && $input['expiry_period'] !== '' ? (float) $input['expiry_period'] : null;
$expPeriodType = in_array((string) ($input['expiry_period_type'] ?? ''), ['days', 'months'], true) ? (string) $input['expiry_period_type'] : null;
$comboItems    = is_array($input['combo_items'] ?? null) ? $input['combo_items'] : [];

$productId = Database::transaction(function (PDO $db) use (
    $businessId, $authUser, $input, $name, $type, $unitId, $subUnitIdsStr, $taxId, $taxType,
    $taxRate, $enableStock, $sku, $locationIds, $variationsInput, $imagePath, $brochurePath,
    $expPeriod, $expPeriodType, $comboItems
): int {
    $db->prepare(
        'INSERT INTO products (
            business_id, name, name_en, type, unit_id, sub_unit_ids, brand_id, category_id, sub_category_id,
            tax_id, tax_type, enable_stock, enable_imei, alert_quantity, sku, barcode_type,
            weight, rack, row_pos, position, expiry_period, expiry_period_type,
            image, brochure_path, warranty_id, not_for_selling, description, description_en, custom_fields_json
         ) VALUES (
            :biz, :name, :name_en, :type, :unit, :sub_units, :brand, :cat, :subcat,
            :tax, :tax_type, :enable_stock, :enable_imei, :alert_qty, :sku, :barcode_type,
            :weight, :rack, :row_pos, :position, :exp_p, :exp_pt,
            :image, :brochure, :warranty, :nfs, :desc, :desc_en, :custom
         )'
    )->execute([
        ':biz'          => $businessId,
        ':name'         => $name,
        ':name_en'      => trim((string) ($input['name_en'] ?? '')) ?: null,
        ':type'         => $type,
        ':unit'         => $unitId,
        ':sub_units'    => $subUnitIdsStr,
        ':brand'        => !empty($input['brand_id']) ? (int) $input['brand_id'] : null,
        ':cat'          => !empty($input['category_id']) ? (int) $input['category_id'] : null,
        ':subcat'       => !empty($input['sub_category_id']) ? (int) $input['sub_category_id'] : null,
        ':tax'          => $taxId,
        ':tax_type'     => $taxType,
        ':enable_stock' => $enableStock,
        ':enable_imei'  => !empty($input['enable_imei']) ? 1 : 0,
        ':alert_qty'    => (float) ($input['alert_quantity'] ?? 0),
        ':sku'          => $sku,
        ':barcode_type' => trim((string) ($input['barcode_type'] ?? 'C128')) ?: 'C128',
        ':weight'       => trim((string) ($input['weight'] ?? '')) ?: null,
        ':rack'         => trim((string) ($input['rack'] ?? '')) ?: null,
        ':row_pos'      => trim((string) ($input['row_pos'] ?? '')) ?: null,
        ':position'     => trim((string) ($input['position'] ?? '')) ?: null,
        ':exp_p'        => $expPeriod,
        ':exp_pt'       => $expPeriodType,
        ':image'        => $imagePath,
        ':brochure'     => $brochurePath,
        ':warranty'     => !empty($input['warranty_id']) ? (int) $input['warranty_id'] : null,
        ':nfs'          => !empty($input['not_for_selling']) ? 1 : 0,
        ':desc'         => trim((string) ($input['description'] ?? '')),
        ':desc_en'      => trim((string) ($input['description_en'] ?? '')) ?: null,
        ':custom'       => json_encode((array) ($input['custom_fields'] ?? []), JSON_UNESCAPED_UNICODE),
    ]);

    $pid = (int) $db->lastInsertId();

    if (($imagePath === null || $imagePath === '') && !empty($input['image_url'])) {
        $downloaded = ImageService::downloadFromUrl((string) $input['image_url'], $businessId);
        if ($downloaded !== null) {
            $imagePath = $downloaded;
        }
    }

    if ($imagePath !== null && $imagePath !== '') {
        $optimized = ImageService::processProductImage($imagePath, $pid, (string) ($input['name_en'] ?? $name));
        if ($optimized !== '' ) {
            $db->prepare('UPDATE products SET image = :img WHERE id = :id')->execute([
                ':img' => $optimized,
                ':id'  => $pid,
            ]);
        }
    }

    $insVar = $db->prepare(
        'INSERT INTO variations (
            product_id, name, sub_sku, default_purchase_price, dpp_inc_tax,
            profit_percent, default_sell_price, sell_price_inc_tax
         ) VALUES (:pid, :name, :sub_sku, :dpp, :dpp_inc, :margin, :dsp, :dsp_inc)'
    );
    $insVld = $db->prepare(
        'INSERT INTO variation_location_details (product_id, variation_id, location_id, qty_available)
         VALUES (:pid, :vid, :lid, :qty)'
    );

    foreach ($variationsInput as $idx => $v) {
        $dpp    = (float) ($v['default_purchase_price'] ?? 0);
        $margin = (float) ($v['profit_percent'] ?? 25);
        $dsp    = isset($v['default_sell_price']) && $v['default_sell_price'] !== ''
            ? (float) $v['default_sell_price']
            : $dpp * (1 + $margin / 100);

        $dppInc = $dpp * (1 + $taxRate / 100);
        $dspInc = $taxType === 'inclusive' ? $dsp : $dsp * (1 + $taxRate / 100);
        $rawSubSku = trim((string) ($v['sub_sku'] ?? ''));
        $subSku = $rawSubSku !== '' ? $rawSubSku : ($idx === 0 ? $sku : $sku . '-' . ($idx + 1));

        $insVar->execute([
            ':pid'     => $pid,
            ':name'    => trim((string) ($v['name'] ?? 'DUMMY')),
            ':sub_sku' => $subSku,
            ':dpp'     => $dpp,
            ':dpp_inc' => $dppInc,
            ':margin'  => $margin,
            ':dsp'     => $dsp,
            ':dsp_inc' => $dspInc,
        ]);
        $vid = (int) $db->lastInsertId();

        $openQty = $enableStock ? (float) ($v['opening_stock'] ?? 0) : 0.0;
        foreach ($locationIds as $locIdx => $lid) {
            $qtyForLoc = $locIdx === 0 ? $openQty : 0.0;
            $insVld->execute([
                ':pid' => $pid,
                ':vid' => $vid,
                ':lid' => $lid,
                ':qty' => $qtyForLoc,
            ]);

            if ($qtyForLoc > 0) {
                $db->prepare(
                    'INSERT INTO transactions (business_id, location_id, type, status, payment_status, transaction_date, total_before_tax, final_total, created_by)
                     VALUES (:biz, :lid, "opening_stock", "received", "paid", NOW(), :tot1, :tot2, :uid)'
                )->execute([
                    ':biz'  => $businessId,
                    ':lid'  => $lid,
                    ':tot1' => $qtyForLoc * $dpp,
                    ':tot2' => $qtyForLoc * $dppInc,
                    ':uid'  => $authUser['id'],
                ]);
                $txId = (int) $db->lastInsertId();
                $db->prepare(
                    'INSERT INTO purchase_lines (transaction_id, product_id, variation_id, quantity, purchase_price, purchase_price_inc_tax)
                     VALUES (:tx, :pid, :vid, :qty, :pp, :pp_inc)'
                )->execute([
                    ':tx'     => $txId,
                    ':pid'    => $pid,
                    ':vid'    => $vid,
                    ':qty'    => $qtyForLoc,
                    ':pp'     => $dpp,
                    ':pp_inc' => $dppInc,
                ]);
            }
        }
    }

    if ($type === 'combo' && !empty($comboItems)) {
        $mergedCombo = [];
        foreach ($comboItems as $ci) {
            $cvid = (int) ($ci['component_variation_id'] ?? $ci['variation_id'] ?? 0);
            $cqty = max(0.0001, (float) ($ci['quantity'] ?? 1));
            if ($cvid > 0) {
                $mergedCombo[$cvid] = ($mergedCombo[$cvid] ?? 0.0) + $cqty;
            }
        }
        if (!empty($mergedCombo)) {
            $chkComp = $db->prepare(
                'SELECT v.id AS variation_id, v.product_id
                 FROM variations v
                 INNER JOIN products p ON p.id = v.product_id
                 WHERE v.id = :vid AND p.business_id = :biz AND p.id <> :self
                 LIMIT 1'
            );
            $insCombo = $db->prepare(
                'INSERT INTO combo_product_items (business_id, product_id, component_product_id, component_variation_id, quantity)
                 VALUES (:biz, :pid, :cpid, :cvid, :qty)'
            );
            foreach ($mergedCombo as $cvid => $cqty) {
                $chkComp->execute([':vid' => $cvid, ':biz' => $businessId, ':self' => $pid]);
                $comp = $chkComp->fetch(PDO::FETCH_ASSOC);
                if ($comp) {
                    $insCombo->execute([
                        ':biz'  => $businessId,
                        ':pid'  => $pid,
                        ':cpid' => (int) $comp['product_id'],
                        ':cvid' => (int) $comp['variation_id'],
                        ':qty'  => $cqty,
                    ]);
                }
            }
        }
    }

    return $pid;
});

Response::json(['id' => $productId, 'sku' => $sku], 201);

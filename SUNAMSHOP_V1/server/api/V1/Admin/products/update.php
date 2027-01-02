<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'PUT';
if ($method !== 'PUT' && $method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'product.update');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
[$input, $imagePath] = CatalogCrud::parseJsonOrMultipartWithImage('image', 'products', 'prod_' . $businessId);
$id         = (int) ($_GET['id'] ?? $input['id'] ?? 0);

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

$stmt = $pdo->prepare('SELECT * FROM products WHERE id = :id AND business_id = :biz LIMIT 1');
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$existing = $stmt->fetch();

if (!$existing) {
    if ($imagePath) ImageService::deleteRelativeFile($imagePath);
    if ($brochurePath) ImageService::deleteRelativeFile($brochurePath);
    Response::error('Product not found.', 404);
}

$name   = trim((string) ($input['name'] ?? $existing['name']));
$unitId = (int) ($input['unit_id'] ?? $existing['unit_id']);
$sku    = trim((string) ($input['sku'] ?? $existing['sku']));

$dup = $pdo->prepare('SELECT id FROM products WHERE business_id = :biz AND sku = :sku AND id <> :id LIMIT 1');
$dup->execute([':biz' => $businessId, ':sku' => $sku, ':id' => $id]);
if ($dup->fetch()) {
    if ($imagePath) ImageService::deleteRelativeFile($imagePath);
    if ($brochurePath) ImageService::deleteRelativeFile($brochurePath);
    Response::error('SKU already exists.', 422);
}

$taxId   = array_key_exists('tax_id', $input) ? (!empty($input['tax_id']) ? (int) $input['tax_id'] : null) : ($existing['tax_id'] ? (int) $existing['tax_id'] : null);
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
if ($unitId > 0) $checkTenantFk($pdo, $businessId, 'units', $unitId, 'unit');
if (array_key_exists('brand_id', $input) && !empty($input['brand_id'])) $checkTenantFk($pdo, $businessId, 'brands', (int) $input['brand_id'], 'brand');
if (array_key_exists('category_id', $input) && !empty($input['category_id'])) $checkTenantFk($pdo, $businessId, 'categories', (int) $input['category_id'], 'category');
if (array_key_exists('sub_category_id', $input) && !empty($input['sub_category_id'])) $checkTenantFk($pdo, $businessId, 'categories', (int) $input['sub_category_id'], 'sub-category');
if (array_key_exists('warranty_id', $input) && !empty($input['warranty_id'])) $checkTenantFk($pdo, $businessId, 'warranties', (int) $input['warranty_id'], 'warranty');
$taxType = ($input['tax_type'] ?? $existing['tax_type']) === 'inclusive' ? 'inclusive' : 'exclusive';

if ($imagePath !== null && $imagePath !== '') {
    $imagePath = ImageService::processProductImage($imagePath, $id, trim((string) ($input['name_en'] ?? '')) ?: $name);
}

$existingCustom = is_string($existing['custom_fields_json'] ?? null)
    ? (json_decode($existing['custom_fields_json'], true) ?? [])
    : [];
$nextCustom = array_key_exists('custom_fields', $input)
    ? array_merge(is_array($existingCustom) ? $existingCustom : [], is_array($input['custom_fields']) ? $input['custom_fields'] : [])
    : $existingCustom;
$removeBrochure = !empty($input['remove_brochure']);
$nextBrochurePath = $brochurePath !== null
    ? $brochurePath
    : ($removeBrochure ? null : ($existing['brochure_path'] ?? null));
$subUnitIdsStr = $existing['sub_unit_ids'] ?? null;
if (array_key_exists('sub_unit_ids', $input)) {
    $rawSubU = array_values(array_unique(array_filter(array_map('intval', (array) $input['sub_unit_ids']))));
    if (!empty($rawSubU)) {
        $uChk = $pdo->prepare('SELECT id FROM units WHERE id = :id AND business_id = :biz LIMIT 1');
        $rawSubU = array_values(array_filter($rawSubU, static function (int $uid) use ($uChk, $businessId): bool {
            $uChk->execute([':id' => $uid, ':biz' => $businessId]);
            return (bool) $uChk->fetchColumn();
        }));
    }
    $subUnitIdsStr = !empty($rawSubU) ? implode(',', $rawSubU) : null;
}
$expPeriod = array_key_exists('expiry_period', $input)
    ? ($input['expiry_period'] !== '' && $input['expiry_period'] !== null ? (float) $input['expiry_period'] : null)
    : ($existing['expiry_period'] ?? null);
$expPeriodType = array_key_exists('expiry_period_type', $input)
    ? (in_array((string) $input['expiry_period_type'], ['days', 'months'], true) ? (string) $input['expiry_period_type'] : null)
    : ($existing['expiry_period_type'] ?? null);

$oldFilesToDelete = [];
try {
Database::transaction(function (PDO $db) use ($id, $businessId, $input, $existing, $name, $unitId, $sku, $taxId, $taxType, $taxRate, $imagePath, $nextBrochurePath, $nextCustom, $subUnitIdsStr, $expPeriod, $expPeriodType, &$oldFilesToDelete): void {
    $db->prepare(
        'UPDATE products SET
            name = :name, name_en = :name_en, unit_id = :unit, sub_unit_ids = :sub_units, brand_id = :brand, category_id = :cat,
            sub_category_id = :subcat, tax_id = :tax, tax_type = :tax_type,
            enable_stock = :enable_stock, enable_imei = :enable_imei, alert_quantity = :alert_qty, sku = :sku, barcode_type = :barcode_type,
            weight = :weight, rack = :rack, row_pos = :row_pos, position = :position, expiry_period = :exp_p, expiry_period_type = :exp_pt,
            image = :image, brochure_path = :brochure, warranty_id = :warranty, not_for_selling = :nfs, description = :desc, description_en = :desc_en,
            custom_fields_json = :custom
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':name'         => $name,
        ':name_en'      => array_key_exists('name_en', $input) ? (trim((string) $input['name_en']) ?: null) : ($existing['name_en'] ?? null),
        ':unit'         => $unitId,
        ':sub_units'    => $subUnitIdsStr,
        ':brand'        => array_key_exists('brand_id', $input) ? (!empty($input['brand_id']) ? (int) $input['brand_id'] : null) : ($existing['brand_id'] ?? null),
        ':cat'          => array_key_exists('category_id', $input) ? (!empty($input['category_id']) ? (int) $input['category_id'] : null) : ($existing['category_id'] ?? null),
        ':subcat'       => array_key_exists('sub_category_id', $input) ? (!empty($input['sub_category_id']) ? (int) $input['sub_category_id'] : null) : ($existing['sub_category_id'] ?? null),
        ':tax'          => $taxId,
        ':tax_type'     => $taxType,
        ':enable_stock' => isset($input['enable_stock']) ? (!empty($input['enable_stock']) ? 1 : 0) : (int) $existing['enable_stock'],
        ':enable_imei'  => array_key_exists('enable_imei', $input) ? (!empty($input['enable_imei']) ? 1 : 0) : (int) ($existing['enable_imei'] ?? 0),
        ':alert_qty'    => (float) ($input['alert_quantity'] ?? $existing['alert_quantity']),
        ':sku'          => $sku,
        ':barcode_type' => trim((string) ($input['barcode_type'] ?? $existing['barcode_type'] ?? 'C128')) ?: 'C128',
        ':weight'       => array_key_exists('weight', $input) ? (trim((string) $input['weight']) ?: null) : ($existing['weight'] ?? null),
        ':rack'         => array_key_exists('rack', $input) ? (trim((string) $input['rack']) ?: null) : ($existing['rack'] ?? null),
        ':row_pos'      => array_key_exists('row_pos', $input) ? (trim((string) $input['row_pos']) ?: null) : ($existing['row_pos'] ?? null),
        ':position'     => array_key_exists('position', $input) ? (trim((string) $input['position']) ?: null) : ($existing['position'] ?? null),
        ':exp_p'        => $expPeriod,
        ':exp_pt'       => $expPeriodType,
        ':image'        => $imagePath ?? ($existing['image'] ?? null),
        ':brochure'     => $nextBrochurePath,
        ':warranty'     => array_key_exists('warranty_id', $input) ? (!empty($input['warranty_id']) ? (int) $input['warranty_id'] : null) : ($existing['warranty_id'] ?? null),
        ':nfs'          => isset($input['not_for_selling']) ? (!empty($input['not_for_selling']) ? 1 : 0) : (int) $existing['not_for_selling'],
        ':desc'         => trim((string) ($input['description'] ?? $existing['description'] ?? '')),
        ':desc_en'      => array_key_exists('description_en', $input) ? (trim((string) $input['description_en']) ?: null) : ($existing['description_en'] ?? null),
        ':custom'       => json_encode($nextCustom, JSON_UNESCAPED_UNICODE),
        ':id'           => $id,
        ':biz'          => $businessId,
    ]);

    if (!empty($existing['brochure_path']) && $nextBrochurePath !== $existing['brochure_path']) {
        $oldFilesToDelete[] = (string) $existing['brochure_path'];
    }
    if ($imagePath !== null && !empty($existing['image']) && $imagePath !== $existing['image']) {
        $oldFilesToDelete[] = (string) $existing['image'];
        $oldThumb = preg_replace('/\.webp$/i', '-thumb.webp', (string) $existing['image']);
        if (is_string($oldThumb) && $oldThumb !== $existing['image']) {
            $oldFilesToDelete[] = $oldThumb;
        }
    }

    if (array_key_exists('combo_items', $input) && is_array($input['combo_items']) && ($existing['type'] ?? 'single') === 'combo') {
        $db->prepare('DELETE FROM combo_product_items WHERE business_id = :biz AND product_id = :pid')
           ->execute([':biz' => $businessId, ':pid' => $id]);
        $mergedCombo = [];
        foreach ($input['combo_items'] as $ci) {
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
                $chkComp->execute([':vid' => $cvid, ':biz' => $businessId, ':self' => $id]);
                $comp = $chkComp->fetch(PDO::FETCH_ASSOC);
                if ($comp) {
                    $insCombo->execute([
                        ':biz'  => $businessId,
                        ':pid'  => $id,
                        ':cpid' => (int) $comp['product_id'],
                        ':cvid' => (int) $comp['variation_id'],
                        ':qty'  => $cqty,
                    ]);
                }
            }
        }
    }

    if (!empty($input['variations']) && is_array($input['variations'])) {
        foreach ($input['variations'] as $v) {
            $vid    = (int) ($v['id'] ?? 0);
            $dpp    = (float) ($v['default_purchase_price'] ?? 0);
            $margin = (float) ($v['profit_percent'] ?? 25);
            $dsp    = isset($v['default_sell_price']) && $v['default_sell_price'] !== ''
                ? (float) $v['default_sell_price']
                : $dpp * (1 + $margin / 100);
            $dppInc = $dpp * (1 + $taxRate / 100);
            $dspInc = $taxType === 'inclusive' ? $dsp : $dsp * (1 + $taxRate / 100);
            $vName  = trim((string) ($v['name'] ?? 'DUMMY'));
            $rawSubSku = trim((string) ($v['sub_sku'] ?? ''));
            $subSku = $rawSubSku !== '' ? $rawSubSku : $sku;

            if ($vid > 0) {
                $db->prepare(
                    'UPDATE variations SET
                        name = :name, sub_sku = :sku, default_purchase_price = :dpp, dpp_inc_tax = :dpp_inc,
                        profit_percent = :margin, default_sell_price = :dsp, sell_price_inc_tax = :dsp_inc
                     WHERE id = :vid AND product_id = :pid'
                )->execute([
                    ':name'    => $vName,
                    ':sku'     => $subSku,
                    ':dpp'     => $dpp,
                    ':dpp_inc' => $dppInc,
                    ':margin'  => $margin,
                    ':dsp'     => $dsp,
                    ':dsp_inc' => $dspInc,
                    ':vid'     => $vid,
                    ':pid'     => $id,
                ]);
            } else {
                $db->prepare(
                    'INSERT INTO variations (product_id, name, sub_sku, default_purchase_price, dpp_inc_tax, profit_percent, default_sell_price, sell_price_inc_tax)
                     VALUES (:pid, :name, :sku, :dpp, :dpp_inc, :margin, :dsp, :dsp_inc)'
                )->execute([
                    ':pid'     => $id,
                    ':name'    => $vName,
                    ':sku'     => $subSku,
                    ':dpp'     => $dpp,
                    ':dpp_inc' => $dppInc,
                    ':margin'  => $margin,
                    ':dsp'     => $dsp,
                    ':dsp_inc' => $dspInc,
                ]);
            }
        }
    } elseif (isset($input['default_purchase_price']) || isset($input['default_sell_price'])) {
        if (($existing['type'] ?? 'single') !== 'variable') {
            $dpp    = (float) ($input['default_purchase_price'] ?? 0);
            $margin = (float) ($input['profit_percent'] ?? 25);
            $dsp    = isset($input['default_sell_price']) && $input['default_sell_price'] !== ''
                ? (float) $input['default_sell_price']
                : $dpp * (1 + $margin / 100);
            $dppInc = $dpp * (1 + $taxRate / 100);
            $dspInc = $taxType === 'inclusive' ? $dsp : $dsp * (1 + $taxRate / 100);

            $db->prepare(
                'UPDATE variations SET
                    sub_sku = :sku, default_purchase_price = :dpp, dpp_inc_tax = :dpp_inc,
                    profit_percent = :margin, default_sell_price = :dsp, sell_price_inc_tax = :dsp_inc
                 WHERE product_id = :pid
                 LIMIT 1'
            )->execute([
                ':sku'     => $sku,
                ':dpp'     => $dpp,
                ':dpp_inc' => $dppInc,
                ':margin'  => $margin,
                ':dsp'     => $dsp,
                ':dsp_inc' => $dspInc,
                ':pid'     => $id,
            ]);
        }
    } elseif ($taxId !== ($existing['tax_id'] ? (int) $existing['tax_id'] : null) || $taxType !== ($existing['tax_type'] ?? 'exclusive')) {
        // Keep dpp_inc_tax and sell_price_inc_tax in sync when tax settings change without sending variation prices.
        $db->prepare(
            'UPDATE variations SET
                dpp_inc_tax = default_purchase_price * (1 + :tr1 / 100),
                sell_price_inc_tax = CASE WHEN :ttype = "inclusive" THEN default_sell_price ELSE default_sell_price * (1 + :tr2 / 100) END
             WHERE product_id = :pid'
        )->execute([
            ':tr1'   => $taxRate,
            ':ttype' => $taxType,
            ':tr2'   => $taxRate,
            ':pid'   => $id,
        ]);
    }

    if (isset($input['location_ids']) && is_array($input['location_ids'])) {
        $rawTargetLocs = array_values(array_unique(array_filter(array_map('intval', $input['location_ids']))));
        $locOwn = $db->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
        $targetLocs = array_values(array_filter($rawTargetLocs, static function (int $lid) use ($locOwn, $businessId): bool {
            $locOwn->execute([':id' => $lid, ':biz' => $businessId]);
            return (bool) $locOwn->fetchColumn();
        }));
        $vRows = $db->prepare('SELECT id FROM variations WHERE product_id = :pid');
        $vRows->execute([':pid' => $id]);
        $varIds = array_column($vRows->fetchAll(), 'id');

        $insVld = $db->prepare(
            'INSERT IGNORE INTO variation_location_details (product_id, variation_id, location_id, qty_available)
             VALUES (:pid, :vid, :lid, 0)'
        );
        foreach ($targetLocs as $lid) {
            foreach ($varIds as $vid) {
                $insVld->execute([':pid' => $id, ':vid' => $vid, ':lid' => $lid]);
            }
        }

        if (!empty($targetLocs)) {
            $ph = implode(',', array_fill(0, count($targetLocs), '?'));
            $delStmt = $db->prepare(
                "DELETE FROM variation_location_details
                 WHERE product_id = ? AND location_id NOT IN ({$ph}) AND ABS(qty_available) <= 0.0001"
            );
            $delStmt->execute(array_merge([$id], $targetLocs));
        }
    }
});
} catch (Throwable $e) {
    if ($imagePath) ImageService::deleteRelativeFile($imagePath);
    if ($brochurePath) ImageService::deleteRelativeFile($brochurePath);
    throw $e;
}

// Delete replaced files ONLY after DB transaction commits successfully.
foreach ($oldFilesToDelete as $oldPath) {
    ImageService::deleteRelativeFile($oldPath);
}

Response::json(['message' => 'Product updated successfully.']);

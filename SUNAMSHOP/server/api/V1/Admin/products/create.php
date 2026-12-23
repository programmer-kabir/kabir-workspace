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

$name   = trim((string) ($input['name'] ?? ''));
$unitId = (int) ($input['unit_id'] ?? 0);
if ($name === '' || $unitId <= 0) {
    Response::error('Product name and unit are required.', 422);
}

$sku = trim((string) ($input['sku'] ?? ''));
if ($sku === '') {
    $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM products WHERE business_id = :biz');
    $cntStmt->execute([':biz' => $businessId]);
    $sku = str_pad((string) (((int) $cntStmt->fetchColumn()) + 1001), 4, '0', STR_PAD_LEFT);
}

$dup = $pdo->prepare('SELECT id FROM products WHERE business_id = :biz AND sku = :sku LIMIT 1');
$dup->execute([':biz' => $businessId, ':sku' => $sku]);
if ($dup->fetch()) {
    Response::error('SKU already exists.', 422);
}

$taxId   = !empty($input['tax_id']) ? (int) $input['tax_id'] : null;
$taxRate = 0.0;
if ($taxId) {
    $tStmt = $pdo->prepare('SELECT amount FROM tax_rates WHERE id = :id AND business_id = :biz LIMIT 1');
    $tStmt->execute([':id' => $taxId, ':biz' => $businessId]);
    $taxRate = (float) ($tStmt->fetchColumn() ?: 0);
}

$rawTaxType  = $input['tax_type'] ?? 'exclusive';
$taxType     = $rawTaxType === 'inclusive' ? 'inclusive' : 'exclusive';
$rawType     = $input['type'] ?? 'single';
$type        = in_array($rawType, ['single', 'variable', 'combo'], true) ? $rawType : 'single';
$enableStock = !empty($input['enable_stock']) ? 1 : 0;

$locationIds = array_values(array_filter(array_map('intval', (array) ($input['location_ids'] ?? []))));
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

$productId = Database::transaction(function (PDO $db) use (
    $businessId, $authUser, $input, $name, $type, $unitId, $taxId, $taxType,
    $taxRate, $enableStock, $sku, $locationIds, $variationsInput, $imagePath
): int {
    $db->prepare(
        'INSERT INTO products (
            business_id, name, name_en, type, unit_id, brand_id, category_id, sub_category_id,
            tax_id, tax_type, enable_stock, alert_quantity, sku, barcode_type,
            image, warranty_id, not_for_selling, description, description_en, custom_fields_json
         ) VALUES (
            :biz, :name, :name_en, :type, :unit, :brand, :cat, :subcat,
            :tax, :tax_type, :enable_stock, :alert_qty, :sku, :barcode_type,
            :image, :warranty, :nfs, :desc, :desc_en, :custom
         )'
    )->execute([
        ':biz'          => $businessId,
        ':name'         => $name,
        ':name_en'      => trim((string) ($input['name_en'] ?? '')) ?: null,
        ':type'         => $type,
        ':unit'         => $unitId,
        ':brand'        => !empty($input['brand_id']) ? (int) $input['brand_id'] : null,
        ':cat'          => !empty($input['category_id']) ? (int) $input['category_id'] : null,
        ':subcat'       => !empty($input['sub_category_id']) ? (int) $input['sub_category_id'] : null,
        ':tax'          => $taxId,
        ':tax_type'     => $taxType,
        ':enable_stock' => $enableStock,
        ':alert_qty'    => (float) ($input['alert_quantity'] ?? 0),
        ':sku'          => $sku,
        ':barcode_type' => trim((string) ($input['barcode_type'] ?? 'C128')),
        ':image'        => $imagePath,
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
        $subSku = trim((string) ($v['sub_sku'] ?? ($idx === 0 ? $sku : $sku . '-' . ($idx + 1))));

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

    return $pid;
});

Response::json(['id' => $productId, 'sku' => $sku], 201);

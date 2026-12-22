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

$stmt = $pdo->prepare('SELECT * FROM products WHERE id = :id AND business_id = :biz LIMIT 1');
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$existing = $stmt->fetch();

if (!$existing) {
    Response::error('Product not found.', 404);
}

$name   = trim((string) ($input['name'] ?? $existing['name']));
$unitId = (int) ($input['unit_id'] ?? $existing['unit_id']);
$sku    = trim((string) ($input['sku'] ?? $existing['sku']));

$dup = $pdo->prepare('SELECT id FROM products WHERE business_id = :biz AND sku = :sku AND id <> :id LIMIT 1');
$dup->execute([':biz' => $businessId, ':sku' => $sku, ':id' => $id]);
if ($dup->fetch()) {
    Response::error('SKU already exists.', 422);
}

$taxId   = array_key_exists('tax_id', $input) ? (!empty($input['tax_id']) ? (int) $input['tax_id'] : null) : ($existing['tax_id'] ? (int) $existing['tax_id'] : null);
$taxRate = 0.0;
if ($taxId) {
    $tStmt = $pdo->prepare('SELECT amount FROM tax_rates WHERE id = :id AND business_id = :biz LIMIT 1');
    $tStmt->execute([':id' => $taxId, ':biz' => $businessId]);
    $taxRate = (float) ($tStmt->fetchColumn() ?: 0);
}
$taxType = ($input['tax_type'] ?? $existing['tax_type']) === 'inclusive' ? 'inclusive' : 'exclusive';

if ($imagePath !== null && $imagePath !== '') {
    $imagePath = ImageService::processProductImage($imagePath, $id, (string) ($input['name_en'] ?? $name));
}

Database::transaction(function (PDO $db) use ($id, $input, $existing, $name, $unitId, $sku, $taxId, $taxType, $taxRate, $imagePath): void {
    $db->prepare(
        'UPDATE products SET
            name = :name, name_en = :name_en, unit_id = :unit, brand_id = :brand, category_id = :cat,
            sub_category_id = :subcat, tax_id = :tax, tax_type = :tax_type,
            enable_stock = :enable_stock, alert_quantity = :alert_qty, sku = :sku,
            image = :image, warranty_id = :warranty, not_for_selling = :nfs, description = :desc, description_en = :desc_en,
            custom_fields_json = :custom
         WHERE id = :id'
    )->execute([
        ':name'         => $name,
        ':name_en'      => array_key_exists('name_en', $input) ? (trim((string) $input['name_en']) ?: null) : ($existing['name_en'] ?? null),
        ':unit'         => $unitId,
        ':brand'        => !empty($input['brand_id']) ? (int) $input['brand_id'] : null,
        ':cat'          => !empty($input['category_id']) ? (int) $input['category_id'] : null,
        ':subcat'       => !empty($input['sub_category_id']) ? (int) $input['sub_category_id'] : null,
        ':tax'          => $taxId,
        ':tax_type'     => $taxType,
        ':enable_stock' => isset($input['enable_stock']) ? (!empty($input['enable_stock']) ? 1 : 0) : (int) $existing['enable_stock'],
        ':alert_qty'    => (float) ($input['alert_quantity'] ?? $existing['alert_quantity']),
        ':sku'          => $sku,
        ':image'        => $imagePath ?? ($existing['image'] ?? null),
        ':warranty'     => !empty($input['warranty_id']) ? (int) $input['warranty_id'] : null,
        ':nfs'          => isset($input['not_for_selling']) ? (!empty($input['not_for_selling']) ? 1 : 0) : (int) $existing['not_for_selling'],
        ':desc'         => trim((string) ($input['description'] ?? $existing['description'] ?? '')),
        ':desc_en'      => array_key_exists('description_en', $input) ? (trim((string) $input['description_en']) ?: null) : ($existing['description_en'] ?? null),
        ':custom'       => json_encode((array) ($input['custom_fields'] ?? []), JSON_UNESCAPED_UNICODE),
        ':id'           => $id,
    ]);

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
            $subSku = trim((string) ($v['sub_sku'] ?? $sku));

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
             WHERE product_id = :pid'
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

    if (isset($input['location_ids']) && is_array($input['location_ids'])) {
        $targetLocs = array_values(array_unique(array_filter(array_map('intval', $input['location_ids']))));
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

Response::json(['message' => 'Product updated successfully.']);

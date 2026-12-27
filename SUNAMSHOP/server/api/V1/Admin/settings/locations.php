<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

function decodeLocation(array $row): array
{
    foreach (['default_payment_accounts', 'default_account_map', 'receipt_settings_json', 'custom_fields_json'] as $col) {
        if (isset($row[$col]) && is_string($row[$col])) {
            $row[$col] = json_decode($row[$col], true) ?? [];
        }
    }
    return $row;
}

if ($method === 'GET') {
    $id = isset($_GET['id']) ? (int) $_GET['id'] : 0;
    if ($id > 0) {
        $stmt = $pdo->prepare('SELECT * FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Business location not found.', 404);
        }
        Response::json(['location' => decodeLocation($row)]);
    }

    $stmt = $pdo->prepare(
        'SELECT bl.*,
                isch.name AS invoice_scheme_name,
                ilpos.name AS invoice_layout_pos_name,
                ilsale.name AS invoice_layout_sale_name,
                spg.name AS selling_price_group_name
         FROM business_locations bl
         LEFT JOIN invoice_schemes isch ON isch.id = bl.invoice_scheme_id
         LEFT JOIN invoice_layouts ilpos ON ilpos.id = bl.invoice_layout_id
         LEFT JOIN invoice_layouts ilsale ON ilsale.id = bl.sale_invoice_layout_id
         LEFT JOIN selling_price_groups spg ON spg.id = bl.selling_price_group_id
         WHERE bl.business_id = :biz
         ORDER BY bl.id ASC'
    );
    $stmt->execute([':biz' => $businessId]);
    $locations = array_map('decodeLocation', $stmt->fetchAll());

    $schemes = $pdo->prepare('SELECT id, name FROM invoice_schemes WHERE business_id = :biz ORDER BY id ASC');
    $schemes->execute([':biz' => $businessId]);

    $layouts = $pdo->prepare('SELECT id, name FROM invoice_layouts WHERE business_id = :biz ORDER BY id ASC');
    $layouts->execute([':biz' => $businessId]);

    $spgs = $pdo->prepare('SELECT id, name FROM selling_price_groups WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC');
    $spgs->execute([':biz' => $businessId]);

    $prods = $pdo->prepare('SELECT id, name, sku FROM products WHERE business_id = :biz AND is_inactive = 0 ORDER BY name ASC LIMIT 500');
    $prods->execute([':biz' => $businessId]);

    Response::json([
        'locations'            => $locations,
        'invoice_schemes'      => $schemes->fetchAll(),
        'invoice_layouts'      => $layouts->fetchAll(),
        'selling_price_groups' => $spgs->fetchAll(),
        'products'             => $prods->fetchAll(),
    ]);
}

if ($method === 'POST') {
    $input   = Response::requestJson();
    $name    = trim((string) ($input['name'] ?? ''));
    $city    = trim((string) ($input['city'] ?? ''));
    $zip     = trim((string) ($input['zip_code'] ?? ''));
    $state   = trim((string) ($input['state'] ?? ''));
    $country = trim((string) ($input['country'] ?? 'Bangladesh'));

    if ($name === '' || $city === '' || $zip === '' || $state === '' || $country === '') {
        Response::error('Name, City, Zip Code, State, and Country are required.', 422);
    }

    $locCode = trim((string) ($input['location_id'] ?? ''));
    if ($locCode === '') {
        $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM business_locations WHERE business_id = :biz');
        $cntStmt->execute([':biz' => $businessId]);
        $nextNum = ((int) $cntStmt->fetchColumn()) + 1;
        $locCode = 'BL' . str_pad((string) $nextNum, 4, '0', STR_PAD_LEFT);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO business_locations (
            business_id, location_id, name, landmark, city, zip_code, state, country,
            mobile, alternate_number, email, website,
            invoice_scheme_id, invoice_layout_id, sale_invoice_layout_id, selling_price_group_id,
            default_payment_accounts, default_account_map, receipt_settings_json, custom_fields_json, is_active
         ) VALUES (
            :biz, :loc_id, :name, :landmark, :city, :zip, :state, :country,
            :mobile, :alt, :email, :website,
            :scheme, :layout_pos, :layout_sale, :spg,
            :payments, :acc_map, :receipt, :custom, :active
         )'
    );
    $schemeId     = !empty($input['invoice_scheme_id']) ? (int) $input['invoice_scheme_id'] : 1;
    $layoutPosId  = !empty($input['invoice_layout_id']) ? (int) $input['invoice_layout_id'] : 1;
    $layoutSaleId = !empty($input['sale_invoice_layout_id']) ? (int) $input['sale_invoice_layout_id'] : $layoutPosId;
    $spgId        = !empty($input['selling_price_group_id']) ? (int) $input['selling_price_group_id'] : null;

    if ($spgId !== null) {
        $spgChk = $pdo->prepare('SELECT id FROM selling_price_groups WHERE id = :id AND business_id = :biz LIMIT 1');
        $spgChk->execute([':id' => $spgId, ':biz' => $businessId]);
        if (!$spgChk->fetchColumn()) Response::error('Invalid selling price group.', 422);
    }
    $featuredIds = [];
    if (!empty($input['featured_products']) && is_array($input['featured_products'])) {
        $rawFp = array_values(array_unique(array_filter(array_map('intval', $input['featured_products']))));
        if (!empty($rawFp)) {
            $ph = implode(',', array_fill(0, count($rawFp), '?'));
            $pChk = $pdo->prepare("SELECT id FROM products WHERE business_id = ? AND id IN ({$ph})");
            $pChk->execute(array_merge([$businessId], $rawFp));
            $featuredIds = array_map('intval', $pChk->fetchAll(PDO::FETCH_COLUMN) ?: []);
        }
    }

    $stmt->execute([
        ':biz'         => $businessId,
        ':loc_id'      => $locCode,
        ':name'        => $name,
        ':landmark'    => trim((string) ($input['landmark'] ?? '')),
        ':city'        => $city,
        ':zip'         => $zip,
        ':state'       => $state,
        ':country'     => $country,
        ':mobile'      => trim((string) ($input['mobile'] ?? '')),
        ':alt'         => trim((string) ($input['alternate_number'] ?? '')),
        ':email'       => trim((string) ($input['email'] ?? '')),
        ':website'     => trim((string) ($input['website'] ?? '')),
        ':scheme'      => $schemeId,
        ':layout_pos'  => $layoutPosId,
        ':layout_sale' => $layoutSaleId,
        ':spg'         => $spgId,
        ':payments'    => json_encode((array) ($input['default_payment_accounts'] ?? []), JSON_UNESCAPED_UNICODE),
        ':acc_map'     => json_encode((array) ($input['default_account_map'] ?? []), JSON_UNESCAPED_UNICODE),
        ':receipt'     => json_encode([
            'auto_print'        => 1,
            'printer_type'      => 'browser',
            'invoice_layout_id' => $layoutPosId,
            'invoice_scheme_id' => $schemeId,
            'featured_products' => $featuredIds,
        ]),
        ':custom'      => json_encode((array) ($input['custom_fields'] ?? []), JSON_UNESCAPED_UNICODE),
        ':active'      => isset($input['is_active']) ? ((int) $input['is_active'] ? 1 : 0) : 1,
    ]);

    Response::json(['id' => (int) $pdo->lastInsertId(), 'location_id' => $locCode], 201);
}

if ($method === 'PUT') {
    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);

    $stmt = $pdo->prepare('SELECT * FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $existing = $stmt->fetch();
    if (!$existing) {
        Response::error('Location not found.', 404);
    }

    $name    = trim((string) ($input['name'] ?? $existing['name']));
    $city    = trim((string) ($input['city'] ?? $existing['city']));
    $zip     = trim((string) ($input['zip_code'] ?? $existing['zip_code']));
    $state   = trim((string) ($input['state'] ?? $existing['state']));
    $country = trim((string) ($input['country'] ?? $existing['country']));

    if ($name === '' || $city === '' || $zip === '' || $state === '' || $country === '') {
        Response::error('Name, City, Zip Code, State, and Country are required.', 422);
    }

    $nextPayments = array_key_exists('default_payment_accounts', $input)
        ? json_encode((array) ($input['default_payment_accounts'] ?? []), JSON_UNESCAPED_UNICODE)
        : (is_string($existing['default_payment_accounts'] ?? null) ? $existing['default_payment_accounts'] : json_encode((array) ($existing['default_payment_accounts'] ?? []), JSON_UNESCAPED_UNICODE));
    $nextCustom = array_key_exists('custom_fields', $input)
        ? json_encode((array) ($input['custom_fields'] ?? []), JSON_UNESCAPED_UNICODE)
        : (is_string($existing['custom_fields_json'] ?? null) ? $existing['custom_fields_json'] : json_encode((array) ($existing['custom_fields_json'] ?? []), JSON_UNESCAPED_UNICODE));
    $nextAccMap = array_key_exists('default_account_map', $input)
        ? json_encode((array) ($input['default_account_map'] ?? []), JSON_UNESCAPED_UNICODE)
        : (is_string($existing['default_account_map'] ?? null) ? $existing['default_account_map'] : json_encode((array) ($existing['default_account_map'] ?? []), JSON_UNESCAPED_UNICODE));

    $nextReceiptArr = is_string($existing['receipt_settings_json'] ?? null)
        ? (json_decode($existing['receipt_settings_json'], true) ?? [])
        : (is_array($existing['receipt_settings_json'] ?? null) ? $existing['receipt_settings_json'] : []);
    if (array_key_exists('featured_products', $input) && is_array($input['featured_products'])) {
        $rawFp = array_values(array_unique(array_filter(array_map('intval', $input['featured_products']))));
        $featuredIds = [];
        if (!empty($rawFp)) {
            $ph = implode(',', array_fill(0, count($rawFp), '?'));
            $pChk = $pdo->prepare("SELECT id FROM products WHERE business_id = ? AND id IN ({$ph})");
            $pChk->execute(array_merge([$businessId], $rawFp));
            $featuredIds = array_map('intval', $pChk->fetchAll(PDO::FETCH_COLUMN) ?: []);
        }
        $nextReceiptArr['featured_products'] = $featuredIds;
    }
    $nextReceipt = json_encode($nextReceiptArr, JSON_UNESCAPED_UNICODE);

    $pdo->prepare(
        'UPDATE business_locations SET
            location_id = :loc_id, name = :name, landmark = :landmark, city = :city,
            zip_code = :zip, state = :state, country = :country, mobile = :mobile,
            alternate_number = :alt, email = :email, website = :website,
            invoice_scheme_id = :scheme, invoice_layout_id = :layout_pos,
            sale_invoice_layout_id = :layout_sale, selling_price_group_id = :spg,
            default_payment_accounts = :payments, default_account_map = :acc_map,
            receipt_settings_json = :receipt, custom_fields_json = :custom, is_active = :active
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':loc_id'      => trim((string) ($input['location_id'] ?? $existing['location_id'])),
        ':name'        => $name,
        ':landmark'    => trim((string) ($input['landmark'] ?? $existing['landmark'] ?? '')),
        ':city'        => $city,
        ':zip'         => $zip,
        ':state'       => $state,
        ':country'     => $country,
        ':mobile'      => trim((string) ($input['mobile'] ?? $existing['mobile'] ?? '')),
        ':alt'         => trim((string) ($input['alternate_number'] ?? $existing['alternate_number'] ?? '')),
        ':email'       => trim((string) ($input['email'] ?? $existing['email'] ?? '')),
        ':website'     => trim((string) ($input['website'] ?? $existing['website'] ?? '')),
        ':scheme'      => !empty($input['invoice_scheme_id']) ? (int) $input['invoice_scheme_id'] : $existing['invoice_scheme_id'],
        ':layout_pos'  => !empty($input['invoice_layout_id']) ? (int) $input['invoice_layout_id'] : $existing['invoice_layout_id'],
        ':layout_sale' => !empty($input['sale_invoice_layout_id']) ? (int) $input['sale_invoice_layout_id'] : $existing['sale_invoice_layout_id'],
        ':spg'         => !empty($input['selling_price_group_id']) ? (int) $input['selling_price_group_id'] : null,
        ':payments'    => $nextPayments,
        ':acc_map'     => $nextAccMap,
        ':receipt'     => $nextReceipt,
        ':custom'      => $nextCustom,
        ':active'      => isset($input['is_active']) ? ((int) $input['is_active'] ? 1 : 0) : (int) $existing['is_active'],
        ':id'          => $id,
        ':biz'         => $businessId,
    ]);

    Response::json(['message' => 'Business location updated successfully.']);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $stmt = $pdo->prepare('SELECT id, is_active FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $loc = $stmt->fetch();
    if (!$loc) {
        Response::error('Location not found.', 404);
    }

    $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM business_locations WHERE business_id = :biz AND is_active = 1');
    $cntStmt->execute([':biz' => $businessId]);
    if ((int) $loc['is_active'] === 1 && (int) $cntStmt->fetchColumn() <= 1) {
        Response::error('Cannot deactivate the only active business location.', 422);
    }

    $nextActive = (int) $loc['is_active'] === 1 ? 0 : 1;
    $pdo->prepare('UPDATE business_locations SET is_active = :act WHERE id = :id')
        ->execute([':act' => $nextActive, ':id' => $id]);

    Response::json(['is_active' => $nextActive, 'message' => $nextActive ? 'Location activated.' : 'Location deactivated.']);
}

Response::error('Method not allowed.', 405);

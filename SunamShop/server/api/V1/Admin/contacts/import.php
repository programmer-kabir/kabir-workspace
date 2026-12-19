<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && isset($_GET['template'])) {
    CsvHelper::sendCsvDownload('import_contacts_template.csv', [
        'contact_type', 'prefix', 'first_name', 'middle_name', 'last_name',
        'business_name', 'contact_id', 'tax_number', 'opening_balance',
        'pay_term', 'pay_term_period', 'credit_limit', 'email', 'mobile',
        'alternate_number', 'landline', 'city', 'state', 'country',
        'address_line_1', 'address_line_2', 'zip_code', 'dob',
        'custom_field_1', 'custom_field_2', 'custom_field_3', 'custom_field_4',
    ]);
}

if ($method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'customer.create');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$rows       = CsvHelper::parseUploadedRows();

$imported = 0;
$skipped  = 0;

Database::transaction(function (PDO $db) use ($rows, $businessId, $authUser, &$imported, &$skipped): void {
    $cntStmt = $db->prepare('SELECT COUNT(*) FROM contacts WHERE business_id = :biz');
    $cntStmt->execute([':biz' => $businessId]);
    $seq = (int) $cntStmt->fetchColumn();

    $dupStmt = $db->prepare('SELECT id FROM contacts WHERE business_id = :biz AND contact_id = :cid LIMIT 1');
    $ins = $db->prepare(
        'INSERT INTO contacts (
            business_id, type, contact_id, supplier_business_name, prefix,
            first_name, middle_name, last_name, name, email, mobile, tax_number,
            pay_term_number, pay_term_type, credit_limit, opening_balance,
            address_line_1, address_line_2, city, state, country, zip_code,
            custom_fields_json, created_by
         ) VALUES (
            :biz, :type, :cid, :biz_name, :prefix,
            :fn, :mn, :ln, :name, :email, :mobile, :tax,
            :pt_num, :pt_type, :credit, :opening,
            :addr1, :addr2, :city, :state, :country, :zip,
            :custom, :created_by
         )'
    );

    foreach ($rows as $r) {
        $rawType = strtolower(trim((string) ($r['contact_type'] ?? 'customer')));
        $type    = in_array($rawType, ['supplier', 'customer', 'both'], true) ? $rawType : 'customer';
        $fn      = trim((string) ($r['first_name'] ?? ''));
        $bizName = trim((string) ($r['business_name'] ?? ''));
        if ($fn === '' && $bizName === '') {
            $skipped++;
            continue;
        }
        $seq++;
        $cid = trim((string) ($r['contact_id'] ?? ''));
        if ($cid === '') {
            $cid = ($type === 'supplier' ? 'SU' : 'CO') . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
        }

        $dupStmt->execute([':biz' => $businessId, ':cid' => $cid]);
        if ($dupStmt->fetch()) {
            $skipped++;
            continue;
        }

        $name = trim(implode(' ', array_filter([
            $r['prefix'] ?? '',
            $fn,
            $r['middle_name'] ?? '',
            $r['last_name'] ?? '',
        ]))) ?: $bizName;

        $ins->execute([
            ':biz'        => $businessId,
            ':type'       => $type,
            ':cid'        => $cid,
            ':biz_name'   => $bizName,
            ':prefix'     => $r['prefix'] ?? '',
            ':fn'         => $fn !== '' ? $fn : $name,
            ':mn'         => $r['middle_name'] ?? '',
            ':ln'         => $r['last_name'] ?? '',
            ':name'       => $name,
            ':email'      => $r['email'] ?? '',
            ':mobile'     => $r['mobile'] ?? '',
            ':tax'        => $r['tax_number'] ?? '',
            ':pt_num'     => ($r['pay_term'] ?? '') !== '' ? (int) $r['pay_term'] : null,
            ':pt_type'    => in_array($r['pay_term_period'] ?? '', ['days', 'months'], true) ? $r['pay_term_period'] : null,
            ':credit'     => ($r['credit_limit'] ?? '') !== '' ? (float) $r['credit_limit'] : null,
            ':opening'    => (float) ($r['opening_balance'] ?? 0),
            ':addr1'      => $r['address_line_1'] ?? '',
            ':addr2'      => $r['address_line_2'] ?? '',
            ':city'       => $r['city'] ?? '',
            ':state'      => $r['state'] ?? '',
            ':country'    => $r['country'] ?? '',
            ':zip'        => $r['zip_code'] ?? '',
            ':custom'     => json_encode([
                'custom_field_1' => $r['custom_field_1'] ?? '',
                'custom_field_2' => $r['custom_field_2'] ?? '',
                'custom_field_3' => $r['custom_field_3'] ?? '',
                'custom_field_4' => $r['custom_field_4'] ?? '',
            ], JSON_UNESCAPED_UNICODE),
            ':created_by' => $authUser['id'],
        ]);
        $imported++;
    }
});

Response::json(['imported' => $imported, 'skipped' => $skipped]);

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
    $uFindStmt = $db->prepare('SELECT id FROM users WHERE business_id = :biz AND ((:p <> "" AND phone = :p2) OR (:e <> "" AND email = :e2)) LIMIT 1');
    $uChkStmt  = $db->prepare('SELECT id FROM users WHERE username = :u LIMIT 1');
    $uInsStmt  = $db->prepare(
        'INSERT INTO users (business_id, prefix, first_name, middle_name, last_name, username, phone, email, password, language, allow_login, is_active)
         VALUES (:biz, :pr, :fn, :mn, :ln, :un, :ph, :em, :pw, "bn", :al, 1)'
    );
    $ins = $db->prepare(
        'INSERT INTO contacts (
            business_id, user_id, type, contact_id, supplier_business_name, tax_number,
            pay_term_number, pay_term_type, credit_limit, opening_balance,
            address_line_1, address_line_2, city, state, country, zip_code,
            custom_fields_json, created_by
         ) VALUES (
            :biz, :uid, :type, :cid, :biz_name, :tax,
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

        $mob = trim((string) ($r['mobile'] ?? ''));
        $em  = trim((string) ($r['email'] ?? ''));
        $uid = null;
        if ($mob !== '' || $em !== '') {
            $uFindStmt->execute([':biz' => $businessId, ':p' => $mob, ':p2' => $mob, ':e' => $em, ':e2' => $em]);
            $uid = (int) ($uFindStmt->fetchColumn() ?: 0) ?: null;
        }
        if ($uid === null) {
            $uname = $mob !== '' ? $mob : ('contact_' . $businessId . '_' . $cid);
            $uChkStmt->execute([':u' => $uname]);
            if ($uChkStmt->fetch()) {
                $uname = 'contact_' . $businessId . '_' . $cid . '_' . bin2hex(random_bytes(2));
            }
            $uInsStmt->execute([
                ':biz' => $businessId,
                ':pr'  => trim((string) ($r['prefix'] ?? '')) ?: null,
                ':fn'  => $fn !== '' ? $fn : $bizName,
                ':mn'  => trim((string) ($r['middle_name'] ?? '')) ?: null,
                ':ln'  => trim((string) ($r['last_name'] ?? '')) ?: null,
                ':un'  => $uname,
                ':ph'  => $mob !== '' ? $mob : null,
                ':em'  => $em !== '' ? $em : null,
                ':pw'  => password_hash($mob !== '' ? $mob : bin2hex(random_bytes(8)), PASSWORD_BCRYPT),
                ':al'  => in_array($type, ['customer', 'both'], true) && $mob !== '' ? 1 : 0,
            ]);
            $uid = (int) $db->lastInsertId();
        }
        if (in_array($type, ['customer', 'both'], true)) {
            UserModel::ensureCustomerRole($db, $uid, $businessId);
        }

        $ins->execute([
            ':biz'        => $businessId,
            ':uid'        => $uid,
            ':type'       => $type,
            ':cid'        => $cid,
            ':biz_name'   => $bizName,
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

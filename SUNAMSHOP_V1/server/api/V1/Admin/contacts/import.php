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
PermissionMiddleware::requireAnyPermission($authUser, ['customer.create', 'supplier.create']);

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$rows       = CsvHelper::parseUploadedRows();

$authPerms         = $authUser['permissions'] ?? [];
$canCreateCustomer = in_array('*', $authPerms, true) || in_array('customer.create', $authPerms, true);
$canCreateSupplier = in_array('*', $authPerms, true) || in_array('supplier.create', $authPerms, true);

$imported = 0;
$skipped  = 0;

Database::transaction(function (PDO $db) use ($rows, $businessId, $authUser, $canCreateCustomer, $canCreateSupplier, &$imported, &$skipped): void {
    $maxStmt = $db->prepare('SELECT COALESCE(MAX(id), 0) FROM contacts WHERE business_id = :biz');
    $maxStmt->execute([':biz' => $businessId]);
    $seq = (int) $maxStmt->fetchColumn();

    $dupStmt = $db->prepare('SELECT id FROM contacts WHERE business_id = :biz AND contact_id = :cid LIMIT 1');
    $uFindStmt = $db->prepare('SELECT id FROM users WHERE business_id = :biz AND ((:p <> "" AND phone = :p2) OR (:e <> "" AND email = :e2)) LIMIT 1');
    $uChkStmt  = $db->prepare('SELECT id FROM users WHERE username = :u LIMIT 1');
    $uInsStmt  = $db->prepare(
        'INSERT INTO users (business_id, prefix, first_name, middle_name, last_name, username, phone, email, password, language, allow_login, is_active)
         VALUES (:biz, :pr, :fn, :mn, :ln, :un, :ph, :em, :pw, "bn", :al, 1)'
    );
    $ins = $db->prepare(
        'INSERT INTO contacts (
            business_id, user_id, type, alternate_number, landline, dob,
            contact_id, supplier_business_name, tax_number,
            pay_term_number, pay_term_type, credit_limit, opening_balance,
            address_line_1, address_line_2, city, state, country, zip_code,
            custom_fields_json, is_active, created_by
         ) VALUES (
            :biz, :uid, :type, :alt_num, :landline, :dob,
            :cid, :biz_name, :tax,
            :pt_num, :pt_type, :credit, :opening,
            :addr1, :addr2, :city, :state, :country, :zip,
            :custom, 1, :created_by
         )'
    );

    foreach ($rows as $r) {
        $rawType = strtolower(trim((string) ($r['contact_type'] ?? 'customer')));
        $type    = in_array($rawType, ['supplier', 'customer', 'both'], true) ? $rawType : 'customer';
        if (($type === 'supplier' && !$canCreateSupplier) || ($type === 'customer' && !$canCreateCustomer) || ($type === 'both' && (!$canCreateCustomer || !$canCreateSupplier))) {
            $skipped++;
            continue;
        }
        $fn      = trim((string) ($r['first_name'] ?? ''));
        $bizName = trim((string) ($r['business_name'] ?? ''));
        if ($fn === '' && $bizName === '') {
            $skipped++;
            continue;
        }
        $cid = trim((string) ($r['contact_id'] ?? ''));
        if ($cid === '') {
            $prefixCode = $type === 'supplier' ? 'SU' : 'CO';
            do {
                $seq++;
                $cid = $prefixCode . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
                $dupStmt->execute([':biz' => $businessId, ':cid' => $cid]);
            } while ($dupStmt->fetch());
        } else {
            $dupStmt->execute([':biz' => $businessId, ':cid' => $cid]);
            if ($dupStmt->fetch()) {
                $skipped++;
                continue;
            }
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
            $rChk = $db->prepare('SELECT r.name FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = :uid');
            $rChk->execute([':uid' => $uid]);
            $rNames = array_column($rChk->fetchAll(PDO::FETCH_ASSOC) ?: [], 'name');
            if (empty(array_diff($rNames, ['customer', 'investor']))) {
                UserModel::ensureCustomerRole($db, $uid, $businessId);
            }
        }

        $rawDob = trim((string) ($r['dob'] ?? ''));
        $dobVal = ($rawDob !== '' && preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $rawDob, $dm) === 1 && checkdate((int) $dm[2], (int) $dm[3], (int) $dm[1]))
            ? $rawDob
            : null;
        $altNum = mb_substr(trim((string) ($r['alternate_number'] ?? '')), 0, 32);
        $land   = mb_substr(trim((string) ($r['landline'] ?? '')), 0, 32);
        $ptPeriod = strtolower(trim((string) ($r['pay_term_period'] ?? '')));

        $ins->execute([
            ':biz'        => $businessId,
            ':uid'        => $uid,
            ':type'       => $type,
            ':alt_num'    => $altNum !== '' ? $altNum : null,
            ':landline'   => $land !== '' ? $land : null,
            ':dob'        => $dobVal,
            ':cid'        => $cid,
            ':biz_name'   => $bizName,
            ':tax'        => $r['tax_number'] ?? '',
            ':pt_num'     => ($r['pay_term'] ?? '') !== '' ? (int) $r['pay_term'] : null,
            ':pt_type'    => in_array($ptPeriod, ['days', 'months'], true) ? $ptPeriod : null,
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

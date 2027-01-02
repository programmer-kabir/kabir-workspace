<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();
if (!empty($_POST['payload']) && is_string($_POST['payload'])) {
    $decoded = json_decode($_POST['payload'], true);
    if (is_array($decoded)) {
        $input = $decoded;
    }
}

$rawType = $input['type'] ?? 'customer';
$type = in_array($rawType, ['supplier', 'customer', 'both'], true)
    ? $rawType
    : 'customer';

if ($type === 'supplier') {
    PermissionMiddleware::requirePermission($authUser, 'supplier.create');
} elseif ($type === 'both') {
    PermissionMiddleware::requirePermission($authUser, 'customer.create');
    PermissionMiddleware::requirePermission($authUser, 'supplier.create');
} else {
    PermissionMiddleware::requirePermission($authUser, 'customer.create');
}

$firstName = trim((string) ($input['first_name'] ?? $input['name'] ?? ''));
$mobile    = trim((string) ($input['mobile'] ?? ''));

if ($mobile === '') {
    Response::error('Mobile number is required.', 422);
}

$fullName = trim(implode(' ', array_filter([
    $input['prefix'] ?? '',
    $firstName,
    $input['middle_name'] ?? '',
    $input['last_name'] ?? '',
])));
if ($fullName === '') {
    $bizName = trim((string) ($input['supplier_business_name'] ?? ''));
    $fullName = $bizName !== '' ? $bizName : $mobile;
}

$contactCode = trim((string) ($input['contact_id'] ?? ''));
if ($contactCode === '') {
    $prefixCode = $type === 'supplier' ? 'SU' : 'CO';
    $maxStmt = $pdo->prepare('SELECT COALESCE(MAX(id), 0) FROM contacts WHERE business_id = :biz');
    $maxStmt->execute([':biz' => $businessId]);
    $nextNum = ((int) $maxStmt->fetchColumn()) + 1;
    $chkStmt = $pdo->prepare('SELECT id FROM contacts WHERE business_id = :biz AND contact_id = :cid LIMIT 1');
    do {
        $contactCode = $prefixCode . str_pad((string) $nextNum, 4, '0', STR_PAD_LEFT);
        $chkStmt->execute([':biz' => $businessId, ':cid' => $contactCode]);
        $nextNum++;
    } while ($chkStmt->fetchColumn());
}

$dup = $pdo->prepare('SELECT id FROM contacts WHERE business_id = :biz AND contact_id = :cid LIMIT 1');
$dup->execute([':biz' => $businessId, ':cid' => $contactCode]);
if ($dup->fetch()) {
    Response::error('Contact ID already exists.', 422);
}

$email  = trim((string) ($input['email'] ?? ''));
$prefix = trim((string) ($input['prefix'] ?? ''));
$middle = trim((string) ($input['middle_name'] ?? ''));
$last   = trim((string) ($input['last_name'] ?? ''));

$customFields = (array) ($input['custom_fields'] ?? []);
$contactImagePath = null;
if (!empty($_FILES['image']['tmp_name'])) {
    $uploadedImg = ImageService::processContactImage(
        (string) $_FILES['image']['tmp_name'],
        $businessId,
        $fullName,
        (string) ($_FILES['image']['name'] ?? 'photo.jpg')
    );
    if ($uploadedImg !== null) {
        $contactImagePath = $uploadedImg;
        $customFields['image'] = $uploadedImg;
    }
}

$userId = null;
$matchedIsStaff = false;
if ($mobile !== '' || $email !== '') {
    $uFind = $pdo->prepare('SELECT id, profile_photo FROM users WHERE business_id = :biz AND ((:p <> "" AND phone = :p2) OR (:e <> "" AND email = :e2)) LIMIT 1');
    $uFind->execute([':biz' => $businessId, ':p' => $mobile, ':p2' => $mobile, ':e' => $email, ':e2' => $email]);
    $uRow = $uFind->fetch(PDO::FETCH_ASSOC);
    if ($uRow) {
        $userId = (int) $uRow['id'];
        $rChk = $pdo->prepare('SELECT r.name FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = :uid');
        $rChk->execute([':uid' => $userId]);
        $rNames = array_column($rChk->fetchAll(PDO::FETCH_ASSOC) ?: [], 'name');
        $matchedIsStaff = !empty(array_diff($rNames, ['customer', 'investor']));
        // Never overwrite an existing staff account's profile photo from contact creation.
        if (!$matchedIsStaff && $contactImagePath !== null) {
            $pdo->prepare('UPDATE users SET profile_photo = :img WHERE id = :id AND business_id = :biz')
                ->execute([':img' => $contactImagePath, ':id' => $userId, ':biz' => $businessId]);
        }
    }
}

if ($userId === null) {
    $allowLogin = in_array($type, ['customer', 'both'], true) && $mobile !== '' ? 1 : 0;
    $uname = $mobile !== '' ? $mobile : ('contact_' . $businessId . '_' . $contactCode);
    $uChk = $pdo->prepare('SELECT id FROM users WHERE username = :u LIMIT 1');
    $uChk->execute([':u' => $uname]);
    if ($uChk->fetch()) {
        $uname = 'contact_' . $businessId . '_' . $contactCode . '_' . bin2hex(random_bytes(2));
    }
    $defaultHash = password_hash($mobile !== '' ? $mobile : bin2hex(random_bytes(8)), PASSWORD_BCRYPT);
    $uIns = $pdo->prepare(
        'INSERT INTO users (business_id, prefix, first_name, middle_name, last_name, username, phone, email, password, language, profile_photo, allow_login, is_active)
         VALUES (:biz, :pr, :fn, :mn, :ln, :un, :ph, :em, :pw, "bn", :img, :al, 1)'
    );
    $uIns->execute([
        ':biz' => $businessId,
        ':pr'  => $prefix !== '' ? $prefix : null,
        ':fn'  => $firstName !== '' ? $firstName : ($middle === '' && $last === '' ? $fullName : ''),
        ':mn'  => $middle !== '' ? $middle : null,
        ':ln'  => $last !== '' ? $last : null,
        ':un'  => $uname,
        ':ph'  => $mobile !== '' ? $mobile : null,
        ':em'  => $email !== '' ? $email : null,
        ':pw'  => $defaultHash,
        ':img' => $contactImagePath,
        ':al'  => $allowLogin,
    ]);
    $userId = (int) $pdo->lastInsertId();
}

if (in_array($type, ['customer', 'both'], true) && !$matchedIsStaff) {
    UserModel::ensureCustomerRole($pdo, $userId, $businessId);
}

$rawKind = strtolower(trim((string) ($input['contact_kind'] ?? 'individual')));
$contactKind = in_array($rawKind, ['individual', 'business'], true) ? $rawKind : 'individual';
$altNumber = trim((string) ($input['alternate_number'] ?? ''));
$landline = trim((string) ($input['landline'] ?? ''));
if (mb_strlen($altNumber) > 32 || mb_strlen($landline) > 32) {
    Response::error('Alternate phone and landline must be 32 characters or fewer.', 422);
}
$rawDob = trim((string) ($input['dob'] ?? ''));
$dob = null;
if ($rawDob !== '') {
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $rawDob, $dm) === 1 && checkdate((int) $dm[2], (int) $dm[3], (int) $dm[1])) {
        $dob = $rawDob;
    } else {
        Response::error('Invalid date of birth (use YYYY-MM-DD).', 422);
    }
}
$crmSource = trim((string) ($input['crm_source'] ?? ''));
$lifeStage = trim((string) ($input['life_stage'] ?? ''));
if (mb_strlen($crmSource) > 100 || mb_strlen($lifeStage) > 100) {
    Response::error('CRM source and life stage must be 100 characters or fewer.', 422);
}
$shippingAddress = trim((string) ($input['shipping_address'] ?? ''));
$rawAssigned = array_values(array_unique(array_filter(array_map('intval', (array) ($input['assigned_to'] ?? [])))));
$assignedTo = [];
if (!empty($rawAssigned)) {
    $ph = implode(',', array_fill(0, count($rawAssigned), '?'));
    $uChk = $pdo->prepare("SELECT id FROM users WHERE business_id = ? AND id IN ({$ph})");
    $uChk->execute(array_merge([$businessId], $rawAssigned));
    $assignedTo = array_map('intval', $uChk->fetchAll(PDO::FETCH_COLUMN) ?: []);
}

$stmt = $pdo->prepare(
    'INSERT INTO contacts (
        business_id, user_id, type, contact_kind, alternate_number, landline, dob, crm_source, life_stage,
        contact_id, supplier_business_name, tax_number,
        pay_term_number, pay_term_type, credit_limit, opening_balance,
        customer_group_id, address_line_1, address_line_2, city, state, country, zip_code, shipping_address,
        custom_fields_json, assigned_to_json, is_active, created_by
     ) VALUES (
        :biz, :user_id, :type, :kind, :alt_num, :landline, :dob, :crm_src, :life_st,
        :cid, :biz_name, :tax,
        :pt_num, :pt_type, :credit, :opening,
        :cg_id, :addr1, :addr2, :city, :state, :country, :zip, :ship_addr,
        :custom, :assigned, 1, :created_by
     )'
);

$cgId = !empty($input['customer_group_id']) ? (int) $input['customer_group_id'] : null;
if ($cgId !== null) {
    $cgChk = $pdo->prepare('SELECT id FROM customer_groups WHERE id = :gid AND business_id = :biz LIMIT 1');
    $cgChk->execute([':gid' => $cgId, ':biz' => $businessId]);
    if (!$cgChk->fetch()) {
        Response::error('Invalid customer group.', 422);
    }
}
$stmt->execute([
    ':biz'        => $businessId,
    ':user_id'    => $userId,
    ':type'       => $type,
    ':kind'       => $contactKind,
    ':alt_num'    => $altNumber !== '' ? $altNumber : null,
    ':landline'   => $landline !== '' ? $landline : null,
    ':dob'        => $dob,
    ':crm_src'    => $crmSource !== '' ? $crmSource : null,
    ':life_st'    => $lifeStage !== '' ? $lifeStage : null,
    ':cid'        => $contactCode,
    ':biz_name'   => trim((string) ($input['supplier_business_name'] ?? '')),
    ':tax'        => trim((string) ($input['tax_number'] ?? '')),
    ':pt_num'     => isset($input['pay_term_number']) && $input['pay_term_number'] !== '' ? (int) $input['pay_term_number'] : null,
    ':pt_type'    => in_array($input['pay_term_type'] ?? '', ['days', 'months'], true) ? $input['pay_term_type'] : null,
    ':credit'     => isset($input['credit_limit']) && $input['credit_limit'] !== '' ? (float) $input['credit_limit'] : null,
    ':opening'    => (float) ($input['opening_balance'] ?? 0),
    ':cg_id'      => $cgId,
    ':addr1'      => trim((string) ($input['address_line_1'] ?? '')),
    ':addr2'      => trim((string) ($input['address_line_2'] ?? '')),
    ':city'       => trim((string) ($input['city'] ?? '')),
    ':state'      => trim((string) ($input['state'] ?? '')),
    ':country'    => trim((string) ($input['country'] ?? '')),
    ':zip'        => trim((string) ($input['zip_code'] ?? '')),
    ':ship_addr'  => $shippingAddress !== '' ? $shippingAddress : null,
    ':custom'     => json_encode($customFields, JSON_UNESCAPED_UNICODE),
    ':assigned'   => json_encode($assignedTo),
    ':created_by' => $authUser['id'],
]);

$newContactId = (int) $pdo->lastInsertId();

if (in_array($type, ['customer', 'both'], true) && $email !== '' && $mobile !== '') {
    MailService::sendCustomerWelcome($pdo, $email, $firstName !== '' ? $firstName : $fullName, $mobile);
    if (!empty($userId) && (int) $userId > 0) {
        NotificationService::send(
            $pdo,
            $businessId,
            'user',
            (int) $userId,
            'welcome',
            'সুনামশপে স্বাগতম!',
            'Welcome to SunamShop!',
            'আপনার কাস্টমার অ্যাকাউন্ট তৈরি হয়েছে। এখন থেকেই সহজেই অনলাইন অর্ডার করতে পারবেন।',
            'Your customer account is ready. You can now place online orders easily.',
            '/order'
        );
    }
    NotificationService::send(
        $pdo,
        $businessId,
        'admin',
        null,
        'customer',
        'নতুন কাস্টমার অ্যাকাউন্ট তৈরি হয়েছে',
        'New Customer Account Created',
        "{$fullName} ({$mobile}) — ওয়েলকাম ইমেইল পাঠানো হয়েছে।",
        "{$fullName} ({$mobile}) — Welcome email sent.",
        '/contacts/customers'
    );
}

Response::json([
    'id'         => $newContactId,
    'contact_id' => $contactCode,
    'name'       => $fullName,
], 201);

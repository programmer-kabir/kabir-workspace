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

PermissionMiddleware::requirePermission($authUser, $type === 'supplier' ? 'supplier.create' : 'customer.create');

$firstName = trim((string) ($input['first_name'] ?? $input['name'] ?? ''));
$mobile    = trim((string) ($input['mobile'] ?? ''));

if ($firstName === '' && trim((string) ($input['supplier_business_name'] ?? '')) === '') {
    Response::error('Name or Business Name is required.', 422);
}

$fullName = trim(implode(' ', array_filter([
    $input['prefix'] ?? '',
    $firstName,
    $input['middle_name'] ?? '',
    $input['last_name'] ?? '',
])));
if ($fullName === '') {
    $fullName = trim((string) $input['supplier_business_name']);
}

$contactCode = trim((string) ($input['contact_id'] ?? ''));
if ($contactCode === '') {
    $prefixCode = $type === 'supplier' ? 'SU' : 'CO';
    $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM contacts WHERE business_id = :biz');
    $cntStmt->execute([':biz' => $businessId]);
    $nextNum = ((int) $cntStmt->fetchColumn()) + 1;
    $contactCode = $prefixCode . str_pad((string) $nextNum, 4, '0', STR_PAD_LEFT);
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
if ($mobile !== '' || $email !== '') {
    $uFind = $pdo->prepare('SELECT id, profile_photo FROM users WHERE business_id = :biz AND ((:p <> "" AND phone = :p2) OR (:e <> "" AND email = :e2)) LIMIT 1');
    $uFind->execute([':biz' => $businessId, ':p' => $mobile, ':p2' => $mobile, ':e' => $email, ':e2' => $email]);
    $uRow = $uFind->fetch(PDO::FETCH_ASSOC);
    if ($uRow) {
        $userId = (int) $uRow['id'];
        if ($contactImagePath !== null) {
            $pdo->prepare('UPDATE users SET profile_photo = :img WHERE id = :id')->execute([':img' => $contactImagePath, ':id' => $userId]);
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
        ':fn'  => $firstName !== '' ? $firstName : $fullName,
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

if (in_array($type, ['customer', 'both'], true)) {
    UserModel::ensureCustomerRole($pdo, $userId, $businessId);
}

$stmt = $pdo->prepare(
    'INSERT INTO contacts (
        business_id, user_id, type, contact_id, supplier_business_name, tax_number,
        pay_term_number, pay_term_type, credit_limit, opening_balance,
        customer_group_id, address_line_1, address_line_2, city, state, country, zip_code,
        custom_fields_json, created_by
     ) VALUES (
        :biz, :user_id, :type, :cid, :biz_name, :tax,
        :pt_num, :pt_type, :credit, :opening,
        :cg_id, :addr1, :addr2, :city, :state, :country, :zip,
        :custom, :created_by
     )'
);

$stmt->execute([
    ':biz'        => $businessId,
    ':user_id'    => $userId,
    ':type'       => $type,
    ':cid'        => $contactCode,
    ':biz_name'   => trim((string) ($input['supplier_business_name'] ?? '')),
    ':tax'        => trim((string) ($input['tax_number'] ?? '')),
    ':pt_num'     => isset($input['pay_term_number']) && $input['pay_term_number'] !== '' ? (int) $input['pay_term_number'] : null,
    ':pt_type'    => in_array($input['pay_term_type'] ?? '', ['days', 'months'], true) ? $input['pay_term_type'] : null,
    ':credit'     => isset($input['credit_limit']) && $input['credit_limit'] !== '' ? (float) $input['credit_limit'] : null,
    ':opening'    => (float) ($input['opening_balance'] ?? 0),
    ':cg_id'      => !empty($input['customer_group_id']) ? (int) $input['customer_group_id'] : null,
    ':addr1'      => trim((string) ($input['address_line_1'] ?? '')),
    ':addr2'      => trim((string) ($input['address_line_2'] ?? '')),
    ':city'       => trim((string) ($input['city'] ?? '')),
    ':state'      => trim((string) ($input['state'] ?? '')),
    ':country'    => trim((string) ($input['country'] ?? '')),
    ':zip'        => trim((string) ($input['zip_code'] ?? '')),
    ':custom'     => json_encode($customFields, JSON_UNESCAPED_UNICODE),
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

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();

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

$email = trim((string) ($input['email'] ?? ''));

$userId = null;
if (in_array($type, ['customer', 'both'], true) && $mobile !== '') {
    $uFind = $pdo->prepare('SELECT id FROM users WHERE phone = :p OR username = :u LIMIT 1');
    $uFind->execute([':p' => $mobile, ':u' => $mobile]);
    $userId = (int) ($uFind->fetchColumn() ?: 0) ?: null;

    if ($userId === null) {
        $defaultHash = password_hash($mobile, PASSWORD_BCRYPT);
        $uIns = $pdo->prepare(
            'INSERT INTO users (business_id, first_name, username, phone, email, password, language, allow_login, is_active)
             VALUES (:biz, :fn, :un, :ph, :em, :pw, "bn", 1, 1)'
        );
        $uIns->execute([
            ':biz' => $businessId,
            ':fn'  => $firstName !== '' ? $firstName : $fullName,
            ':un'  => $mobile,
            ':ph'  => $mobile,
            ':em'  => $email !== '' ? $email : null,
            ':pw'  => $defaultHash,
        ]);
        $userId = (int) $pdo->lastInsertId();
    }

    UserModel::ensureCustomerRole($pdo, $userId, $businessId);
}

$stmt = $pdo->prepare(
    'INSERT INTO contacts (
        business_id, user_id, type, contact_id, supplier_business_name, prefix,
        first_name, middle_name, last_name, name, email, mobile, tax_number,
        pay_term_number, pay_term_type, credit_limit, opening_balance,
        customer_group_id, address_line_1, address_line_2, city, state, country, zip_code,
        custom_fields_json, created_by
     ) VALUES (
        :biz, :user_id, :type, :cid, :biz_name, :prefix,
        :fn, :mn, :ln, :name, :email, :mobile, :tax,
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
    ':prefix'     => trim((string) ($input['prefix'] ?? '')),
    ':fn'         => $firstName !== '' ? $firstName : $fullName,
    ':mn'         => trim((string) ($input['middle_name'] ?? '')),
    ':ln'         => trim((string) ($input['last_name'] ?? '')),
    ':name'       => $fullName,
    ':email'      => $email,
    ':mobile'     => $mobile,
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
    ':custom'     => json_encode((array) ($input['custom_fields'] ?? []), JSON_UNESCAPED_UNICODE),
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

<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'PUT';
if ($method !== 'PUT' && $method !== 'POST') {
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
$id         = (int) ($_GET['id'] ?? $input['id'] ?? 0);

$stmt = $pdo->prepare(
    'SELECT c.*, u.prefix, u.first_name, u.middle_name, u.last_name,
            u.email, u.phone AS mobile, u.profile_photo
     FROM contacts c
     INNER JOIN users u ON u.id = c.user_id
     WHERE c.id = :id AND c.business_id = :biz
     LIMIT 1'
);
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$existing = $stmt->fetch();

if (!$existing) {
    Response::error('Contact not found.', 404);
}

PermissionMiddleware::requireAnyPermission(
    $authUser,
    $existing['type'] === 'supplier'
        ? ['supplier.update']
        : ($existing['type'] === 'both' ? ['customer.update', 'supplier.update'] : ['customer.update'])
);

$firstName  = trim((string) ($input['first_name'] ?? $input['name'] ?? $existing['first_name']));
$prefix     = trim((string) ($input['prefix'] ?? $existing['prefix'] ?? ''));
$middleName = trim((string) ($input['middle_name'] ?? $existing['middle_name'] ?? ''));
$lastName   = trim((string) ($input['last_name'] ?? $existing['last_name'] ?? ''));
$fullName   = trim(implode(' ', array_filter([$prefix, $firstName, $middleName, $lastName])));
if ($fullName === '') {
    $fullName = $firstName !== '' ? $firstName : 'Contact';
}

$existingCustom = is_string($existing['custom_fields_json'] ?? null)
    ? (json_decode($existing['custom_fields_json'], true) ?? [])
    : [];
$customFields = array_merge($existingCustom, (array) ($input['custom_fields'] ?? []));
$contactImagePath = $existing['profile_photo'] ?? null;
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

$newEmail  = trim((string) ($input['email'] ?? $existing['email'] ?? ''));
$newMobile = trim((string) ($input['mobile'] ?? $existing['mobile'] ?? ''));

$newType = $existing['type'];
if (!empty($input['type']) && in_array($input['type'], ['customer', 'supplier', 'both'], true)) {
    $newType = (string) $input['type'];
}
if ($newType !== $existing['type']) {
    if ($newType === 'supplier' || $newType === 'both') {
        PermissionMiddleware::requirePermission($authUser, 'supplier.update');
    }
    if ($newType === 'customer' || $newType === 'both') {
        PermissionMiddleware::requirePermission($authUser, 'customer.update');
    }
}

$rawKind = array_key_exists('contact_kind', $input) ? strtolower(trim((string) $input['contact_kind'])) : '';
$contactKind = in_array($rawKind, ['individual', 'business'], true)
    ? $rawKind
    : (in_array((string) ($existing['contact_kind'] ?? ''), ['individual', 'business'], true) ? (string) $existing['contact_kind'] : 'individual');
$altNumber = array_key_exists('alternate_number', $input) ? trim((string) $input['alternate_number']) : (string) ($existing['alternate_number'] ?? '');
$landline = array_key_exists('landline', $input) ? trim((string) $input['landline']) : (string) ($existing['landline'] ?? '');
if (mb_strlen($altNumber) > 32 || mb_strlen($landline) > 32) {
    Response::error('Alternate phone and landline must be 32 characters or fewer.', 422);
}
$dob = $existing['dob'] ?? null;
if (array_key_exists('dob', $input)) {
    $rawDob = trim((string) $input['dob']);
    if ($rawDob === '') {
        $dob = null;
    } elseif (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $rawDob, $dm) === 1 && checkdate((int) $dm[2], (int) $dm[3], (int) $dm[1])) {
        $dob = $rawDob;
    } else {
        Response::error('Invalid date of birth (use YYYY-MM-DD).', 422);
    }
}
$crmSource = array_key_exists('crm_source', $input) ? trim((string) $input['crm_source']) : (string) ($existing['crm_source'] ?? '');
$lifeStage = array_key_exists('life_stage', $input) ? trim((string) $input['life_stage']) : (string) ($existing['life_stage'] ?? '');
if (mb_strlen($crmSource) > 100 || mb_strlen($lifeStage) > 100) {
    Response::error('CRM source and life stage must be 100 characters or fewer.', 422);
}
$shippingAddress = array_key_exists('shipping_address', $input) ? trim((string) $input['shipping_address']) : (string) ($existing['shipping_address'] ?? '');
$existingAssigned = is_string($existing['assigned_to_json'] ?? null)
    ? (json_decode($existing['assigned_to_json'], true) ?? [])
    : [];
$rawAssigned = array_key_exists('assigned_to', $input)
    ? array_values(array_unique(array_filter(array_map('intval', (array) $input['assigned_to']))))
    : array_values(array_unique(array_filter(array_map('intval', (array) $existingAssigned))));
$assignedTo = [];
if (!empty($rawAssigned)) {
    $ph = implode(',', array_fill(0, count($rawAssigned), '?'));
    $uChk = $pdo->prepare("SELECT id FROM users WHERE business_id = ? AND id IN ({$ph})");
    $uChk->execute(array_merge([$businessId], $rawAssigned));
    $assignedTo = array_map('intval', $uChk->fetchAll(PDO::FETCH_COLUMN) ?: []);
}

$rStaffChk = $pdo->prepare('SELECT r.name FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = :uid');
$rStaffChk->execute([':uid' => (int) $existing['user_id']]);
$linkedRoleNames = array_column($rStaffChk->fetchAll(PDO::FETCH_ASSOC) ?: [], 'name');
$linkedIsStaff = !empty(array_diff($linkedRoleNames, ['customer', 'investor']));

$effectiveImgPath = $linkedIsStaff ? ($existing['profile_photo'] ?? null) : $contactImagePath;
$effectiveFirstName = $firstName;
if ($contactKind === 'business' && trim((string) ($input['supplier_business_name'] ?? '')) !== '' && !$linkedIsStaff) {
    $effectiveFirstName = trim((string) $input['supplier_business_name']);
}

if (!$linkedIsStaff) {
    $pdo->prepare(
        'UPDATE users SET
            prefix = :prefix, first_name = :fn, middle_name = :mn, last_name = :ln,
            email = :email, phone = :phone, profile_photo = :img
         WHERE id = :uid AND business_id = :biz'
    )->execute([
        ':prefix' => $prefix !== '' ? $prefix : null,
        ':fn'     => $effectiveFirstName !== '' ? $effectiveFirstName : ($middleName === '' && $lastName === '' ? $fullName : ''),
        ':mn'     => $middleName !== '' ? $middleName : null,
        ':ln'     => $lastName !== '' ? $lastName : null,
        ':email'  => $newEmail !== '' ? $newEmail : null,
        ':phone'  => $newMobile !== '' ? $newMobile : null,
        ':img'    => $effectiveImgPath,
        ':uid'    => (int) $existing['user_id'],
        ':biz'    => $businessId,
    ]);
}

if (in_array($newType, ['customer', 'both'], true) && !$linkedIsStaff) {
    UserModel::ensureCustomerRole($pdo, (int) $existing['user_id'], $businessId);
}

$payTermNumber = array_key_exists('pay_term_number', $input)
    ? ($input['pay_term_number'] !== '' && $input['pay_term_number'] !== null ? (int) $input['pay_term_number'] : null)
    : ($existing['pay_term_number'] !== null ? (int) $existing['pay_term_number'] : null);
$payTermType = array_key_exists('pay_term_type', $input)
    ? (in_array($input['pay_term_type'] ?? '', ['days', 'months'], true) ? $input['pay_term_type'] : null)
    : ($existing['pay_term_type'] ?? null);
$creditLimit = array_key_exists('credit_limit', $input)
    ? ($input['credit_limit'] !== '' && $input['credit_limit'] !== null ? (float) $input['credit_limit'] : null)
    : ($existing['credit_limit'] !== null ? (float) $existing['credit_limit'] : null);
$customerGroupId = array_key_exists('customer_group_id', $input)
    ? (!empty($input['customer_group_id']) ? (int) $input['customer_group_id'] : null)
    : ($existing['customer_group_id'] !== null ? (int) $existing['customer_group_id'] : null);
if ($customerGroupId !== null) {
    $cgChk = $pdo->prepare('SELECT id FROM customer_groups WHERE id = :gid AND business_id = :biz LIMIT 1');
    $cgChk->execute([':gid' => $customerGroupId, ':biz' => $businessId]);
    if (!$cgChk->fetch()) {
        Response::error('Invalid customer group.', 422);
    }
}

$pdo->prepare(
    'UPDATE contacts SET
        type = :type, contact_kind = :kind, alternate_number = :alt_num, landline = :landline,
        dob = :dob, crm_source = :crm_src, life_stage = :life_st,
        supplier_business_name = :biz_name, tax_number = :tax,
        pay_term_number = :pt_num, pay_term_type = :pt_type, credit_limit = :credit,
        opening_balance = :opening, customer_group_id = :cg_id,
        address_line_1 = :addr1, address_line_2 = :addr2, city = :city,
        state = :state, country = :country, zip_code = :zip, shipping_address = :ship_addr,
        custom_fields_json = :custom, assigned_to_json = :assigned
     WHERE id = :id AND business_id = :biz'
)->execute([
    ':type'      => $newType,
    ':kind'      => $contactKind,
    ':alt_num'   => $altNumber !== '' ? $altNumber : null,
    ':landline'  => $landline !== '' ? $landline : null,
    ':dob'       => $dob,
    ':crm_src'   => $crmSource !== '' ? $crmSource : null,
    ':life_st'   => $lifeStage !== '' ? $lifeStage : null,
    ':biz_name'  => trim((string) ($input['supplier_business_name'] ?? $existing['supplier_business_name'] ?? '')),
    ':tax'       => trim((string) ($input['tax_number'] ?? $existing['tax_number'] ?? '')),
    ':pt_num'    => $payTermNumber,
    ':pt_type'   => $payTermType,
    ':credit'    => $creditLimit,
    ':opening'   => (float) ($input['opening_balance'] ?? $existing['opening_balance']),
    ':cg_id'     => $customerGroupId,
    ':addr1'     => trim((string) ($input['address_line_1'] ?? $existing['address_line_1'] ?? '')),
    ':addr2'     => trim((string) ($input['address_line_2'] ?? $existing['address_line_2'] ?? '')),
    ':city'      => trim((string) ($input['city'] ?? $existing['city'] ?? '')),
    ':state'     => trim((string) ($input['state'] ?? $existing['state'] ?? '')),
    ':country'   => trim((string) ($input['country'] ?? $existing['country'] ?? '')),
    ':zip'       => trim((string) ($input['zip_code'] ?? $existing['zip_code'] ?? '')),
    ':ship_addr' => $shippingAddress !== '' ? $shippingAddress : null,
    ':custom'    => json_encode($customFields, JSON_UNESCAPED_UNICODE),
    ':assigned'  => json_encode($assignedTo),
    ':id'        => $id,
    ':biz'       => $businessId,
]);

Response::json(['message' => 'Contact updated successfully.']);

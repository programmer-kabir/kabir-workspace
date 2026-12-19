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
$id         = (int) ($_GET['id'] ?? $input['id'] ?? 0);

$stmt = $pdo->prepare('SELECT * FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$existing = $stmt->fetch();

if (!$existing) {
    Response::error('Contact not found.', 404);
}

PermissionMiddleware::requirePermission($authUser, $existing['type'] === 'supplier' ? 'supplier.update' : 'customer.update');

$firstName = trim((string) ($input['first_name'] ?? $input['name'] ?? $existing['first_name']));
$fullName  = trim(implode(' ', array_filter([
    $input['prefix'] ?? $existing['prefix'] ?? '',
    $firstName,
    $input['middle_name'] ?? $existing['middle_name'] ?? '',
    $input['last_name'] ?? $existing['last_name'] ?? '',
])));
if ($fullName === '') {
    $fullName = $existing['name'];
}

$pdo->prepare(
    'UPDATE contacts SET
        supplier_business_name = :biz_name, prefix = :prefix, first_name = :fn, middle_name = :mn,
        last_name = :ln, name = :name, email = :email, mobile = :mobile, tax_number = :tax,
        pay_term_number = :pt_num, pay_term_type = :pt_type, credit_limit = :credit,
        opening_balance = :opening, customer_group_id = :cg_id,
        address_line_1 = :addr1, address_line_2 = :addr2, city = :city,
        state = :state, country = :country, zip_code = :zip, custom_fields_json = :custom
     WHERE id = :id'
)->execute([
    ':biz_name' => trim((string) ($input['supplier_business_name'] ?? $existing['supplier_business_name'] ?? '')),
    ':prefix'   => trim((string) ($input['prefix'] ?? $existing['prefix'] ?? '')),
    ':fn'       => $firstName,
    ':mn'       => trim((string) ($input['middle_name'] ?? $existing['middle_name'] ?? '')),
    ':ln'       => trim((string) ($input['last_name'] ?? $existing['last_name'] ?? '')),
    ':name'     => $fullName,
    ':email'    => trim((string) ($input['email'] ?? $existing['email'] ?? '')),
    ':mobile'   => trim((string) ($input['mobile'] ?? $existing['mobile'] ?? '')),
    ':tax'      => trim((string) ($input['tax_number'] ?? $existing['tax_number'] ?? '')),
    ':pt_num'   => isset($input['pay_term_number']) && $input['pay_term_number'] !== '' ? (int) $input['pay_term_number'] : null,
    ':pt_type'  => in_array($input['pay_term_type'] ?? '', ['days', 'months'], true) ? $input['pay_term_type'] : null,
    ':credit'   => isset($input['credit_limit']) && $input['credit_limit'] !== '' ? (float) $input['credit_limit'] : null,
    ':opening'  => (float) ($input['opening_balance'] ?? $existing['opening_balance']),
    ':cg_id'    => !empty($input['customer_group_id']) ? (int) $input['customer_group_id'] : null,
    ':addr1'    => trim((string) ($input['address_line_1'] ?? $existing['address_line_1'] ?? '')),
    ':addr2'    => trim((string) ($input['address_line_2'] ?? $existing['address_line_2'] ?? '')),
    ':city'     => trim((string) ($input['city'] ?? $existing['city'] ?? '')),
    ':state'    => trim((string) ($input['state'] ?? $existing['state'] ?? '')),
    ':country'  => trim((string) ($input['country'] ?? $existing['country'] ?? '')),
    ':zip'      => trim((string) ($input['zip_code'] ?? $existing['zip_code'] ?? '')),
    ':custom'   => json_encode((array) ($input['custom_fields'] ?? []), JSON_UNESCAPED_UNICODE),
    ':id'       => $id,
]);

Response::json(['message' => 'Contact updated successfully.']);

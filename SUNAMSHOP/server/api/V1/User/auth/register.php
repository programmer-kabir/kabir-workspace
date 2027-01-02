<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$input      = Response::requestJson();
$name       = trim((string) ($input['name'] ?? ''));
$rawPhone   = trim((string) ($input['phone'] ?? $input['mobile'] ?? ''));
$password   = (string) ($input['password'] ?? '');
$address    = trim((string) ($input['address'] ?? ''));
$email      = trim((string) ($input['email'] ?? ''));
$guestToken = trim((string) ($input['guest_token'] ?? ''));

// Normalize Bangladeshi phone number to 01XXXXXXXXX when possible
$digits = preg_replace('/\D+/', '', $rawPhone) ?? '';
if (str_starts_with($digits, '8801') && strlen($digits) === 13) {
    $phone = substr($digits, 2);
} elseif (str_starts_with($digits, '1') && strlen($digits) === 10) {
    $phone = '0' . $digits;
} else {
    $phone = $digits;
}

if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
    Response::error('Please enter your full name (2-120 characters).', 422);
}
if (!preg_match('/^01[3-9]\d{8}$/', $phone)) {
    Response::error('Please enter a valid 11-digit Bangladeshi mobile number (01XXXXXXXXX).', 422);
}
if (strlen($password) < 6) {
    Response::error('Password must be at least 6 characters long.', 422);
}
if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    Response::error('Please enter a valid email address.', 422);
}

$pdo = Database::connection();
InvestorService::enforceRateLimit($pdo, 'user_portal_register', 10, 600);

// Resolve active business
$bizStmt = $pdo->query('SELECT id FROM businesses WHERE is_active = 1 ORDER BY id ASC LIMIT 1');
$businessId = (int) ($bizStmt ? $bizStmt->fetchColumn() : 1);
if ($businessId <= 0) {
    $businessId = 1;
}

// Check duplicate phone / username / email
$dupStmt = $pdo->prepare(
    'SELECT id FROM users WHERE username = :u OR phone = :p OR (:e1 <> \'\' AND email = :e2) LIMIT 1'
);
$dupStmt->execute([':u' => $phone, ':p' => $phone, ':e1' => $email, ':e2' => $email]);
if ($dupStmt->fetch()) {
    Response::error('An account with this mobile number or email already exists. Please login.', 409);
}

// Split full name into first/last
$parts     = preg_split('/\s+/', $name, 2) ?: [$name];
$firstName = trim((string) ($parts[0] ?? $name));
$lastName  = trim((string) ($parts[1] ?? ''));
$hash      = password_hash($password, PASSWORD_DEFAULT);

try {
    $pdo->beginTransaction();

    $uIns = $pdo->prepare(
        'INSERT INTO users (business_id, first_name, last_name, username, phone, email, password, language, allow_login, is_active)
         VALUES (:biz, :fn, :ln, :un, :ph, :em, :pw, :lang, 1, 1)'
    );
    $uIns->execute([
        ':biz'  => $businessId,
        ':fn'   => $firstName,
        ':ln'   => $lastName !== '' ? $lastName : null,
        ':un'   => $phone,
        ':ph'   => $phone,
        ':em'   => $email !== '' ? $email : null,
        ':pw'   => $hash,
        ':lang' => 'bn',
    ]);
    $userId = (int) $pdo->lastInsertId();

    // Generate next customer contact code
    $maxStmt = $pdo->prepare('SELECT COALESCE(MAX(id), 0) + 1 FROM contacts WHERE business_id = :biz');
    $maxStmt->execute([':biz' => $businessId]);
    $nextSeq = (int) $maxStmt->fetchColumn();
    $contactCode = 'CO-' . str_pad((string) $nextSeq, 4, '0', STR_PAD_LEFT);

    $cIns = $pdo->prepare(
        "INSERT INTO contacts (business_id, user_id, type, contact_kind, contact_id, address_line_1, shipping_address, reward_credit_enabled, is_active, created_by)
         VALUES (:biz, :uid, 'customer', 'individual', :cid, :addr1, :addr2, 1, 1, :cb)"
    );
    $cIns->execute([
        ':biz'   => $businessId,
        ':uid'   => $userId,
        ':cid'   => $contactCode,
        ':addr1' => $address !== '' ? $address : null,
        ':addr2' => $address !== '' ? $address : null,
        ':cb'    => $userId,
    ]);
    $contactId = (int) $pdo->lastInsertId();

    // Auto-merge guest cart into new customer account when guest_token is present
    if ($guestToken !== '' && strlen($guestToken) >= 8 && strlen($guestToken) <= 64) {
        $hasCartTable = (bool) $pdo->query("SHOW TABLES LIKE 'user_carts'")->fetchColumn();
        if ($hasCartTable) {
            $gStmt = $pdo->prepare(
                'SELECT product_id, quantity FROM user_carts
                 WHERE business_id = :biz AND guest_token = :gt AND user_id IS NULL'
            );
            $gStmt->execute([':biz' => $businessId, ':gt' => $guestToken]);
            $gItems = $gStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
            if (!empty($gItems)) {
                $mStmt = $pdo->prepare(
                    'INSERT INTO user_carts (business_id, user_id, guest_token, product_id, quantity)
                     VALUES (:biz, :uid, NULL, :pid, :qty)
                     ON DUPLICATE KEY UPDATE quantity = quantity + VALUES(quantity), updated_at = NOW()'
                );
                foreach ($gItems as $gi) {
                    $mStmt->execute([
                        ':biz' => $businessId,
                        ':uid' => $userId,
                        ':pid' => (int) $gi['product_id'],
                        ':qty' => (float) $gi['quantity'],
                    ]);
                }
                $pdo->prepare('DELETE FROM user_carts WHERE business_id = :biz AND guest_token = :gt AND user_id IS NULL')
                    ->execute([':biz' => $businessId, ':gt' => $guestToken]);
            }
        }
    }

    // Issue user access token (matches login.php format for instant auto-login)
    $plainToken = bin2hex(random_bytes(32));
    $tokenHash  = hash('sha256', $plainToken);
    $ttlHours   = (int) Config::get('TOKEN_TTL_HOURS', '24');
    $expiresAt  = date('Y-m-d H:i:s', time() + ($ttlHours * 3600));

    $pdo->prepare(
        'INSERT INTO personal_access_tokens (user_id, token_hash, guard_scope, expires_at)
         VALUES (:uid, :hash, :scope, :exp)'
    )->execute([
        ':uid'   => $userId,
        ':hash'  => $tokenHash,
        ':scope' => 'user',
        ':exp'   => $expiresAt,
    ]);

    $pdo->commit();

    $user    = UserModel::findByLogin($phone);
    $context = UserModel::businessContext($businessId);

    Response::json([
        'token'                     => $plainToken,
        'expires_at'                => $expiresAt,
        'user'                      => $user ? UserModel::sanitize($user) : ['id' => $userId, 'first_name' => $firstName, 'last_name' => $lastName, 'phone' => $phone],
        'roles'                     => [],
        'contact_id'                => $contactId,
        'investor_id'               => null,
        'is_approved_investor'      => false,
        'investor_discount_percent' => 0.0,
        'business'                  => $context['business'],
        'message'                   => 'Account created successfully.',
    ], 201);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('User register error: ' . $e->getMessage());
    Response::error('Unable to create account right now. Please try again.', 500);
}

<?php

declare(strict_types=1);

$user = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($user, 'investor.manage');

if (strtoupper($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$pdo = Database::connection();
$adminId = (int) $user['id'];
$body = $_POST !== [] ? $_POST : Response::requestJson();

$investorId = (int) ($body['investor_id'] ?? 0);
$fullName = trim((string) ($body['full_name'] ?? ''));
$phone = InvestorService::normalizeBdPhone((string) ($body['phone'] ?? ''));
$address = trim((string) ($body['address'] ?? ''));
$guardianName = trim((string) ($body['guardian_name'] ?? ''));
$nidNumber = InvestorService::normalizeNidNumber((string) ($body['nid_number'] ?? ''));
$emailRaw = trim((string) ($body['email'] ?? ''));
$email = $emailRaw === '' ? null : $emailRaw;
$nomineeName = trim((string) ($body['nominee_name'] ?? ''));
$nomineeRelation = trim((string) ($body['nominee_relation'] ?? ''));
$nomineeNidPhone = trim((string) ($body['nominee_nid_phone'] ?? ''));
$newPassword = (string) ($body['password'] ?? '');

$paymentMethod = trim((string) ($body['payment_method'] ?? ''));
$bankName = trim((string) ($body['bank_name'] ?? ''));
$transactionId = trim((string) ($body['transaction_id'] ?? ''));

if ($investorId <= 0) {
    Response::error('Invalid investor ID.', 422);
}
if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
    Response::error('পূর্ণ নাম সঠিকভাবে লিখুন।', 422);
}
if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
    Response::error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 422);
}
if (mb_strlen($address) < 3 || mb_strlen($address) > 500) {
    Response::error('ঠিকানা লিখুন।', 422);
}
if ($nidNumber !== '' && preg_match('/^(?:\d{10}|\d{13}|\d{17})$/', $nidNumber) !== 1) {
    Response::error('এনআইডি নম্বর অবশ্যই ১০, ১৩ বা ১৭ ডিজিটের হতে হবে।', 422);
}
if ($email !== null && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
    Response::error('সঠিক ইমেইল ঠিকানা দিন অথবা খালি রাখুন।', 422);
}
if ($newPassword !== '' && strlen($newPassword) < 6) {
    Response::error('নতুন পাসওয়ার্ড দিলে কমপক্ষে ৬ অক্ষরের হতে হবে।', 422);
}
$allowedMethods = ['cash', 'bkash', 'nagad', 'bank_transfer', 'bank_deposit'];
if ($paymentMethod !== '' && !in_array($paymentMethod, $allowedMethods, true)) {
    Response::error('সঠিক পেমেন্ট মেথড নির্বাচন করুন।', 422);
}

$storedFiles = [];
$kycDir = InvestorService::kycDocsPath();

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        'SELECT i.*,
                u.first_name AS old_full_name, u.phone AS old_phone, u.email AS old_email, u.profile_photo AS investor_photo,
                k.nid_number AS old_nid_number, k.nid_front, k.nid_back,
                k.nominee_name AS old_nominee_name, k.nominee_relation AS old_nominee_relation, k.nominee_nid_phone AS old_nominee_nid_phone,
                lp.id AS payment_id, lp.payment_method AS old_payment_method, lp.bank_name AS old_bank_name,
                lp.transaction_id AS old_transaction_id, lp.slip_file AS old_slip_file
         FROM investors i
         LEFT JOIN users u ON u.id = i.user_id
         LEFT JOIN investor_kyc k ON k.investor_id = i.id
         LEFT JOIN investor_payments lp ON lp.id = (
             SELECT p2.id FROM investor_payments p2 WHERE p2.investor_id = i.id ORDER BY p2.id DESC LIMIT 1
         )
         WHERE i.id = :id FOR UPDATE'
    );
    $stmt->execute([':id' => $investorId]);
    $investor = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$investor) {
        $pdo->rollBack();
        Response::error('ইনভেস্টর পাওয়া যায়নি।', 404);
    }

    $kycPending = !empty($body['kyc_pending']) && $body['kyc_pending'] !== '0';
    if ($investor['status'] === 'approved' && !$kycPending && $nidNumber !== '') {
        if (mb_strlen($guardianName) < 2 || mb_strlen($nomineeName) < 2 || mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeNidPhone) < 6) {
            $pdo->rollBack();
            Response::error('অনুমোদিত ইনভেস্টরের পিতা/স্বামীর নাম, এনআইডি এবং নমিনি তথ্য খালি রাখা যাবে না।', 422);
        }
    }

    $dupMsg = InvestorService::findDuplicateIdentityMessage($pdo, $phone, $nidNumber, $investorId, $email ?? '');
    if ($dupMsg !== null) {
        $pdo->rollBack();
        Response::error($dupMsg, 409);
    }

    $photoFile = (string) ($investor['investor_photo'] ?? '');
    $nidFrontFile = (string) ($investor['nid_front'] ?? '');
    $nidBackFile = (string) ($investor['nid_back'] ?? '');
    $slipFile = (string) ($investor['old_slip_file'] ?? '');

    $photoUpdated = false;
    $nidFrontUpdated = false;
    $nidBackUpdated = false;
    $slipUpdated = false;

    if (!empty($_FILES['investor_photo']) && ($_FILES['investor_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $photoFile = InvestorService::sanitizeAndStoreImage($_FILES['investor_photo'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $photoFile;
        $photoUpdated = true;
    }
    if (!empty($_FILES['nid_front']) && ($_FILES['nid_front']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $nidFrontFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_front'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidFrontFile;
        $nidFrontUpdated = true;
    }
    if (!empty($_FILES['nid_back']) && ($_FILES['nid_back']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $nidBackFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_back'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidBackFile;
        $nidBackUpdated = true;
    }
    if (!empty($_FILES['payment_slip']) && ($_FILES['payment_slip']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $slipFile = InvestorService::sanitizeAndStoreImage($_FILES['payment_slip'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $slipFile;
        $slipUpdated = true;
    }

    $userId = !empty($investor['user_id'])
        ? (int) $investor['user_id']
        : InvestorService::ensureInvestorUser($pdo, [
            'full_name'     => $fullName,
            'phone'         => $phone,
            'email'         => $email ?? '',
            'profile_photo' => $photoFile,
        ]);

    $uSql = 'UPDATE users SET first_name = :fn, phone = :ph, email = :em, profile_photo = :photo';
    $uParams = [
        ':fn'    => $fullName,
        ':ph'    => $phone,
        ':em'    => $email,
        ':photo' => $photoFile !== '' ? $photoFile : null,
        ':uid'   => $userId,
    ];
    // Keep username in sync when username was the previous phone number
    $oldPhone = trim((string) ($investor['old_phone'] ?? ''));
    if ($phone !== '' && $oldPhone !== '' && $phone !== $oldPhone) {
        $uSql .= ', username = IF(username = :old_ph, :new_un, username)';
        $uParams[':old_ph'] = $oldPhone;
        $uParams[':new_un'] = $phone;
    }
    if ($newPassword !== '') {
        $uSql .= ', password = :pw';
        $uParams[':pw'] = password_hash($newPassword, PASSWORD_DEFAULT);
    }
    $pdo->prepare($uSql . ' WHERE id = :uid')->execute($uParams);

    // Keep linked customer contact address synchronized (personal fields live on users)
    $pdo->prepare(
        'UPDATE contacts
         SET address_line_1 = :addr
         WHERE user_id = :uid'
    )->execute([
        ':addr' => $address !== '' ? $address : null,
        ':uid'  => $userId,
    ]);
    UserModel::ensureCustomerAccess($pdo, $userId, [
        'business_id' => 1,
        'first_name'  => $fullName,
        'phone'       => $phone,
        'email'       => $email ?? '',
        'address'     => $address,
    ]);

    $pdo->prepare(
        'UPDATE investors SET user_id = :uid, address = :address, guardian_name = :guardian_name, updated_at = NOW() WHERE id = :id'
    )->execute([
        ':uid'           => $userId,
        ':address'       => $address,
        ':guardian_name' => $guardianName,
        ':id'            => $investorId,
    ]);

    $pdo->prepare(
        "INSERT INTO investor_kyc (
            investor_id, nid_number, nid_front, nid_back, nominee_name, nominee_relation, nominee_nid_phone
        ) VALUES (
            :iid, :nid1, :nf1, :nb1, :nn1, :nr1, :np1
        ) ON DUPLICATE KEY UPDATE
            nid_number = :nid2, nid_front = :nf2, nid_back = :nb2,
            nominee_name = :nn2, nominee_relation = :nr2, nominee_nid_phone = :np2"
    )->execute([
        ':iid'  => $investorId,
        ':nid1' => $nidNumber,
        ':nid2' => $nidNumber,
        ':nf1'  => $nidFrontFile,
        ':nf2'  => $nidFrontFile,
        ':nb1'  => $nidBackFile,
        ':nb2'  => $nidBackFile,
        ':nn1'  => $nomineeName,
        ':nn2'  => $nomineeName,
        ':nr1'  => $nomineeRelation,
        ':nr2'  => $nomineeRelation,
        ':np1'  => $nomineeNidPhone,
        ':np2'  => $nomineeNidPhone,
    ]);

    // Update payment info if payment exists (or create one if approved/payment details supplied)
    $finalPayMethod = $paymentMethod !== '' ? $paymentMethod : (string) ($investor['old_payment_method'] ?? 'cash');
    $finalBankName = $bankName !== '' ? $bankName : null;
    $finalTxId = $transactionId !== '' ? $transactionId : (string) ($investor['old_transaction_id'] ?? '');

    if (!empty($investor['payment_id'])) {
        if ($investor['status'] === 'approved' && trim($finalTxId) === '') {
            $pdo->rollBack();
            Response::error('অনুমোদিত ইনভেস্টরের ট্রানজেকশন আইডি খালি রাখা যাবে না।', 422);
        }
        if (trim($finalTxId) !== '') {
            $txDupStmt = $pdo->prepare(
                'SELECT id FROM investor_payments WHERE active_tx_id = UPPER(TRIM(:tx)) AND id != :pid LIMIT 1'
            );
            $txDupStmt->execute([':tx' => $finalTxId, ':pid' => (int) $investor['payment_id']]);
            if ($txDupStmt->fetchColumn()) {
                $pdo->rollBack();
                Response::error('এই ট্রানজেকশন আইডি ইতিমধ্যে অন্য একটি পেমেন্টে ব্যবহৃত হয়েছে।', 409);
            }
        }
        $pdo->prepare(
            "UPDATE investor_payments
             SET payment_method = :pm,
                 bank_name = :bn,
                 transaction_id = :tx,
                 slip_file = :sf
             WHERE id = :pid"
        )->execute([
            ':pm'  => $finalPayMethod,
            ':bn'  => $finalBankName,
            ':tx'  => $finalTxId,
            ':sf'  => $slipFile !== '' ? $slipFile : null,
            ':pid' => (int) $investor['payment_id'],
        ]);
    } elseif ($investor['status'] === 'approved' && ($paymentMethod !== '' || $transactionId !== '' || $bankName !== '' || $slipUpdated)) {
        $perSlot = (float) ($pdo->query('SELECT per_slot_amount FROM investor_settings WHERE id = 1')->fetchColumn() ?: 20000);
        if ($finalTxId === '') {
            $finalTxId = 'EDIT-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        }
        $pdo->prepare(
            "INSERT INTO investor_payments (
                investor_id, amount, payment_method, bank_name, transaction_id, slip_file,
                payment_status, verified_by, verified_at
            ) VALUES (
                :iid, :amt, :pm, :bn, :tx, :sf, 'verified', :vid, NOW()
            )"
        )->execute([
            ':iid' => $investorId,
            ':amt' => $perSlot,
            ':pm'  => $finalPayMethod,
            ':bn'  => $finalBankName,
            ':tx'  => $finalTxId,
            ':sf'  => $slipFile !== '' ? $slipFile : null,
            ':vid' => $adminId,
        ]);
    }

    // Build exact field-by-field diff for Audit History
    $comparePairs = [
        'Full Name'       => [(string) ($investor['old_full_name'] ?? ''), $fullName],
        'Phone'           => [(string) ($investor['old_phone'] ?? ''), $phone],
        'Email'           => [(string) ($investor['old_email'] ?? ''), (string) ($email ?? '')],
        'Address'         => [(string) ($investor['address'] ?? ''), $address],
        'Guardian Name'   => [(string) ($investor['guardian_name'] ?? ''), $guardianName],
        'NID Number'      => [(string) ($investor['old_nid_number'] ?? ''), $nidNumber],
        'Nominee Name'    => [(string) ($investor['old_nominee_name'] ?? ''), $nomineeName],
        'Nominee Relation'=> [(string) ($investor['old_nominee_relation'] ?? ''), $nomineeRelation],
        'Nominee Contact' => [(string) ($investor['old_nominee_nid_phone'] ?? ''), $nomineeNidPhone],
        'Payment Method'  => [(string) ($investor['old_payment_method'] ?? ''), $paymentMethod !== '' ? $finalPayMethod : (string) ($investor['old_payment_method'] ?? '')],
        'Bank / Account'  => [(string) ($investor['old_bank_name'] ?? ''), $bankName],
        'Transaction ID'  => [(string) ($investor['old_transaction_id'] ?? ''), $finalTxId],
    ];

    $changes = [];
    foreach ($comparePairs as $label => [$oldVal, $newVal]) {
        if (trim($oldVal) !== trim($newVal)) {
            $changes[$label] = [
                'old' => $oldVal !== '' ? $oldVal : '—',
                'new' => $newVal !== '' ? $newVal : '—',
            ];
        }
    }
    if ($photoUpdated) $changes['Investor Photo'] = ['old' => 'Previous', 'new' => 'Updated'];
    if ($nidFrontUpdated) $changes['NID Front'] = ['old' => 'Previous', 'new' => 'Updated'];
    if ($nidBackUpdated) $changes['NID Back'] = ['old' => 'Previous', 'new' => 'Updated'];
    if ($slipUpdated) $changes['Payment Slip'] = ['old' => 'Previous', 'new' => 'Updated'];
    if ($newPassword !== '') $changes['Portal Password'] = ['old' => '****', 'new' => 'Changed'];

    InvestorService::writeAuditLog($pdo, $adminId, 'admin_update_investor', $investorId, [
        'status'  => $investor['status'],
        'changes' => $changes,
    ]);

    $pdo->commit();

    Response::json([
        'investor_id' => $investorId,
        'message'     => "{$fullName}-এর তথ্য সফলভাবে আপডেট হয়েছে।",
    ]);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    InvestorService::cleanupFiles($storedFiles);
    if ($e instanceof PDOException && (string) $e->getCode() === '23000') {
        Response::error('এই মোবাইল নম্বর বা এনআইডি নম্বরটি ইতিমধ্যে অন্য একটি রেকর্ডে রয়েছে।', 409);
    }
    Response::error($e->getMessage(), 500);
}

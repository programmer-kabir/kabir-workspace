<?php

declare(strict_types=1);

InvestorService::requireMethod('POST');
InvestorService::verifyCsrfToken();

$pdo = null;
$storedFiles = [];

try {
    $pdo = Database::connection();
    InvestorService::enforceRateLimit($pdo, 'booking_submit', 8, 600);

    $fullName = trim((string) ($_POST['full_name'] ?? ''));
    $guardianName = trim((string) ($_POST['guardian_name'] ?? ''));
    $phone = InvestorService::normalizeBdPhone((string) ($_POST['phone'] ?? ''));
    $emailRaw = trim((string) ($_POST['email'] ?? ''));
    $email = $emailRaw === '' ? null : $emailRaw;
    $address = trim((string) ($_POST['address'] ?? ''));
    $nidNumber = InvestorService::normalizeNidNumber((string) ($_POST['nid_number'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');

    $nomineeName = trim((string) ($_POST['nominee_name'] ?? ''));
    $nomineeRelation = trim((string) ($_POST['nominee_relation'] ?? ''));
    $nomineeNidPhone = trim((string) ($_POST['nominee_nid_phone'] ?? ''));

    $paymentMethod = trim((string) ($_POST['payment_method'] ?? ''));
    $transactionId = trim((string) ($_POST['transaction_id'] ?? ''));
    $signatureData = (string) ($_POST['signature_data'] ?? '');
    $termsAccepted = ($_POST['terms_accepted'] ?? '') === '1' || ($_POST['terms_accepted'] ?? '') === 'true';

    $errors = [];

    if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
        $errors['full_name'] = 'পূর্ণ নাম ২ থেকে ১৫০ অক্ষরের মধ্যে হতে হবে।';
    }
    if (mb_strlen($guardianName) < 2 || mb_strlen($guardianName) > 150) {
        $errors['guardian_name'] = 'পিতা বা স্বামীর নাম সঠিকভাবে দিন।';
    }
    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
        $errors['phone'] = 'সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।';
    }
    if ($email !== null && (mb_strlen($email) > 120 || filter_var($email, FILTER_VALIDATE_EMAIL) === false)) {
        $errors['email'] = 'সঠিক ইমেইল ঠিকানা দিন অথবা খালি রাখুন।';
    }
    if (mb_strlen($address) < 5 || mb_strlen($address) > 500) {
        $errors['address'] = 'বর্তমান ঠিকানা বিস্তারিতভাবে লিখুন।';
    }
    if (preg_match('/^(?:\d{10}|\d{13}|\d{17})$/', $nidNumber) !== 1) {
        $errors['nid_number'] = 'এনআইডি নম্বর অবশ্যই ১০, ১৩ অথবা ১৭ ডিজিটের হতে হবে।';
    }
    if (strlen($password) < 8 || strlen($password) > 128) {
        $errors['password'] = 'পাসওয়ার্ড কমপক্ষে ৮ ক্যারেক্টারের হতে হবে।';
    }
    if (mb_strlen($nomineeName) < 2 || mb_strlen($nomineeName) > 150) {
        $errors['nominee_name'] = 'নমিনির নাম সঠিকভাবে দিন।';
    }
    if (mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeRelation) > 80) {
        $errors['nominee_relation'] = 'নমিনির সাথে সম্পর্ক উল্লেখ করুন।';
    }
    if (mb_strlen($nomineeNidPhone) < 6 || mb_strlen($nomineeNidPhone) > 40) {
        $errors['nominee_nid_phone'] = 'নমিনির মোবাইল অথবা এনআইডি নম্বর দিন।';
    }

    $allowedMethods = ['bank_transfer', 'bank_deposit', 'bkash', 'nagad'];
    if (!in_array($paymentMethod, $allowedMethods, true)) {
        $errors['payment_method'] = 'সঠিক পেমেন্ট মেথড নির্বাচন করুন।';
    }
    if (mb_strlen($transactionId) < 4 || mb_strlen($transactionId) > 100 || preg_match('/^[A-Za-z0-9\-_.\s]+$/', $transactionId) !== 1) {
        $errors['transaction_id'] = 'সঠিক ট্রানজেকশন আইডি বা ব্যাংক রেফারেন্স লিখুন।';
    }
    if (!str_starts_with($signatureData, 'data:image/png;base64,')) {
        $errors['signature_data'] = 'ডিজিটাল স্বাক্ষর প্রদান করুন।';
    }
    if (!$termsAccepted) {
        $errors['terms_accepted'] = 'চুক্তির শর্তাবলিতে সম্মতি দেওয়া আবশ্যক।';
    }
    if (empty($_FILES['nid_front']) || empty($_FILES['nid_back']) || empty($_FILES['payment_slip'])) {
        $errors['files'] = 'এনআইডি সামনের ছবি, পেছনের ছবি এবং পেমেন্ট স্লিপ আপলোড করা আবশ্যক।';
    }

    if ($errors !== []) {
        InvestorService::jsonError('অনুগ্রহ করে সকল তথ্য সঠিকভাবে পূরণ করুন।', 422, ['fields' => $errors]);
    }

    $pdo->beginTransaction();

    $state = InvestorService::lockAndSyncSlotState($pdo);
    $settings = $state['settings'];

    if ($settings['registration_status'] !== 'open') {
        $pdo->rollBack();
        InvestorService::jsonError('রেজিস্ট্রেশন বর্তমানে সাময়িকভাবে বন্ধ রয়েছে।', 403);
    }

    if ($state['available_slots'] <= 0) {
        $pdo->rollBack();
        InvestorService::jsonError('দুঃখিত, সকল ১০০টি স্লট ইতিমধ্যে বুকড হয়ে গেছে।', 409);
    }

    $existingStmt = $pdo->prepare(
        'SELECT i.id, k.nid_number, u.phone, i.status
         FROM investors i
         INNER JOIN users u ON u.id = i.user_id
         LEFT JOIN investor_kyc k ON k.investor_id = i.id
         WHERE u.phone = :phone OR k.nid_number = :nid'
    );
    $existingStmt->execute([':phone' => $phone, ':nid' => $nidNumber]);
    $existingRows = $existingStmt->fetchAll();

    foreach ($existingRows as $row) {
        if (in_array($row['status'], ['pending', 'approved'], true)) {
            $pdo->rollBack();
            InvestorService::jsonError('এই মোবাইল নম্বর বা এনআইডি দিয়ে ইতিমধ্যে একটি সক্রিয় স্লট বুক করা আছে।', 409);
        }
    }

    if ($existingRows !== []) {
        foreach ($existingRows as $row) {
            if ($row['phone'] !== $phone || $row['nid_number'] !== $nidNumber) {
                $pdo->rollBack();
                InvestorService::jsonError('এই মোবাইল নম্বর বা এনআইডি পূর্বের অন্য একটি রেকর্ডের সাথে যুক্ত। সঠিক তথ্য দিন অথবা অ্যাডমিনের সাথে যোগাযোগ করুন।', 409);
            }
        }
        $pdo->rollBack();
        InvestorService::jsonError(
            'আপনার পূর্বের একটি আবেদন রয়েছে। নতুন করে ফর্ম পূরণ না করে ইনভেস্টর পোর্টালে লগইন করে পুনরায় পেমেন্ট স্লিপ সাবমিট করুন।',
            409,
            ['code' => 'EXISTING_ACCOUNT_RESUBMIT']
        );
    }

    $uMatchParts = ['phone = :u_phone'];
    $uMatchParams = [':u_phone' => $phone];
    if (!empty($email)) {
        $uMatchParts[] = 'email = :u_email';
        $uMatchParams[':u_email'] = $email;
    }
    $uDupStmt = $pdo->prepare('SELECT id FROM users WHERE ' . implode(' OR ', $uMatchParts) . ' LIMIT 1');
    $uDupStmt->execute($uMatchParams);
    if ($uDupStmt->fetchColumn()) {
        $pdo->rollBack();
        InvestorService::jsonError(
            'এই মোবাইল নম্বর বা ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে লগইন করুন অথবা অ্যাডমিনের সাথে যোগাযোগ করুন।',
            409
        );
    }

    $txStmt = $pdo->prepare('SELECT id FROM investor_payments WHERE active_tx_id = UPPER(TRIM(:tx_id)) LIMIT 1');
    $txStmt->execute([':tx_id' => $transactionId]);
    if ($txStmt->fetch()) {
        $pdo->rollBack();
        InvestorService::jsonError('এই ট্রানজেকশন আইডি ইতিমধ্যে অন্য একটি আবেদনে ব্যবহৃত হয়েছে।', 409);
    }

    $kycDir = InvestorService::kycDocsPath();
    $sigDir = InvestorService::signaturesPath();
    try {
        $nidFrontFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_front'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidFrontFile;

        $nidBackFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_back'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidBackFile;

        $slipFile = InvestorService::sanitizeAndStoreImage($_FILES['payment_slip'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $slipFile;

        $signatureFile = InvestorService::sanitizeAndStoreSignaturePng($signatureData, $sigDir);
        $storedFiles[] = $sigDir . DIRECTORY_SEPARATOR . $signatureFile;
    } catch (RuntimeException $fileErr) {
        $pdo->rollBack();
        InvestorService::cleanupFiles($storedFiles);
        InvestorService::jsonError($fileErr->getMessage(), 422);
    }

    $perSlotAmount = (float) $settings['per_slot_amount'];

    $userId = InvestorService::ensureInvestorUser($pdo, [
        'full_name'     => $fullName,
        'phone'         => $phone,
        'email'         => $email ?? '',
        'password_hash' => password_hash($password, PASSWORD_DEFAULT),
        'allow_login'   => 1,
    ], false);

    $insertInvestor = $pdo->prepare(
        "INSERT INTO investors (
            user_id, guardian_name, address, source, status, expires_at
        ) VALUES (
            :user_id, :guardian_name, :address, 'website', 'pending', DATE_ADD(NOW(), INTERVAL 24 HOUR)
        )"
    );
    $insertInvestor->execute([
        ':user_id'       => $userId,
        ':guardian_name' => $guardianName,
        ':address'       => $address,
    ]);

    $investorId = (int) $pdo->lastInsertId();

    $insertKyc = $pdo->prepare(
        "INSERT INTO investor_kyc (
            investor_id, nid_number, nid_front, nid_back, signature_file,
            nominee_name, nominee_relation, nominee_nid_phone
        ) VALUES (
            :investor_id, :nid_number, :nid_front, :nid_back, :signature_file,
            :nominee_name, :nominee_relation, :nominee_nid_phone
        )"
    );
    $insertKyc->execute([
        ':investor_id'       => $investorId,
        ':nid_number'        => $nidNumber,
        ':nid_front'         => $nidFrontFile,
        ':nid_back'          => $nidBackFile,
        ':signature_file'    => $signatureFile,
        ':nominee_name'      => $nomineeName,
        ':nominee_relation'  => $nomineeRelation,
        ':nominee_nid_phone' => $nomineeNidPhone,
    ]);

    $insertPayment = $pdo->prepare(
        "INSERT INTO investor_payments (
            investor_id, amount, payment_method, transaction_id, slip_file, payment_status
        ) VALUES (
            :investor_id, :amount, :payment_method, :transaction_id, :slip_file, 'pending_verification'
        )"
    );
    $insertPayment->execute([
        ':investor_id'    => $investorId,
        ':amount'         => $perSlotAmount,
        ':payment_method' => $paymentMethod,
        ':transaction_id' => $transactionId,
        ':slip_file'      => $slipFile,
    ]);

    InvestorService::writeAuditLog($pdo, null, 'public_slot_booked', $investorId, [
        'payment_method' => $paymentMethod,
        'transaction_id' => strtoupper(trim($transactionId)),
    ]);

    $expStmt = $pdo->prepare('SELECT expires_at FROM investors WHERE id = :id LIMIT 1');
    $expStmt->execute([':id' => $investorId]);
    $expiresAt = (string) $expStmt->fetchColumn();

    $pdo->commit();

    InvestorService::initInvestorSession();
    session_regenerate_id(true);
    $_SESSION['investor_id'] = $investorId;

    InvestorService::jsonResponse([
        'ok'          => true,
        'message'     => 'আপনার আবেদন সফলভাবে জমা হয়েছে! আপনার স্লটটি ২৪ ঘণ্টার জন্য সংরক্ষিত রাখা হয়েছে।',
        'investor_id' => $investorId,
        'expires_at'  => $expiresAt,
    ], 201);
} catch (PDOException $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    InvestorService::cleanupFiles($storedFiles);
    if ((string) $e->getCode() === '23000') {
        InvestorService::jsonError('এই মোবাইল নম্বর, এনআইডি বা ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
    }
    error_log('Book slot PDO error: ' . $e->getMessage());
    InvestorService::jsonError('আবেদন জমা দেওয়া যায়নি।', 500);
} catch (Throwable $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    InvestorService::cleanupFiles($storedFiles);
    if ($e instanceof RuntimeException && (int) $e->getCode() === 409) {
        InvestorService::jsonError($e->getMessage(), 409);
    }
    error_log('Book slot error: ' . $e->getMessage());
    InvestorService::jsonError('আবেদন প্রক্রিয়াকরণে সমস্যা হয়েছে।', 500);
}

<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

$pdo = null;
$storedFiles = [];

/**
 * Deletes any files saved during a failed booking attempt to prevent orphan storage bloat.
 */
function cleanup_stored_files(array $paths): void
{
    foreach ($paths as $path) {
        if (is_string($path) && is_file($path)) {
            @unlink($path);
        }
    }
}

try {
    $pdo = get_db();
    enforce_rate_limit($pdo, 'booking_submit', 8, 600);

    // 1. Collect & strictly validate all form fields before acquiring DB lock
    $fullName = trim((string) ($_POST['full_name'] ?? ''));
    $guardianName = trim((string) ($_POST['guardian_name'] ?? ''));
    $phone = preg_replace('/\s+/', '', trim((string) ($_POST['phone'] ?? '')));
    $emailRaw = trim((string) ($_POST['email'] ?? ''));
    $email = $emailRaw === '' ? null : $emailRaw;
    $address = trim((string) ($_POST['address'] ?? ''));
    $nidNumber = preg_replace('/\s+/', '', trim((string) ($_POST['nid_number'] ?? '')));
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
        json_error('অনুগ্রহ করে সকল তথ্য সঠিকভাবে পূরণ করুন।', 422, ['fields' => $errors]);
    }

    // 2. Transactional slot lock & business rule checks
    $pdo->beginTransaction();

    $state = lock_and_sync_slot_state($pdo);
    $settings = $state['settings'];

    if ($settings['registration_status'] !== 'open') {
        $pdo->rollBack();
        json_error('রেজিস্ট্রেশন বর্তমানে সাময়িকভাবে বন্ধ রয়েছে।', 403);
    }

    if ($state['available_slots'] <= 0) {
        $pdo->rollBack();
        json_error('দুঃখিত, সকল ১০০টি স্লট ইতিমধ্যে বুকড হয়ে গেছে।', 409);
    }

    // Check 1 NID = 1 Slot & prevent conflicting phone/NID identity across accounts
    $existingStmt = $pdo->prepare(
        'SELECT id, nid_number, phone, status FROM investors WHERE phone = :phone OR nid_number = :nid'
    );
    $existingStmt->execute([':phone' => $phone, ':nid' => $nidNumber]);
    $existingRows = $existingStmt->fetchAll();

    foreach ($existingRows as $row) {
        if (in_array($row['status'], ['pending', 'approved'], true)) {
            $pdo->rollBack();
            json_error('এই মোবাইল নম্বর বা এনআইডি দিয়ে ইতিমধ্যে একটি সক্রিয় স্লট বুক করা আছে।', 409);
        }
    }

    if ($existingRows !== []) {
        foreach ($existingRows as $row) {
            if ($row['phone'] !== $phone || $row['nid_number'] !== $nidNumber) {
                $pdo->rollBack();
                json_error('এই মোবাইল নম্বর বা এনআইডি পূর্বের অন্য একটি রেকর্ডের সাথে যুক্ত। সঠিক তথ্য দিন অথবা সাপোর্টে যোগাযোগ করুন।', 409);
            }
        }
        $pdo->rollBack();
        json_error(
            'আপনার পূর্বের একটি আবেদন রয়েছে। নতুন করে ফর্ম পূরণ না করে ইনভেস্টর পোর্টালে লগইন করে পুনরায় পেমেন্ট স্লিপ সাবমিট করুন।',
            409,
            ['code' => 'EXISTING_ACCOUNT_RESUBMIT']
        );
    }

    // Check duplicate active/verified transaction_id (case-insensitive via active_tx_id)
    $txStmt = $pdo->prepare(
        'SELECT id FROM payments WHERE active_tx_id = UPPER(TRIM(:tx_id)) LIMIT 1'
    );
    $txStmt->execute([':tx_id' => $transactionId]);
    if ($txStmt->fetch()) {
        $pdo->rollBack();
        json_error('এই ট্রানজেকশন আইডি ইতিমধ্যে অন্য একটি আবেদনে ব্যবহৃত হয়েছে।', 409);
    }

    // 3. Sanitize & store uploaded KYC images and Canvas PNG signature outside web root
    try {
        $nidFrontFile = sanitize_and_store_image($_FILES['nid_front'], KYC_DOCS_PATH);
        $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $nidFrontFile;

        $nidBackFile = sanitize_and_store_image($_FILES['nid_back'], KYC_DOCS_PATH);
        $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $nidBackFile;

        $slipFile = sanitize_and_store_image($_FILES['payment_slip'], KYC_DOCS_PATH);
        $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $slipFile;

        $signatureFile = sanitize_and_store_signature_png($signatureData, SIGNATURES_PATH);
        $storedFiles[] = SIGNATURES_PATH . DIRECTORY_SEPARATOR . $signatureFile;
    } catch (RuntimeException $fileErr) {
        $pdo->rollBack();
        cleanup_stored_files($storedFiles);
        json_error($fileErr->getMessage(), 422);
    }

    // 4. Insert investor & payment records (server enforces per_slot_amount & 24h expiry)
    $ip = get_client_ip();
    $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    $perSlotAmount = (float) $settings['per_slot_amount'];

    $insertInvestor = $pdo->prepare(
        "INSERT INTO investors (
            full_name, guardian_name, phone, email, address, nid_number,
            nid_front, nid_back, nominee_name, nominee_relation, nominee_nid_phone,
            signature_file, ip_address, password_hash, status, expires_at
        ) VALUES (
            :full_name, :guardian_name, :phone, :email, :address, :nid_number,
            :nid_front, :nid_back, :nominee_name, :nominee_relation, :nominee_nid_phone,
            :signature_file, :ip_address, :password_hash, 'pending', DATE_ADD(NOW(), INTERVAL 24 HOUR)
        )"
    );
    $insertInvestor->execute([
        ':full_name'         => $fullName,
        ':guardian_name'     => $guardianName,
        ':phone'             => $phone,
        ':email'             => $email,
        ':address'           => $address,
        ':nid_number'        => $nidNumber,
        ':nid_front'         => $nidFrontFile,
        ':nid_back'          => $nidBackFile,
        ':nominee_name'      => $nomineeName,
        ':nominee_relation'  => $nomineeRelation,
        ':nominee_nid_phone' => $nomineeNidPhone,
        ':signature_file'    => $signatureFile,
        ':ip_address'        => $ip,
        ':password_hash'     => $passwordHash,
    ]);

    $investorId = (int) $pdo->lastInsertId();

    $insertPayment = $pdo->prepare(
        "INSERT INTO payments (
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

    write_audit_log($pdo, null, 'public_slot_booked', $investorId, [
        'payment_method' => $paymentMethod,
        'transaction_id' => strtoupper(trim($transactionId)),
    ]);

    $expStmt = $pdo->prepare('SELECT expires_at FROM investors WHERE id = :id LIMIT 1');
    $expStmt->execute([':id' => $investorId]);
    $expiresAt = (string) $expStmt->fetchColumn();

    $pdo->commit();

    // Sign investor into session immediately so they can view live countdown on /dashboard
    init_secure_session();
    session_regenerate_id(true);
    unset($_SESSION['admin_id']);
    $_SESSION['investor_id'] = $investorId;

    json_response([
        'ok'          => true,
        'message'     => 'আপনার আবেদন সফলভাবে জমা হয়েছে! আপনার স্লটটি ২৪ ঘণ্টার জন্য সংরক্ষিত রাখা হয়েছে।',
        'investor_id' => $investorId,
        'expires_at'  => $expiresAt,
    ], 201);
} catch (PDOException $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    cleanup_stored_files($storedFiles);

    // Handle race-condition UNIQUE constraint violation gracefully
    if ((string) $e->getCode() === '23000') {
        json_error('দুঃখিত, এই এনআইডি, মোবাইল নম্বর অথবা ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
    }

    error_log('Booking PDO error: ' . $e->getMessage());
    json_error('সার্ভার ত্রুটির কারণে আবেদন সম্পন্ন করা যায়নি। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।', 500);
} catch (Throwable $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    cleanup_stored_files($storedFiles);
    error_log('Booking error: ' . $e->getMessage());
    json_error('আবেদন প্রক্রিয়াকরণে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
}

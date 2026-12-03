<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';
require_once dirname(__DIR__, 3) . '/includes/mailer.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

$pdo = null;
$storedFiles = [];

function cleanup_offline_files(array $paths): void
{
    foreach ($paths as $path) {
        if (is_string($path) && is_file($path)) {
            @unlink($path);
        }
    }
}

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, true);
    $adminId = (int) $admin['id'];

    $fullName = trim((string) ($_POST['full_name'] ?? ''));
    $guardianName = trim((string) ($_POST['guardian_name'] ?? ''));
    $phone = normalize_bd_phone((string) ($_POST['phone'] ?? ''));
    $emailRaw = trim((string) ($_POST['email'] ?? ''));
    $email = $emailRaw === '' ? null : $emailRaw;
    $address = trim((string) ($_POST['address'] ?? ''));
    $nidNumber = normalize_nid_number((string) ($_POST['nid_number'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');

    $nomineeName = trim((string) ($_POST['nominee_name'] ?? ''));
    $nomineeRelation = trim((string) ($_POST['nominee_relation'] ?? ''));
    $nomineeNidPhone = trim((string) ($_POST['nominee_nid_phone'] ?? ''));

    $paymentMethod = trim((string) ($_POST['payment_method'] ?? 'cash'));
    $transactionId = trim((string) ($_POST['transaction_id'] ?? ''));

    if (mb_strlen($fullName) < 2 || mb_strlen($guardianName) < 2) {
        json_error('পূর্ণ নাম ও পিতা/স্বামীর নাম দিন।', 422);
    }
    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
        json_error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 422);
    }
    if ($email !== null && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        json_error('সঠিক ইমেইল ঠিকানা দিন অথবা খালি রাখুন।', 422);
    }
    if (mb_strlen($address) < 5) {
        json_error('বর্তমান ঠিকানা লিখুন।', 422);
    }
    if (preg_match('/^(?:\d{10}|\d{13}|\d{17})$/', $nidNumber) !== 1) {
        json_error('এনআইডি নম্বর অবশ্যই ১০, ১৩ বা ১৭ ডিজিটের হতে হবে।', 422);
    }
    if (mb_strlen($nomineeName) < 2 || mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeNidPhone) < 6) {
        json_error('নমিনির নাম, সম্পর্ক ও মোবাইল/NID সঠিকভাবে দিন।', 422);
    }

    $allowedMethods = ['cash', 'bank_transfer', 'bank_deposit', 'bkash', 'nagad'];
    if (!in_array($paymentMethod, $allowedMethods, true)) {
        json_error('সঠিক পেমেন্ট মেথড নির্বাচন করুন।', 422);
    }

    if ($transactionId === '') {
        $transactionId = 'OFFLINE-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
    }

    if ($password === '') {
        $password = '123456';
    } elseif (strlen($password) < 6) {
        json_error('পাসওয়ার্ড দিলে কমপক্ষে ৬ ক্যারেক্টারের হতে হবে।', 422);
    }

    $pdo->beginTransaction();
    $state = lock_and_sync_slot_state($pdo);

    if ($state['available_slots'] <= 0) {
        $pdo->rollBack();
        json_error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে।', 409);
    }

    assert_unique_investor_identity($pdo, $phone, $nidNumber);

    $txStmt = $pdo->prepare('SELECT id FROM payments WHERE active_tx_id = UPPER(TRIM(:tx)) LIMIT 1');
    $txStmt->execute([':tx' => $transactionId]);
    if ($txStmt->fetch()) {
        $pdo->rollBack();
        json_error('এই ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
    }

    try {
        $nidFrontFile = '';
        if (!empty($_FILES['nid_front']) && ($_FILES['nid_front']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidFrontFile = sanitize_and_store_image($_FILES['nid_front'], KYC_DOCS_PATH);
            $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $nidFrontFile;
        }

        $nidBackFile = '';
        if (!empty($_FILES['nid_back']) && ($_FILES['nid_back']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidBackFile = sanitize_and_store_image($_FILES['nid_back'], KYC_DOCS_PATH);
            $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $nidBackFile;
        }

        $investorPhotoFile = '';
        if (!empty($_FILES['investor_photo']) && ($_FILES['investor_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $investorPhotoFile = sanitize_and_store_image($_FILES['investor_photo'], KYC_DOCS_PATH);
            $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $investorPhotoFile;
        }

        $slipFile = null;
        if (!empty($_FILES['payment_slip']) && ($_FILES['payment_slip']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $slipFile = sanitize_and_store_image($_FILES['payment_slip'], KYC_DOCS_PATH);
            $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $slipFile;
        }
    } catch (RuntimeException $fileErr) {
        $pdo->rollBack();
        cleanup_offline_files($storedFiles);
        json_error($fileErr->getMessage(), 422);
    }

    $slotNumber = allocate_next_slot_number($pdo, $state['total_slots']);
    $slotCode = format_slot_code($slotNumber);
    $verificationHash = bin2hex(random_bytes(32));
    $perSlotAmount = (float) $state['settings']['per_slot_amount'];

    $insertInv = $pdo->prepare(
        "INSERT INTO investors (
            slot_number, slot_code, full_name, guardian_name, phone, email, address,
            source, added_by_admin_id, nid_number,
            nid_front, nid_back, investor_photo, nominee_name, nominee_relation, nominee_nid_phone,
            signature_file, verification_hash, ip_address, password_hash, status,
            approved_by, expires_at, approved_at
        ) VALUES (
            :slot_number, :slot_code, :full_name, :guardian_name, :phone, :email, :address,
            'admin', :added_by, :nid_number,
            :nid_front, :nid_back, :investor_photo, :nominee_name, :nominee_relation, :nominee_nid_phone,
            '', :verification_hash, :ip_address, :password_hash, 'approved',
            :approved_by, NOW(), NOW()
        )"
    );
    $insertInv->execute([
        ':slot_number'       => $slotNumber,
        ':slot_code'         => $slotCode,
        ':full_name'         => $fullName,
        ':guardian_name'     => $guardianName,
        ':phone'             => $phone,
        ':email'             => $email,
        ':address'           => $address,
        ':added_by'          => $adminId,
        ':nid_number'        => $nidNumber,
        ':nid_front'         => $nidFrontFile,
        ':nid_back'          => $nidBackFile,
        ':investor_photo'    => $investorPhotoFile,
        ':nominee_name'      => $nomineeName,
        ':nominee_relation'  => $nomineeRelation,
        ':nominee_nid_phone' => $nomineeNidPhone,
        ':verification_hash' => $verificationHash,
        ':ip_address'        => get_client_ip(),
        ':password_hash'     => password_hash($password, PASSWORD_DEFAULT),
        ':approved_by'       => $adminId,
    ]);

    $investorId = (int) $pdo->lastInsertId();

    $insertPay = $pdo->prepare(
        "INSERT INTO payments (
            investor_id, amount, payment_method, transaction_id, slip_file,
            payment_status, verified_by, verified_at
        ) VALUES (
            :investor_id, :amount, :payment_method, :transaction_id, :slip_file,
            'verified', :verified_by, NOW()
        )"
    );
    $insertPay->execute([
        ':investor_id'    => $investorId,
        ':amount'         => $perSlotAmount,
        ':payment_method' => $paymentMethod,
        ':transaction_id' => $transactionId,
        ':slip_file'      => $slipFile,
        ':verified_by'    => $adminId,
    ]);

    write_audit_log($pdo, $adminId, 'admin_offline_entry', $investorId, [
        'slot_code'      => $slotCode,
        'payment_method' => $paymentMethod,
        'transaction_id' => $transactionId,
    ]);

    $pdo->commit();

    notify_investor_decision(
        ['full_name' => $fullName, 'phone' => $phone, 'email' => $email ?? ''],
        'approved',
        ['slot_code' => $slotCode]
    );

    json_response([
        'ok'             => true,
        'investor_id'    => $investorId,
        'slot_code'      => $slotCode,
        'transaction_id' => $transactionId,
        'message'        => "অফলাইন ইনভেস্টর সফলভাবে যুক্ত হয়েছে! স্লট আইডি: {$slotCode}",
    ], 201);
} catch (PDOException $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    cleanup_offline_files($storedFiles);
    if ((string) $e->getCode() === '23000') {
        json_error('এই মোবাইল নম্বর, এনআইডি অথবা ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
    }
    error_log('Admin offline_entry PDO error: ' . $e->getMessage());
    json_error('অফলাইন এন্ট্রি সংরক্ষণ করা যায়নি।', 500);
} catch (Throwable $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    cleanup_offline_files($storedFiles);
    error_log('Admin offline_entry error: ' . $e->getMessage());
    json_error('অফলাইন এন্ট্রি সংরক্ষণ করা যায়নি।', 500);
}

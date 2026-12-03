<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';
require_once dirname(__DIR__, 3) . '/includes/mailer.php';
require_once dirname(__DIR__, 3) . '/includes/documents.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

$pdo = null;
$storedFiles = [];

function cleanup_confirm_files(array $paths): void
{
    foreach ($paths as $path) {
        if (is_string($path) && is_file($path)) {
            @unlink($path);
        }
    }
}

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, true); // Super Admin only
    $adminId = (int) $admin['id'];

    // Support both multipart/form-data (with optional files) and JSON payloads
    $body = $_POST;
    if ($body === []) {
        $raw = file_get_contents('php://input');
        $decoded = json_decode($raw ?: '', true);
        if (is_array($decoded)) {
            $body = $decoded;
        }
    }

    $investorId = (int) ($body['investor_id'] ?? 0);
    $fullName = trim((string) ($body['full_name'] ?? ''));
    $guardianName = trim((string) ($body['guardian_name'] ?? ''));
    $phone = normalize_bd_phone((string) ($body['phone'] ?? ''));
    $nidNumber = normalize_nid_number((string) ($body['nid_number'] ?? ''));
    $emailRaw = trim((string) ($body['email'] ?? ''));
    $email = $emailRaw === '' ? null : $emailRaw;
    $passwordInput = (string) ($body['password'] ?? '');
    $address = trim((string) ($body['address'] ?? ''));

    $nomineeName = trim((string) ($body['nominee_name'] ?? ''));
    $nomineeRelation = trim((string) ($body['nominee_relation'] ?? ''));
    $nomineeNidPhone = trim((string) ($body['nominee_nid_phone'] ?? ''));

    $paymentMethod = trim((string) ($body['payment_method'] ?? 'cash'));
    $transactionId = trim((string) ($body['transaction_id'] ?? ''));
    $leadNote = trim((string) ($body['lead_note'] ?? ''));

    if ($investorId <= 0) {
        json_error('Invalid investor ID.', 422);
    }
    if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
        json_error('পূর্ণ নাম সঠিকভাবে লিখুন।', 422);
    }
    if (mb_strlen($guardianName) < 2 || mb_strlen($guardianName) > 150) {
        json_error('পিতা বা স্বামীর নাম দেওয়া আবশ্যক।', 422);
    }
    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
        json_error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 422);
    }
    if (preg_match('/^(?:\d{10}|\d{13}|\d{17})$/', $nidNumber) !== 1) {
        json_error('এনআইডি নম্বর অবশ্যই ১০, ১৩ বা ১৭ ডিজিটের হতে হবে।', 422);
    }
    if ($email !== null && (mb_strlen($email) > 120 || filter_var($email, FILTER_VALIDATE_EMAIL) === false)) {
        json_error('সঠিক ইমেইল ঠিকানা দিন অথবা খালি রাখুন।', 422);
    }
    if ($passwordInput !== '' && (strlen($passwordInput) < 6 || strlen($passwordInput) > 128)) {
        json_error('পাসওয়ার্ড দিলে কমপক্ষে ৬ ক্যারেক্টারের হতে হবে (অথবা খালি রাখলে অটো তৈরি হবে)।', 422);
    }
    if (mb_strlen($address) < 3 || mb_strlen($address) > 500) {
        json_error('বর্তমান ঠিকানা দেওয়া আবশ্যক।', 422);
    }
    if (mb_strlen($nomineeName) < 2 || mb_strlen($nomineeName) > 150) {
        json_error('নমিনির নাম দেওয়া আবশ্যক।', 422);
    }
    if (mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeRelation) > 80) {
        json_error('নমিনির সাথে সম্পর্ক উল্লেখ করা আবশ্যক।', 422);
    }
    if (mb_strlen($nomineeNidPhone) < 6 || mb_strlen($nomineeNidPhone) > 40) {
        json_error('নমিনির মোবাইল নম্বর অথবা NID দেওয়া আবশ্যক।', 422);
    }

    $allowedMethods = ['cash', 'bkash', 'nagad', 'bank_transfer', 'bank_deposit'];
    if (!in_array($paymentMethod, $allowedMethods, true)) {
        json_error('সঠিক পেমেন্ট মেথড নির্বাচন করুন।', 422);
    }

    if ($transactionId === '') {
        $transactionId = 'CONF-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
    }

    $pdo->beginTransaction();
    $state = lock_and_sync_slot_state($pdo);

    $invStmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
    $invStmt->execute([':id' => $investorId]);
    $investor = $invStmt->fetch();

    if (!$investor) {
        $pdo->rollBack();
        json_error('আবেদনকারীকে পাওয়া যায়নি।', 404);
    }

    if ($investor['status'] === 'approved') {
        $pdo->rollBack();
        json_error('এই ইনভেস্টর ইতিমধ্যে Approved (' . $investor['slot_code'] . ') রয়েছেন।', 409);
    }

    $wasPending = ($investor['status'] === 'pending');
    if ($wasPending && $state['approved_slots'] >= $state['total_slots']) {
        $pdo->rollBack();
        json_error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে।', 409);
    }
    if (!$wasPending && $state['available_slots'] <= 0) {
        $pdo->rollBack();
        json_error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে।', 409);
    }

    // Strict uniqueness: phone and NID must never belong to any other record across all statuses
    assert_unique_investor_identity($pdo, $phone, $nidNumber, $investorId);

    $txCheck = $pdo->prepare('SELECT id FROM payments WHERE active_tx_id = UPPER(TRIM(:tx)) LIMIT 1');
    $txCheck->execute([':tx' => $transactionId]);
    if ($txCheck->fetch()) {
        $pdo->rollBack();
        json_error('এই ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
    }

    // Optional KYC / Slip image uploads (last row)
    try {
        $nidFrontFile = (string) $investor['nid_front'];
        if (!empty($_FILES['nid_front']) && ($_FILES['nid_front']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidFrontFile = sanitize_and_store_image($_FILES['nid_front'], KYC_DOCS_PATH);
            $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $nidFrontFile;
        }

        $nidBackFile = (string) $investor['nid_back'];
        if (!empty($_FILES['nid_back']) && ($_FILES['nid_back']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidBackFile = sanitize_and_store_image($_FILES['nid_back'], KYC_DOCS_PATH);
            $storedFiles[] = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $nidBackFile;
        }

        $investorPhotoFile = (string) ($investor['investor_photo'] ?? '');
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
        cleanup_confirm_files($storedFiles);
        json_error($fileErr->getMessage(), 422);
    }

    $slotNumber = allocate_next_slot_number($pdo, $state['total_slots']);
    $slotCode = format_slot_code($slotNumber);
    $verificationHash = bin2hex(random_bytes(32));
    $perSlotAmount = (float) $state['settings']['per_slot_amount'];

    $issuedPin = null;
    $passwordHash = (string) $investor['password_hash'];
    if ($passwordInput !== '') {
        $issuedPin = $passwordInput;
        $passwordHash = password_hash($passwordInput, PASSWORD_DEFAULT);
    } elseif ($passwordHash === '') {
        $issuedPin = '123456';
        $passwordHash = password_hash($issuedPin, PASSWORD_DEFAULT);
    }

    $upd = $pdo->prepare(
        "UPDATE investors
         SET status = 'approved',
             slot_number = :slot_number,
             slot_code = :slot_code,
             verification_hash = :verification_hash,
             full_name = :full_name,
             guardian_name = :guardian_name,
             phone = :phone,
             email = :email,
             address = :address,
             nid_number = :nid_number,
             nid_front = :nid_front,
             nid_back = :nid_back,
             investor_photo = :investor_photo,
             nominee_name = :nominee_name,
             nominee_relation = :nominee_relation,
             nominee_nid_phone = :nominee_nid_phone,
             lead_note = :lead_note,
             password_hash = :password_hash,
             approved_by = :approved_by,
             approved_at = NOW(),
             reject_reason = NULL,
             rejected_at = NULL,
             updated_at = NOW()
         WHERE id = :id"
    );
    $upd->execute([
        ':slot_number'       => $slotNumber,
        ':slot_code'         => $slotCode,
        ':verification_hash' => $verificationHash,
        ':full_name'         => $fullName,
        ':guardian_name'     => $guardianName,
        ':phone'             => $phone,
        ':email'             => $email,
        ':address'           => $address,
        ':nid_number'        => $nidNumber,
        ':nid_front'         => $nidFrontFile,
        ':nid_back'          => $nidBackFile,
        ':investor_photo'    => $investorPhotoFile,
        ':nominee_name'      => $nomineeName,
        ':nominee_relation'  => $nomineeRelation,
        ':nominee_nid_phone' => $nomineeNidPhone,
        ':lead_note'         => $leadNote !== '' ? $leadNote : $investor['lead_note'],
        ':password_hash'     => $passwordHash,
        ':approved_by'       => $adminId,
        ':id'                => $investorId,
    ]);

    $payIns = $pdo->prepare(
        "INSERT INTO payments (
            investor_id, amount, payment_method, transaction_id, slip_file,
            payment_status, verified_by, verified_at
        ) VALUES (
            :investor_id, :amount, :payment_method, :transaction_id, :slip_file,
            'verified', :verified_by, NOW()
        )"
    );
    $payIns->execute([
        ':investor_id'    => $investorId,
        ':amount'         => $perSlotAmount,
        ':payment_method' => $paymentMethod,
        ':transaction_id' => $transactionId,
        ':slip_file'      => $slipFile,
        ':verified_by'    => $adminId,
    ]);

    complete_pending_callbacks_on_resolution($pdo, $investorId);

    write_audit_log($pdo, $adminId, 'admin_confirm_lead', $investorId, [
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
    $verifyUrl = build_verify_url($slotCode, $verificationHash);

    json_response([
        'ok'             => true,
        'slot_code'      => $slotCode,
        'access_pin'     => $issuedPin,
        'verify_url'     => $verifyUrl,
        'investor_name'  => $fullName,
        'investor_phone' => $phone,
        'message'        => "ইনভেস্টর কনফার্ম হয়েছে! স্লট আইডি: {$slotCode} এবং QR কোড এখন ওয়েবসাইটে সক্রিয়।",
    ]);
} catch (PDOException $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    cleanup_confirm_files($storedFiles);
    if ((string) $e->getCode() === '23000') {
        json_error('এই মোবাইল নম্বর, এনআইডি অথবা ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
    }
    error_log('Admin confirm_lead PDO error: ' . $e->getMessage());
    json_error('কনফার্ম করতে সমস্যা হয়েছে।', 500);
} catch (Throwable $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    cleanup_confirm_files($storedFiles);
    error_log('Admin confirm_lead error: ' . $e->getMessage());
    json_error('কনফার্ম করতে সমস্যা হয়েছে।', 500);
}

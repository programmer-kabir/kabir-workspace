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

$action = strtolower(trim((string) ($body['action'] ?? 'approve_pending')));
$investorId = (int) ($body['investor_id'] ?? 0);

if ($investorId <= 0) {
    Response::error('Invalid investor ID.', 422);
}

$storedFiles = [];
$kycDir = InvestorService::kycDocsPath();

try {
    $pdo->beginTransaction();

    if ($action === 'delete') {
        $invStmt = $pdo->prepare('SELECT id, status, full_name FROM investors WHERE id = :id FOR UPDATE');
        $invStmt->execute([':id' => $investorId]);
        $investor = $invStmt->fetch();

        if (!$investor) {
            $pdo->rollBack();
            Response::error('ইনভেস্টর পাওয়া যায়নি।', 404);
        }
        if ($investor['status'] === 'approved') {
            $pdo->rollBack();
            Response::error('অনুমোদিত (Approved) স্লট সরাসরি ডিলিট করা যাবে না।', 409);
        }

        $pdo->prepare('DELETE FROM investors WHERE id = :id')->execute([':id' => $investorId]);
        InvestorService::writeAuditLog($pdo, $adminId, 'admin_delete_investor', null, [
            'deleted_id' => $investorId,
            'full_name'  => $investor['full_name'],
        ]);
        $pdo->commit();

        Response::json(['message' => 'রেকর্ডটি সফলভাবে ডিলিট হয়েছে।']);
    }

    if ($action === 'reject') {
        $rejectReason = trim((string) ($body['reject_reason'] ?? ''));
        $refundNote = trim((string) ($body['refund_note'] ?? ''));
        if (mb_strlen($rejectReason) < 3) {
            $pdo->rollBack();
            Response::error('বাতিলের সুনির্দিষ্ট কারণ (কমপক্ষে ৩ অক্ষর) লিখুন।', 422);
        }

        InvestorService::lockAndSyncSlotState($pdo);
        $invStmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
        $invStmt->execute([':id' => $investorId]);
        $investor = $invStmt->fetch();

        if (!$investor) {
            $pdo->rollBack();
            Response::error('ইনভেস্টর পাওয়া যায়নি।', 404);
        }
        if (!in_array($investor['status'], ['lead', 'pending'], true)) {
            $pdo->rollBack();
            Response::error('শুধুমাত্র Waitlist/Lead অথবা Pending আবেদনই Reject করা যাবে।', 409);
        }

        $pdo->prepare(
            "UPDATE investors
             SET status = 'rejected',
                 reject_reason = :reason,
                 rejected_at = NOW(),
                 updated_at = NOW()
             WHERE id = :id"
        )->execute([':reason' => $rejectReason, ':id' => $investorId]);

        $payStatus = $refundNote !== '' ? 'refunded' : 'rejected';
        $pdo->prepare(
            "UPDATE investor_payments
             SET payment_status = :pstatus,
                 verified_by = :admin_id,
                 verified_at = NOW(),
                 refund_note = :refund_note
             WHERE investor_id = :id AND payment_status = 'pending_verification'
             ORDER BY id DESC
             LIMIT 1"
        )->execute([
            ':pstatus'     => $payStatus,
            ':admin_id'    => $adminId,
            ':refund_note' => $refundNote !== '' ? $refundNote : null,
            ':id'          => $investorId,
        ]);

        InvestorService::completePendingCallbacksOnResolution($pdo, $investorId);
        InvestorService::writeAuditLog($pdo, $adminId, 'admin_reject_investor', $investorId, [
            'reason'      => $rejectReason,
            'refund_note' => $refundNote,
        ]);
        $pdo->commit();

        Response::json(['message' => 'আবেদনটি বাতিল (Rejected) করা হয়েছে।']);
    }

    if ($action === 'approve_pending') {
        $state = InvestorService::lockAndSyncSlotState($pdo);
        $invStmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
        $invStmt->execute([':id' => $investorId]);
        $investor = $invStmt->fetch();

        if (!$investor) {
            $pdo->rollBack();
            Response::error('ইনভেস্টর পাওয়া যায়নি।', 404);
        }
        if (!in_array($investor['status'], ['pending', 'expired'], true)) {
            $pdo->rollBack();
            Response::error('শুধুমাত্র Pending বা Expired আবেদনই সরাসরি Approve করা যাবে।', 409);
        }
        $wasPending = $investor['status'] === 'pending';
        if ($wasPending && $state['approved_slots'] >= $state['total_slots']) {
            $pdo->rollBack();
            Response::error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে।', 409);
        }
        if (!$wasPending && $state['available_slots'] <= 0) {
            $pdo->rollBack();
            Response::error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে।', 409);
        }

        $slotNumber = InvestorService::allocateNextSlotNumber($pdo, $state['total_slots']);
        $slotCode = InvestorService::formatSlotCode($slotNumber);
        $verificationHash = bin2hex(random_bytes(32));

        $pdo->prepare(
            "UPDATE investors
             SET status = 'approved',
                 slot_number = :slot_number,
                 slot_code = :slot_code,
                 verification_hash = :verification_hash,
                 approved_by = :admin_id,
                 approved_at = NOW(),
                 reject_reason = NULL,
                 rejected_at = NULL,
                 updated_at = NOW()
             WHERE id = :id"
        )->execute([
            ':slot_number'       => $slotNumber,
            ':slot_code'         => $slotCode,
            ':verification_hash' => $verificationHash,
            ':admin_id'          => $adminId,
            ':id'                => $investorId,
        ]);

        $pdo->prepare(
            "UPDATE investor_payments
             SET payment_status = 'verified',
                 verified_by = :admin_id,
                 verified_at = NOW()
             WHERE investor_id = :id AND payment_status IN ('pending_verification', 'expired')
             ORDER BY id DESC
             LIMIT 1"
        )->execute([':admin_id' => $adminId, ':id' => $investorId]);

        InvestorService::completePendingCallbacksOnResolution($pdo, $investorId);
        InvestorService::writeAuditLog($pdo, $adminId, 'admin_approve_investor', $investorId, ['slot_code' => $slotCode]);
        $pdo->commit();

        Response::json([
            'slot_code'  => $slotCode,
            'verify_url' => InvestorService::buildVerifyUrl($slotCode, $verificationHash),
            'message'    => "আবেদন অনুমোদিত হয়েছে! বরাদ্দকৃত স্লট: {$slotCode}",
        ]);
    }

    if ($action === 'confirm_lead') {
        $fullName = trim((string) ($body['full_name'] ?? ''));
        $guardianName = trim((string) ($body['guardian_name'] ?? ''));
        $phone = InvestorService::normalizeBdPhone((string) ($body['phone'] ?? ''));
        $nidNumber = InvestorService::normalizeNidNumber((string) ($body['nid_number'] ?? ''));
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

        if (mb_strlen($fullName) < 2 || mb_strlen($guardianName) < 2) {
            $pdo->rollBack();
            Response::error('পূর্ণ নাম ও পিতা/স্বামীর নাম দেওয়া আবশ্যক।', 422);
        }
        if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
            $pdo->rollBack();
            Response::error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 422);
        }
        if (preg_match('/^(?:\d{10}|\d{13}|\d{17})$/', $nidNumber) !== 1) {
            $pdo->rollBack();
            Response::error('এনআইডি নম্বর অবশ্যই ১০, ১৩ বা ১৭ ডিজিটের হতে হবে।', 422);
        }
        if ($email !== null && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            $pdo->rollBack();
            Response::error('সঠিক ইমেইল ঠিকানা দিন অথবা খালি রাখুন।', 422);
        }
        if ($passwordInput !== '' && strlen($passwordInput) < 6) {
            $pdo->rollBack();
            Response::error('পাসওয়ার্ড দিলে কমপক্ষে ৬ অক্ষরের হতে হবে।', 422);
        }
        if (mb_strlen($address) < 3 || mb_strlen($nomineeName) < 2 || mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeNidPhone) < 6) {
            $pdo->rollBack();
            Response::error('ঠিকানা ও নমিনির পূর্ণ তথ্য দিন।', 422);
        }
        $allowedMethods = ['cash', 'bkash', 'nagad', 'bank_transfer', 'bank_deposit'];
        if (!in_array($paymentMethod, $allowedMethods, true)) {
            $pdo->rollBack();
            Response::error('সঠিক পেমেন্ট মেথড নির্বাচন করুন।', 422);
        }
        if ($transactionId === '') {
            $transactionId = 'CONF-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
        }

        $state = InvestorService::lockAndSyncSlotState($pdo);
        $invStmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
        $invStmt->execute([':id' => $investorId]);
        $investor = $invStmt->fetch();

        if (!$investor) {
            $pdo->rollBack();
            Response::error('আবেদনকারীকে পাওয়া যায়নি।', 404);
        }
        if ($investor['status'] === 'approved') {
            $pdo->rollBack();
            Response::error('এই ইনভেস্টর ইতিমধ্যে Approved (' . $investor['slot_code'] . ') রয়েছেন।', 409);
        }

        $wasPending = ($investor['status'] === 'pending');
        if (($wasPending && $state['approved_slots'] >= $state['total_slots']) || (!$wasPending && $state['available_slots'] <= 0)) {
            $pdo->rollBack();
            Response::error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে।', 409);
        }

        $dupMsg = InvestorService::findDuplicateIdentityMessage($pdo, $phone, $nidNumber, $investorId);
        if ($dupMsg !== null) {
            $pdo->rollBack();
            Response::error($dupMsg, 409);
        }

        $txCheck = $pdo->prepare('SELECT id FROM investor_payments WHERE active_tx_id = UPPER(TRIM(:tx)) LIMIT 1');
        $txCheck->execute([':tx' => $transactionId]);
        if ($txCheck->fetch()) {
            $pdo->rollBack();
            Response::error('এই ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
        }

        $nidFrontFile = (string) ($investor['nid_front'] ?? '');
        if (!empty($_FILES['nid_front']) && ($_FILES['nid_front']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidFrontFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_front'], $kycDir);
            $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidFrontFile;
        }
        $nidBackFile = (string) ($investor['nid_back'] ?? '');
        if (!empty($_FILES['nid_back']) && ($_FILES['nid_back']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidBackFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_back'], $kycDir);
            $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidBackFile;
        }
        $investorPhotoFile = (string) ($investor['investor_photo'] ?? '');
        if (!empty($_FILES['investor_photo']) && ($_FILES['investor_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $investorPhotoFile = InvestorService::sanitizeAndStoreImage($_FILES['investor_photo'], $kycDir);
            $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $investorPhotoFile;
        }
        $slipFile = null;
        if (!empty($_FILES['payment_slip']) && ($_FILES['payment_slip']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $slipFile = InvestorService::sanitizeAndStoreImage($_FILES['payment_slip'], $kycDir);
            $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $slipFile;
        }

        $slotNumber = InvestorService::allocateNextSlotNumber($pdo, $state['total_slots']);
        $slotCode = InvestorService::formatSlotCode($slotNumber);
        $verificationHash = bin2hex(random_bytes(32));
        $perSlotAmount = (float) $state['settings']['per_slot_amount'];

        $issuedPin = null;
        $passwordHash = (string) ($investor['password_hash'] ?? '');
        if ($passwordInput !== '') {
            $issuedPin = $passwordInput;
            $passwordHash = password_hash($passwordInput, PASSWORD_DEFAULT);
        } elseif ($passwordHash === '') {
            $issuedPin = '123456';
            $passwordHash = password_hash($issuedPin, PASSWORD_DEFAULT);
        }

        $pdo->prepare(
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
        )->execute([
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

        $pdo->prepare(
            "INSERT INTO investor_payments (
                investor_id, amount, payment_method, transaction_id, slip_file,
                payment_status, verified_by, verified_at
            ) VALUES (
                :investor_id, :amount, :payment_method, :transaction_id, :slip_file,
                'verified', :verified_by, NOW()
            )"
        )->execute([
            ':investor_id'    => $investorId,
            ':amount'         => $perSlotAmount,
            ':payment_method' => $paymentMethod,
            ':transaction_id' => $transactionId,
            ':slip_file'      => $slipFile,
            ':verified_by'    => $adminId,
        ]);

        InvestorService::completePendingCallbacksOnResolution($pdo, $investorId);
        InvestorService::writeAuditLog($pdo, $adminId, 'admin_confirm_lead', $investorId, [
            'slot_code'      => $slotCode,
            'payment_method' => $paymentMethod,
            'transaction_id' => $transactionId,
        ]);

        $pdo->commit();

        Response::json([
            'slot_code'      => $slotCode,
            'access_pin'     => $issuedPin,
            'verify_url'     => InvestorService::buildVerifyUrl($slotCode, $verificationHash),
            'investor_name'  => $fullName,
            'investor_phone' => $phone,
            'message'        => "ইনভেস্টর কনফার্ম হয়েছে! স্লট আইডি: {$slotCode} এবং QR কোড ও পোর্টাল লগইন এখন সক্রিয়।",
        ]);
    }

    $pdo->rollBack();
    Response::error('Invalid action.', 400);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    InvestorService::cleanupFiles($storedFiles);
    Response::error($e->getMessage(), 500);
}

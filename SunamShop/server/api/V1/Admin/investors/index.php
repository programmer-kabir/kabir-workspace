<?php

declare(strict_types=1);

$user = AuthMiddleware::requireAuth('admin');
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo = Database::connection();

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($user, ['investor.view', 'investor.manage']);
    InvestorService::expireOverduePendingSlots($pdo, false);

    $status = strtolower(trim((string) ($_GET['status'] ?? 'all')));
    $query = trim((string) ($_GET['q'] ?? ''));

    $allowedStatuses = ['all', 'lead', 'pending', 'approved', 'rejected', 'expired'];
    if (!in_array($status, $allowedStatuses, true)) {
        $status = 'all';
    }

    $where = [];
    $params = [];

    if ($status !== 'all') {
        $where[] = 'i.status = :status';
        $params[':status'] = $status;
    }

    if ($query !== '') {
        $where[] = '(i.full_name LIKE :q1 OR i.phone LIKE :q2 OR i.nid_number LIKE :q3 OR i.slot_code LIKE :q4 OR lp.transaction_id LIKE :q5 OR i.address LIKE :q6)';
        $like = '%' . $query . '%';
        $params[':q1'] = $like;
        $params[':q2'] = $like;
        $params[':q3'] = $like;
        $params[':q4'] = $like;
        $params[':q5'] = $like;
        $params[':q6'] = $like;
    }

    $whereSql = $where !== [] ? ('WHERE ' . implode(' AND ', $where)) : '';

    $sql = "
        SELECT
            i.id, i.slot_number, i.slot_code, i.full_name, i.guardian_name,
            i.phone, i.email, i.address, i.lead_note,
            i.callback_at, i.callback_status, i.last_contacted_at, i.last_note_preview, i.notes_count,
            (CASE WHEN i.callback_status = 'scheduled' AND i.callback_at < NOW() AND i.status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS is_callback_overdue,
            i.source, i.added_by_admin_id,
            TRIM(CONCAT(COALESCE(adm.first_name, ''), ' ', COALESCE(adm.last_name, ''))) AS added_by_name,
            TRIM(CONCAT(COALESCE(app.first_name, ''), ' ', COALESCE(app.last_name, ''))) AS approved_by_name,
            i.nid_number, i.nominee_name, i.nominee_relation, i.nominee_nid_phone,
            i.nid_front, i.nid_back, i.investor_photo, i.signature_file, i.verification_hash,
            i.status, i.reject_reason, i.expires_at, i.created_at, i.approved_at, i.rejected_at,
            GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), i.expires_at)) AS seconds_remaining,
            lp.id AS payment_id, lp.amount AS paid_amount, lp.payment_method,
            lp.transaction_id, lp.slip_file, lp.payment_status, lp.refund_note,
            lp.verified_at, lp.created_at AS payment_created_at
        FROM investors i
        LEFT JOIN users adm ON adm.id = i.added_by_admin_id
        LEFT JOIN users app ON app.id = i.approved_by
        LEFT JOIN investor_payments lp ON lp.id = (
            SELECT p2.id FROM investor_payments p2 WHERE p2.investor_id = i.id ORDER BY p2.id DESC LIMIT 1
        )
        {$whereSql}
        ORDER BY FIELD(i.status, 'pending', 'lead', 'approved', 'expired', 'rejected'), COALESCE(i.slot_number, 999) ASC, i.id DESC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $investors = array_map(static function (array $r): array {
        $r['id'] = (int) $r['id'];
        $r['slot_number'] = $r['slot_number'] !== null ? (int) $r['slot_number'] : null;
        $r['notes_count'] = (int) ($r['notes_count'] ?? 0);
        $r['seconds_remaining'] = (int) ($r['seconds_remaining'] ?? 0);
        $r['is_callback_overdue'] = ((int) ($r['is_callback_overdue'] ?? 0)) === 1;
        $r['has_nid_front'] = !empty($r['nid_front']);
        $r['has_nid_back'] = !empty($r['nid_back']);
        $r['has_investor_photo'] = !empty($r['investor_photo']);
        $r['has_slip'] = !empty($r['slip_file']);
        $r['has_signature'] = !empty($r['signature_file']);
        unset($r['nid_front'], $r['nid_back'], $r['investor_photo'], $r['slip_file'], $r['signature_file']);
        return $r;
    }, $rows);

    Response::json([
        'summary'   => InvestorService::getPublicSlotSummary($pdo),
        'investors' => $investors,
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($user, 'investor.manage');
    $adminId = (int) $user['id'];

    $body = $_POST !== [] ? $_POST : Response::requestJson();
    $mode = strtolower(trim((string) ($body['mode'] ?? 'lead'))); // 'lead' (waitlist) | 'approved' (offline direct slot)

    $fullName = trim((string) ($body['full_name'] ?? ''));
    $phone = InvestorService::normalizeBdPhone((string) ($body['phone'] ?? ''));
    $address = trim((string) ($body['address'] ?? ''));
    $leadNote = trim((string) ($body['lead_note'] ?? ''));

    if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
        Response::error('পূর্ণ নাম সঠিকভাবে লিখুন (কমপক্ষে ২ অক্ষর)।', 422);
    }
    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
        Response::error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।', 422);
    }
    if (mb_strlen($address) < 3 || mb_strlen($address) > 500) {
        Response::error('ঠিকানা সঠিকভাবে লিখুন।', 422);
    }

    $storedFiles = [];
    $kycDir = InvestorService::kycDocsPath();

    // Waitlist / Lead Entry (no 100-slot cap so unlimited interested families can be queued)
    if ($mode === 'lead') {
        $dupMsg = InvestorService::findDuplicateIdentityMessage($pdo, $phone);
        if ($dupMsg !== null) {
            Response::error($dupMsg, 409);
        }

        $investorPhotoFile = '';
        if (!empty($_FILES['investor_photo']) && ($_FILES['investor_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            try {
                $investorPhotoFile = InvestorService::sanitizeAndStoreImage($_FILES['investor_photo'], $kycDir);
                $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $investorPhotoFile;
            } catch (RuntimeException $e) {
                Response::error($e->getMessage(), 422);
            }
        }

        try {
            $ins = $pdo->prepare(
                "INSERT INTO investors (
                    full_name, phone, address, investor_photo, lead_note, source, added_by_admin_id,
                    ip_address, status, expires_at
                ) VALUES (
                    :full_name, :phone, :address, :investor_photo, :lead_note, 'admin', :admin_id,
                    :ip_address, 'lead', NOW()
                )"
            );
            $ins->execute([
                ':full_name'      => $fullName,
                ':phone'          => $phone,
                ':address'        => $address,
                ':investor_photo' => $investorPhotoFile,
                ':lead_note'      => $leadNote !== '' ? $leadNote : null,
                ':admin_id'       => $adminId,
                ':ip_address'     => InvestorService::getClientIp(),
            ]);

            $leadId = (int) $pdo->lastInsertId();
            if ($leadNote !== '') {
                InvestorService::insertInvestorNote($pdo, $leadId, $adminId, 'note', 'none', $leadNote, null, false);
            }
            InvestorService::writeAuditLog($pdo, $adminId, 'admin_add_lead', $leadId, ['phone' => $phone]);

            Response::json([
                'id'      => $leadId,
                'message' => 'আগ্রহী পরিবারটি ওয়েটলিস্ট / লিড তালিকায় যুক্ত হয়েছে।',
            ], 201);
        } catch (Throwable $e) {
            InvestorService::cleanupFiles($storedFiles);
            if ($e instanceof PDOException && (string) $e->getCode() === '23000') {
                Response::error('এই মোবাইল নম্বরটি ইতিমধ্যে তালিকায় রয়েছে।', 409);
            }
            Response::error($e->getMessage(), 500);
        }
    }

    // Offline Direct Confirmed Share Entry (enforces 100-family cap & assigns SSM-xxx)
    $guardianName = trim((string) ($body['guardian_name'] ?? ''));
    $emailRaw = trim((string) ($body['email'] ?? ''));
    $email = $emailRaw === '' ? null : $emailRaw;
    $nidNumber = InvestorService::normalizeNidNumber((string) ($body['nid_number'] ?? ''));
    $password = (string) ($body['password'] ?? '');
    $nomineeName = trim((string) ($body['nominee_name'] ?? ''));
    $nomineeRelation = trim((string) ($body['nominee_relation'] ?? ''));
    $nomineeNidPhone = trim((string) ($body['nominee_nid_phone'] ?? ''));
    $paymentMethod = trim((string) ($body['payment_method'] ?? 'cash'));
    $transactionId = trim((string) ($body['transaction_id'] ?? ''));

    if (mb_strlen($guardianName) < 2) {
        Response::error('পিতা বা স্বামীর নাম দিন।', 422);
    }
    if ($email !== null && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        Response::error('সঠিক ইমেইল ঠিকানা দিন অথবা খালি রাখুন।', 422);
    }
    if (preg_match('/^(?:\d{10}|\d{13}|\d{17})$/', $nidNumber) !== 1) {
        Response::error('এনআইডি নম্বর অবশ্যই ১০, ১৩ বা ১৭ ডিজিটের হতে হবে।', 422);
    }
    if (mb_strlen($nomineeName) < 2 || mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeNidPhone) < 6) {
        Response::error('নমিনির নাম, সম্পর্ক ও মোবাইল/NID সঠিকভাবে দিন।', 422);
    }
    $allowedMethods = ['cash', 'bank_transfer', 'bank_deposit', 'bkash', 'nagad'];
    if (!in_array($paymentMethod, $allowedMethods, true)) {
        Response::error('সঠিক পেমেন্ট মেথড নির্বাচন করুন।', 422);
    }
    if ($transactionId === '') {
        $transactionId = 'OFFLINE-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
    }
    $issuedPin = $password !== '' ? $password : '123456';
    if (strlen($issuedPin) < 6) {
        Response::error('পাসওয়ার্ড/পিন কমপক্ষে ৬ ক্যারেক্টারের হতে হবে।', 422);
    }

    try {
        $pdo->beginTransaction();
        $state = InvestorService::lockAndSyncSlotState($pdo);

        if ($state['available_slots'] <= 0) {
            $pdo->rollBack();
            Response::error('সকল ১০০টি স্লট ইতিমধ্যে পূর্ণ হয়ে গেছে। নতুন আগ্রহীদের ওয়েটলিস্ট (Lead) হিসেবে সেভ করতে পারেন।', 409);
        }

        $dupMsg = InvestorService::findDuplicateIdentityMessage($pdo, $phone, $nidNumber);
        if ($dupMsg !== null) {
            $pdo->rollBack();
            Response::error($dupMsg, 409);
        }

        $txStmt = $pdo->prepare('SELECT id FROM investor_payments WHERE active_tx_id = UPPER(TRIM(:tx)) LIMIT 1');
        $txStmt->execute([':tx' => $transactionId]);
        if ($txStmt->fetch()) {
            $pdo->rollBack();
            Response::error('এই ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
        }

        $nidFrontFile = '';
        if (!empty($_FILES['nid_front']) && ($_FILES['nid_front']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidFrontFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_front'], $kycDir);
            $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidFrontFile;
        }
        $nidBackFile = '';
        if (!empty($_FILES['nid_back']) && ($_FILES['nid_back']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidBackFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_back'], $kycDir);
            $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidBackFile;
        }
        $investorPhotoFile = '';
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

        $insertInv = $pdo->prepare(
            "INSERT INTO investors (
                slot_number, slot_code, full_name, guardian_name, phone, email, address,
                lead_note, source, added_by_admin_id, nid_number,
                nid_front, nid_back, investor_photo, nominee_name, nominee_relation, nominee_nid_phone,
                signature_file, verification_hash, ip_address, password_hash, status,
                approved_by, expires_at, approved_at
            ) VALUES (
                :slot_number, :slot_code, :full_name, :guardian_name, :phone, :email, :address,
                :lead_note, 'admin', :added_by, :nid_number,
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
            ':lead_note'         => $leadNote !== '' ? $leadNote : null,
            ':added_by'          => $adminId,
            ':nid_number'        => $nidNumber,
            ':nid_front'         => $nidFrontFile,
            ':nid_back'          => $nidBackFile,
            ':investor_photo'    => $investorPhotoFile,
            ':nominee_name'      => $nomineeName,
            ':nominee_relation'  => $nomineeRelation,
            ':nominee_nid_phone' => $nomineeNidPhone,
            ':verification_hash' => $verificationHash,
            ':ip_address'        => InvestorService::getClientIp(),
            ':password_hash'     => password_hash($issuedPin, PASSWORD_DEFAULT),
            ':approved_by'       => $adminId,
        ]);

        $investorId = (int) $pdo->lastInsertId();

        $insertPay = $pdo->prepare(
            "INSERT INTO investor_payments (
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

        InvestorService::writeAuditLog($pdo, $adminId, 'admin_offline_entry', $investorId, [
            'slot_code'      => $slotCode,
            'payment_method' => $paymentMethod,
            'transaction_id' => $transactionId,
        ]);

        $pdo->commit();

        Response::json([
            'id'             => $investorId,
            'slot_code'      => $slotCode,
            'access_pin'     => $issuedPin,
            'verify_url'     => InvestorService::buildVerifyUrl($slotCode, $verificationHash),
            'transaction_id' => $transactionId,
            'message'        => "ইনভেস্টর কনফার্ম হয়েছেন! স্লট আইডি: {$slotCode} (পোর্টাল পাসওয়ার্ড: {$issuedPin})",
        ], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        InvestorService::cleanupFiles($storedFiles);
        if ($e instanceof PDOException && (string) $e->getCode() === '23000') {
            Response::error('এই মোবাইল নম্বর, এনআইডি অথবা ট্রানজেকশন আইডি ইতিমধ্যে ব্যবহৃত হয়েছে।', 409);
        }
        Response::error($e->getMessage(), 500);
    }
}

Response::error('Method not allowed.', 405);

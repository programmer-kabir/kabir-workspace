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
        $invStmt = $pdo->prepare(
            "SELECT i.id, i.user_id, i.status, COALESCE(u.first_name, CONCAT('Lead #', i.id)) AS full_name
             FROM investors i
             LEFT JOIN users u ON u.id = i.user_id
             WHERE i.id = :id FOR UPDATE"
        );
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

        $filesToRemove = [];
        $kycFileStmt = $pdo->prepare('SELECT nid_front, nid_back, signature_file FROM investor_kyc WHERE investor_id = :id LIMIT 1');
        $kycFileStmt->execute([':id' => $investorId]);
        $kf = $kycFileStmt->fetch(PDO::FETCH_ASSOC) ?: [];
        if (!empty($kf['nid_front'])) $filesToRemove[] = $kycDir . DIRECTORY_SEPARATOR . basename((string) $kf['nid_front']);
        if (!empty($kf['nid_back']))  $filesToRemove[] = $kycDir . DIRECTORY_SEPARATOR . basename((string) $kf['nid_back']);
        if (!empty($kf['signature_file'])) $filesToRemove[] = InvestorService::signaturesPath() . DIRECTORY_SEPARATOR . basename((string) $kf['signature_file']);
        $slipStmt = $pdo->prepare('SELECT slip_file FROM investor_payments WHERE investor_id = :id AND slip_file IS NOT NULL AND slip_file <> ""');
        $slipStmt->execute([':id' => $investorId]);
        foreach ($slipStmt->fetchAll(PDO::FETCH_COLUMN) as $sf) {
            if (is_string($sf) && $sf !== '') $filesToRemove[] = $kycDir . DIRECTORY_SEPARATOR . basename($sf);
        }

        $pdo->prepare('DELETE FROM investor_kyc WHERE investor_id = :id')->execute([':id' => $investorId]);
        $pdo->prepare('DELETE FROM investor_notes WHERE investor_id = :id')->execute([':id' => $investorId]);
        $pdo->prepare('DELETE FROM investor_payments WHERE investor_id = :id')->execute([':id' => $investorId]);
        $pdo->prepare('DELETE FROM investors WHERE id = :id')->execute([':id' => $investorId]);

        $delUserId = (int) ($investor['user_id'] ?? 0);
        if ($delUserId > 0) {
            $remStmt = $pdo->prepare('SELECT COUNT(*) FROM investors WHERE user_id = :uid');
            $remStmt->execute([':uid' => $delUserId]);
            if ((int) $remStmt->fetchColumn() === 0) {
                $invRoleId = (int) ($pdo->query("SELECT id FROM roles WHERE name = 'investor' LIMIT 1")->fetchColumn() ?: 0);
                if ($invRoleId > 0) {
                    $pdo->prepare('DELETE FROM user_roles WHERE user_id = :uid AND role_id = :rid')
                        ->execute([':uid' => $delUserId, ':rid' => $invRoleId]);
                }
            }
        }
        InvestorService::writeAuditLog($pdo, $adminId, 'admin_delete_investor', null, [
            'deleted_id' => $investorId,
            'full_name'  => $investor['full_name'],
        ]);
        $pdo->commit();
        InvestorService::cleanupFiles($filesToRemove);

        Response::json(['message' => 'রেকর্ডটি সফলভাবে ডিলিট হয়েছে।']);
    }

    if ($action === 'revert_to_lead') {
        $reason = trim((string) ($body['revert_reason'] ?? ''));
        if (mb_strlen($reason) < 3) {
            $pdo->rollBack();
            Response::error('স্লট বাতিল করে ওয়েটলিস্টে ফেরত পাঠানোর কারণ (কমপক্ষে ৩ অক্ষর) লিখুন।', 422);
        }

        InvestorService::lockAndSyncSlotState($pdo);
        $invStmt = $pdo->prepare(
            'SELECT i.id, i.status, i.slot_code, u.first_name AS full_name, u.email
             FROM investors i
             LEFT JOIN users u ON u.id = i.user_id
             WHERE i.id = :id
             FOR UPDATE'
        );
        $invStmt->execute([':id' => $investorId]);
        $investor = $invStmt->fetch(PDO::FETCH_ASSOC);

        if (!$investor) {
            $pdo->rollBack();
            Response::error('ইনভেস্টর পাওয়া যায়নি।', 404);
        }
        if ($investor['status'] !== 'approved') {
            $pdo->rollBack();
            Response::error('শুধুমাত্র Approved স্লটই Waitlist-এ ফেরত পাঠানো যাবে।', 409);
        }

        $payOutChk = $pdo->prepare('SELECT COUNT(*) FROM investor_profit_payouts WHERE investor_id = :id');
        $payOutChk->execute([':id' => $investorId]);
        if ((int) $payOutChk->fetchColumn() > 0) {
            $pdo->rollBack();
            Response::error('এই ইনভেস্টরের নামে ইতিমধ্যে মুনাফা বণ্টনের (Profit Payout) রেকর্ড রয়েছে; তাই স্লটটি সরাসরি Waitlist-এ ফেরত পাঠানো যাবে না।', 409);
        }

        $oldSlotCode = (string) ($investor['slot_code'] ?? '');

        $pdo->prepare(
            "UPDATE investors
             SET status = 'lead',
                 slot_number = NULL,
                 slot_code = NULL,
                 approved_by = NULL,
                 approved_at = NULL,
                 updated_at = NOW()
             WHERE id = :id"
        )->execute([':id' => $investorId]);

        $verPayStmt = $pdo->prepare(
            "SELECT id, amount, payment_method FROM investor_payments WHERE investor_id = :id AND payment_status = 'verified' ORDER BY id DESC"
        );
        $verPayStmt->execute([':id' => $investorId]);
        $verifiedPays = $verPayStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $pdo->prepare(
            "UPDATE investor_payments
             SET payment_status = 'refunded',
                 refund_note = :rnote
             WHERE investor_id = :id AND payment_status = 'verified'"
        )->execute([
            ':rnote' => 'Reverted to Waitlist: ' . $reason,
            ':id'    => $investorId,
        ]);

        if (class_exists('CashLedgerService') && CashLedgerService::tablesReady($pdo)) {
            $invBizId = (int) ($user['business_id'] ?? 1);
            $explicitAid = !empty($body['account_id']) ? (int) $body['account_id'] : null;
            foreach ($verifiedPays as $vp) {
                $aid = AccountService::resolveAccountId($pdo, $invBizId, $explicitAid, null, (string) ($vp['payment_method'] ?? 'bank_transfer'));
                if ($aid !== null && $aid > 0 && (float) ($vp['amount'] ?? 0) > 0) {
                    CashLedgerService::recordEntry($pdo, $invBizId, [
                        'direction'      => 'out',
                        'category'       => 'investor_refund',
                        'account_id'     => $aid,
                        'source_key'     => 'inv_ref:' . (int) $vp['id'],
                        'source_ref'     => $oldSlotCode !== '' ? $oldSlotCode : ('INV-' . $investorId),
                        'party_type'     => 'investor',
                        'party_id'       => $investorId,
                        'party_name'     => (string) ($investor['full_name'] ?? 'Investor'),
                        'amount'         => (float) $vp['amount'],
                        'entry_date'     => date('Y-m-d H:i:s'),
                        'payment_method' => (string) ($vp['payment_method'] ?? 'bank_transfer'),
                        'note'           => "Investor slot refund ({$oldSlotCode}) — {$reason}",
                        'created_by'     => $adminId,
                        'force_status'   => 'approved',
                    ]);
                }
            }
        }

        InvestorService::writeAuditLog($pdo, $adminId, 'admin_revert_slot', $investorId, [
            'reason'  => $reason,
            'changes' => [
                'Status'    => ['old' => 'approved', 'new' => 'lead'],
                'Slot Code' => ['old' => $oldSlotCode !== '' ? $oldSlotCode : '—', 'new' => '—'],
                'Payment'   => ['old' => 'verified', 'new' => 'refunded'],
                'Reason'    => ['old' => '—', 'new' => $reason],
            ],
        ]);
        $pdo->commit();

        if (!empty($investor['email'])) {
            MailService::sendInvestorReverted(
                $pdo,
                (string) $investor['email'],
                (string) ($investor['full_name'] ?? 'Investor'),
                $reason
            );
        }

        Response::json([
            'message' => "স্লট {$oldSlotCode} খালি করে ইনভেস্টরকে Waitlist-এ ফেরত পাঠানো হয়েছে।",
        ]);
    }

    if ($action === 'reject') {
        $rejectReason = trim((string) ($body['reject_reason'] ?? ''));
        $refundNote = trim((string) ($body['refund_note'] ?? ''));
        if (mb_strlen($rejectReason) < 3) {
            $pdo->rollBack();
            Response::error('বাতিলের সুনির্দিষ্ট কারণ (কমপক্ষে ৩ অক্ষর) লিখুন।', 422);
        }

        InvestorService::lockAndSyncSlotState($pdo);
        $invStmt = $pdo->prepare(
            'SELECT i.*, k.nid_front, k.nid_back, u.profile_photo AS investor_photo, u.password AS existing_password
             FROM investors i
             LEFT JOIN investor_kyc k ON k.investor_id = i.id
             LEFT JOIN users u ON u.id = i.user_id
             WHERE i.id = :id FOR UPDATE'
        );
        $invStmt->execute([':id' => $investorId]);
        $investor = $invStmt->fetch(PDO::FETCH_ASSOC);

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
        $invStmt = $pdo->prepare(
            'SELECT i.*, k.nid_front, k.nid_back, u.profile_photo AS investor_photo, u.password AS existing_password
             FROM investors i
             LEFT JOIN investor_kyc k ON k.investor_id = i.id
             LEFT JOIN users u ON u.id = i.user_id
             WHERE i.id = :id FOR UPDATE'
        );
        $invStmt->execute([':id' => $investorId]);
        $investor = $invStmt->fetch(PDO::FETCH_ASSOC);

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
        $existingHashStmt = $pdo->prepare('SELECT verification_hash FROM investor_kyc WHERE investor_id = :iid LIMIT 1');
        $existingHashStmt->execute([':iid' => $investorId]);
        $existingHash = trim((string) ($existingHashStmt->fetchColumn() ?: ''));
        $verificationHash = preg_match('/^[a-f0-9]{64}$/', $existingHash) === 1
            ? $existingHash
            : bin2hex(random_bytes(32));

        $pdo->prepare(
            "UPDATE investors
             SET status = 'approved',
                 slot_number = :slot_number,
                 slot_code = :slot_code,
                 approved_by = :admin_id,
                 approved_at = NOW(),
                 reject_reason = NULL,
                 rejected_at = NULL,
                 updated_at = NOW()
             WHERE id = :id"
        )->execute([
            ':slot_number' => $slotNumber,
            ':slot_code'   => $slotCode,
            ':admin_id'    => $adminId,
            ':id'          => $investorId,
        ]);

        $pdo->prepare(
            "INSERT INTO investor_kyc (investor_id, verification_hash)
             VALUES (:iid, :vh1)
             ON DUPLICATE KEY UPDATE verification_hash = :vh2"
        )->execute([
            ':iid' => $investorId,
            ':vh1' => $verificationHash,
            ':vh2' => $verificationHash,
        ]);

        $payRowStmt = $pdo->prepare(
            "SELECT id, amount, payment_method, transaction_id
             FROM investor_payments
             WHERE investor_id = :id AND payment_status IN ('pending_verification', 'expired')
             ORDER BY id DESC
             LIMIT 1"
        );
        $payRowStmt->execute([':id' => $investorId]);
        $pendingPay = $payRowStmt->fetch(PDO::FETCH_ASSOC);

        $pdo->prepare(
            "UPDATE investor_payments
             SET payment_status = 'verified',
                 verified_by = :admin_id,
                 verified_at = NOW()
             WHERE investor_id = :id AND payment_status IN ('pending_verification', 'expired')
             ORDER BY id DESC
             LIMIT 1"
        )->execute([':admin_id' => $adminId, ':id' => $investorId]);

        if ($pendingPay && class_exists('CashLedgerService') && CashLedgerService::tablesReady($pdo)) {
            $invBizId = (int) ($user['business_id'] ?? 1);
            $explicitAid = !empty($body['account_id']) ? (int) $body['account_id'] : null;
            $aid = AccountService::resolveAccountId($pdo, $invBizId, $explicitAid, null, (string) ($pendingPay['payment_method'] ?? 'bank_transfer'));
            if ($aid !== null && $aid > 0 && (float) ($pendingPay['amount'] ?? 0) > 0) {
                $invNameStmt = $pdo->prepare('SELECT u.first_name, u.phone FROM investors i LEFT JOIN users u ON u.id = i.user_id WHERE i.id = :id LIMIT 1');
                $invNameStmt->execute([':id' => $investorId]);
                $invMeta = $invNameStmt->fetch(PDO::FETCH_ASSOC) ?: [];
                CashLedgerService::recordEntry($pdo, $invBizId, [
                    'direction'      => 'in',
                    'category'       => 'investor_capital',
                    'account_id'     => $aid,
                    'source_key'     => 'inv_cap:' . (int) $pendingPay['id'],
                    'source_ref'     => $slotCode,
                    'party_type'     => 'investor',
                    'party_id'       => $investorId,
                    'party_name'     => (string) ($invMeta['first_name'] ?? 'Investor'),
                    'party_phone'    => (string) ($invMeta['phone'] ?? ''),
                    'amount'         => (float) $pendingPay['amount'],
                    'entry_date'     => date('Y-m-d H:i:s'),
                    'payment_method' => (string) ($pendingPay['payment_method'] ?? 'bank_transfer'),
                    'note'           => "Investor share capital ({$slotCode}) — Tx: " . (string) ($pendingPay['transaction_id'] ?? ''),
                    'created_by'     => $adminId,
                    'force_status'   => 'approved',
                ]);
            }
        }

        InvestorService::completePendingCallbacksOnResolution($pdo, $investorId);
        InvestorService::writeAuditLog($pdo, $adminId, 'admin_approve_investor', $investorId, ['slot_code' => $slotCode]);
        $pdo->commit();

        $appInfo = $pdo->prepare(
            'SELECT u.first_name, u.phone, u.email, k.nid_number, k.nominee_name,
                    p.amount, p.payment_method, p.transaction_id
             FROM investors i
             LEFT JOIN users u ON u.id = i.user_id
             LEFT JOIN investor_kyc k ON k.investor_id = i.id
             LEFT JOIN investor_payments p ON p.investor_id = i.id
             WHERE i.id = :id
             ORDER BY p.id DESC
             LIMIT 1'
        );
        $appInfo->execute([':id' => $investorId]);
        $ai = $appInfo->fetch(PDO::FETCH_ASSOC);
        if ($ai && !empty($ai['email'])) {
            MailService::sendInvestorConfirmed(
                $pdo,
                (string) $ai['email'],
                (string) ($ai['first_name'] ?? 'Investor'),
                (string) ($ai['phone'] ?? ''),
                $slotCode,
                (float) ($ai['amount'] ?? 20000),
                (string) ($ai['payment_method'] ?? 'cash'),
                (string) ($ai['transaction_id'] ?? $slotCode),
                trim((string) ($ai['nid_number'] ?? '')) === '' || trim((string) ($ai['nominee_name'] ?? '')) === ''
            );
        }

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
        $bankName = trim((string) ($body['bank_name'] ?? ''));
        $transactionId = trim((string) ($body['transaction_id'] ?? ''));
        $leadNote = trim((string) ($body['lead_note'] ?? ''));
        $kycPending = !empty($body['kyc_pending']) && $body['kyc_pending'] !== '0';

        if (mb_strlen($fullName) < 2) {
            $pdo->rollBack();
            Response::error('পূর্ণ নাম দেওয়া আবশ্যক।', 422);
        }
        if (!$kycPending && mb_strlen($guardianName) < 2) {
            $pdo->rollBack();
            Response::error('পিতা/স্বামীর নাম দেওয়া আবশ্যক।', 422);
        }
        if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
            $pdo->rollBack();
            Response::error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 422);
        }
        if ((!$kycPending || $nidNumber !== '') && preg_match('/^(?:\d{10}|\d{13}|\d{17})$/', $nidNumber) !== 1) {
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
        if (mb_strlen($address) < 3) {
            $pdo->rollBack();
            Response::error('ঠিকানা লিখুন।', 422);
        }
        if (!$kycPending && (mb_strlen($nomineeName) < 2 || mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeNidPhone) < 6)) {
            $pdo->rollBack();
            Response::error('নমিনির পূর্ণ তথ্য দিন।', 422);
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
        $invStmt = $pdo->prepare(
            'SELECT i.*, k.nid_front, k.nid_back, u.profile_photo AS investor_photo, u.password AS existing_password
             FROM investors i
             LEFT JOIN investor_kyc k ON k.investor_id = i.id
             LEFT JOIN users u ON u.id = i.user_id
             WHERE i.id = :id FOR UPDATE'
        );
        $invStmt->execute([':id' => $investorId]);
        $investor = $invStmt->fetch(PDO::FETCH_ASSOC);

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
        if ($paymentMethod !== 'cash' && ($slipFile === null || $slipFile === '')) {
            $pdo->rollBack();
            Response::error('bKash/Nagad বা Bank পেমেন্টের জন্য স্টেটমেন্ট বা স্ক্রিনশটের ছবি আপলোড করা বাধ্যতামূলক।', 422);
        }

        $slotNumber = InvestorService::allocateNextSlotNumber($pdo, $state['total_slots']);
        $slotCode = InvestorService::formatSlotCode($slotNumber);
        $existingHashStmt = $pdo->prepare('SELECT verification_hash FROM investor_kyc WHERE investor_id = :iid LIMIT 1');
        $existingHashStmt->execute([':iid' => $investorId]);
        $existingHash = trim((string) ($existingHashStmt->fetchColumn() ?: ''));
        $verificationHash = preg_match('/^[a-f0-9]{64}$/', $existingHash) === 1
            ? $existingHash
            : bin2hex(random_bytes(32));
        $perSlotAmount = (float) $state['settings']['per_slot_amount'];

        $hasExistingUser = !empty($investor['user_id']) && !empty($investor['existing_password']);
        $issuedPin = $passwordInput !== '' ? $passwordInput : ($hasExistingUser ? '' : '123456');
        $newPasswordHash = $issuedPin !== '' ? password_hash($issuedPin, PASSWORD_DEFAULT) : null;

        $userId = !empty($investor['user_id'])
            ? (int) $investor['user_id']
            : InvestorService::ensureInvestorUser($pdo, [
                'full_name'     => $fullName,
                'phone'         => $phone,
                'email'         => $email,
                'password_hash' => $newPasswordHash ?? password_hash('123456', PASSWORD_DEFAULT),
                'profile_photo' => $investorPhotoFile,
            ]);

        if ($newPasswordHash !== null) {
            $pdo->prepare(
                "UPDATE users
                 SET first_name = :fn,
                     phone = :ph,
                     email = :em,
                     password = :pw,
                     profile_photo = COALESCE(NULLIF(:photo, ''), profile_photo)
                 WHERE id = :uid"
            )->execute([
                ':fn'    => $fullName,
                ':ph'    => $phone,
                ':em'    => $email,
                ':pw'    => $newPasswordHash,
                ':photo' => $investorPhotoFile,
                ':uid'   => $userId,
            ]);
        } else {
            $pdo->prepare(
                "UPDATE users
                 SET first_name = :fn,
                     phone = :ph,
                     email = :em,
                     profile_photo = COALESCE(NULLIF(:photo, ''), profile_photo)
                 WHERE id = :uid"
            )->execute([
                ':fn'    => $fullName,
                ':ph'    => $phone,
                ':em'    => $email,
                ':photo' => $investorPhotoFile,
                ':uid'   => $userId,
            ]);
        }

        $pdo->prepare(
            "UPDATE investors
             SET user_id = :user_id,
                 status = 'approved',
                 slot_number = :slot_number,
                 slot_code = :slot_code,
                 guardian_name = :guardian_name,
                 address = :address,
                 approved_by = :approved_by,
                 approved_at = NOW(),
                 reject_reason = NULL,
                 rejected_at = NULL,
                 updated_at = NOW()
             WHERE id = :id"
        )->execute([
            ':user_id'       => $userId,
            ':slot_number'   => $slotNumber,
            ':slot_code'     => $slotCode,
            ':guardian_name' => $guardianName,
            ':address'       => $address,
            ':approved_by'   => $adminId,
            ':id'            => $investorId,
        ]);

        $pdo->prepare(
            "INSERT INTO investor_kyc (
                investor_id, nid_number, nid_front, nid_back, signature_file,
                nominee_name, nominee_relation, nominee_nid_phone, verification_hash
            ) VALUES (
                :iid, :nid1, :nf1, :nb1, '', :nn1, :nr1, :np1, :vh1
            ) ON DUPLICATE KEY UPDATE
                nid_number = :nid2, nid_front = :nf2, nid_back = :nb2,
                nominee_name = :nn2, nominee_relation = :nr2, nominee_nid_phone = :np2, verification_hash = :vh2"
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
            ':vh1'  => $verificationHash,
            ':vh2'  => $verificationHash,
        ]);

        $pdo->prepare(
            "INSERT INTO investor_payments (
                investor_id, amount, payment_method, bank_name, transaction_id, slip_file,
                payment_status, verified_by, verified_at
            ) VALUES (
                :investor_id, :amount, :payment_method, :bank_name, :transaction_id, :slip_file,
                'verified', :verified_by, NOW()
            )"
        )->execute([
            ':investor_id'    => $investorId,
            ':amount'         => $perSlotAmount,
            ':payment_method' => $paymentMethod,
            ':bank_name'      => $bankName !== '' ? $bankName : null,
            ':transaction_id' => $transactionId,
            ':slip_file'      => $slipFile,
            ':verified_by'    => $adminId,
        ]);
        $newInvPayId = (int) $pdo->lastInsertId();

        if ($newInvPayId > 0 && class_exists('CashLedgerService') && CashLedgerService::tablesReady($pdo)) {
            $invBizId = (int) ($user['business_id'] ?? 1);
            $explicitAid = !empty($body['account_id']) ? (int) $body['account_id'] : null;
            $aid = AccountService::resolveAccountId($pdo, $invBizId, $explicitAid, null, $paymentMethod);
            if ($aid !== null && $aid > 0 && $perSlotAmount > 0) {
                CashLedgerService::recordEntry($pdo, $invBizId, [
                    'direction'      => 'in',
                    'category'       => 'investor_capital',
                    'account_id'     => $aid,
                    'source_key'     => 'inv_cap:' . $newInvPayId,
                    'source_ref'     => $slotCode,
                    'party_type'     => 'investor',
                    'party_id'       => $investorId,
                    'party_name'     => $fullName,
                    'party_phone'    => $phone,
                    'amount'         => (float) $perSlotAmount,
                    'entry_date'     => date('Y-m-d H:i:s'),
                    'payment_method' => $paymentMethod,
                    'note'           => "Investor share capital ({$slotCode}) — Tx: {$transactionId}",
                    'created_by'     => $adminId,
                    'force_status'   => 'approved',
                ]);
            }
        }

        InvestorService::completePendingCallbacksOnResolution($pdo, $investorId);
        InvestorService::writeAuditLog($pdo, $adminId, 'admin_confirm_lead', $investorId, [
            'slot_code'      => $slotCode,
            'payment_method' => $paymentMethod,
            'transaction_id' => $transactionId,
        ]);

        $pdo->commit();

        if (!empty($email)) {
            MailService::sendInvestorConfirmed(
                $pdo,
                (string) $email,
                $fullName,
                $phone,
                $slotCode,
                (float) $perSlotAmount,
                $paymentMethod,
                $transactionId,
                !empty($kycPending)
            );
        }

        Response::json([
            'slot_code'      => $slotCode,
            'access_pin'     => $issuedPin !== '' ? $issuedPin : null,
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

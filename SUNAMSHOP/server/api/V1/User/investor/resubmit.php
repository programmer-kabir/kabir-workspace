<?php

declare(strict_types=1);

InvestorService::requireMethod('POST');
InvestorService::verifyCsrfToken();

$pdo = null;
$storedFiles = [];

try {
    $investorId = InvestorService::requireInvestorAuth();
    $pdo = Database::connection();
    InvestorService::enforceRateLimit($pdo, 'investor_resubmit', 6, 600);

    $paymentMethod = trim((string) ($_POST['payment_method'] ?? ''));
    $transactionId = trim((string) ($_POST['transaction_id'] ?? ''));

    $allowedMethods = ['bank_transfer', 'bank_deposit', 'bkash', 'nagad'];
    if (!in_array($paymentMethod, $allowedMethods, true)) {
        InvestorService::jsonError('সঠিক পেমেন্ট মেথড নির্বাচন করুন।', 422);
    }
    if (mb_strlen($transactionId) < 4 || mb_strlen($transactionId) > 100 || preg_match('/^[A-Za-z0-9\-_.\s]+$/', $transactionId) !== 1) {
        InvestorService::jsonError('সঠিক ট্রানজেকশন আইডি বা ব্যাংক রেফারেন্স লিখুন।', 422);
    }
    if (empty($_FILES['payment_slip']) || ($_FILES['payment_slip']['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
        InvestorService::jsonError('নতুন পেমেন্ট স্লিপ বা স্ক্রিনশট আপলোড করা আবশ্যক।', 422);
    }

    $pdo->beginTransaction();

    $state = InvestorService::lockAndSyncSlotState($pdo);
    $settings = $state['settings'];

    $invStmt = $pdo->prepare(
        'SELECT i.id, i.status, k.nid_front, k.nid_back
         FROM investors i
         LEFT JOIN investor_kyc k ON k.investor_id = i.id
         WHERE i.id = :id
         FOR UPDATE'
    );
    $invStmt->execute([':id' => $investorId]);
    $investor = $invStmt->fetch();

    if (!$investor) {
        $pdo->rollBack();
        InvestorService::jsonError('ইনভেস্টর প্রোফাইল পাওয়া যায়নি।', 404);
    }

    if (!in_array($investor['status'], ['rejected', 'expired'], true)) {
        $pdo->rollBack();
        InvestorService::jsonError('শুধুমাত্র বাতিল (Rejected) অথবা মেয়াদোত্তীর্ণ (Expired) আবেদনই পুনরায় সাবমিট করা যাবে।', 409);
    }

    if ($settings['registration_status'] !== 'open') {
        $pdo->rollBack();
        InvestorService::jsonError('রেজিস্ট্রেশন বর্তমানে বন্ধ রয়েছে।', 403);
    }

    if ($state['available_slots'] <= 0) {
        $pdo->rollBack();
        InvestorService::jsonError('দুঃখিত, এই মুহূর্তে কোনো স্লট খালি নেই।', 409);
    }

    $txStmt = $pdo->prepare('SELECT id FROM investor_payments WHERE active_tx_id = UPPER(TRIM(:tx)) LIMIT 1');
    $txStmt->execute([':tx' => $transactionId]);
    if ($txStmt->fetch()) {
        $pdo->rollBack();
        InvestorService::jsonError('এই ট্রানজেকশন আইডি ইতিমধ্যে অন্য একটি সক্রিয় বা ভেরিফায়েড পেমেন্টে ব্যবহৃত হয়েছে।', 409);
    }

    $kycDir = InvestorService::kycDocsPath();
    try {
        $slipFile = InvestorService::sanitizeAndStoreImage($_FILES['payment_slip'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $slipFile;

        $nidFrontFile = $investor['nid_front'];
        if (!empty($_FILES['nid_front']) && ($_FILES['nid_front']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidFrontFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_front'], $kycDir);
            $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidFrontFile;
        }

        $nidBackFile = $investor['nid_back'];
        if (!empty($_FILES['nid_back']) && ($_FILES['nid_back']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
            $nidBackFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_back'], $kycDir);
            $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidBackFile;
        }
    } catch (RuntimeException $fileErr) {
        $pdo->rollBack();
        InvestorService::cleanupFiles($storedFiles);
        InvestorService::jsonError($fileErr->getMessage(), 422);
    }

    $perSlotAmount = (float) $settings['per_slot_amount'];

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

    $pdo->prepare(
        "UPDATE investors
         SET status = 'pending',
             reject_reason = NULL,
             rejected_at = NULL,
             expires_at = DATE_ADD(NOW(), INTERVAL 24 HOUR),
             updated_at = NOW()
         WHERE id = :id"
    )->execute([
        ':id' => $investorId,
    ]);

    $pdo->prepare(
        "INSERT INTO investor_kyc (investor_id, nid_front, nid_back)
         VALUES (:id, :nid_front, :nid_back)
         ON DUPLICATE KEY UPDATE
            nid_front = VALUES(nid_front),
            nid_back = VALUES(nid_back)"
    )->execute([
        ':id'        => $investorId,
        ':nid_front' => (string) ($nidFrontFile ?? ''),
        ':nid_back'  => (string) ($nidBackFile ?? ''),
    ]);

    InvestorService::writeAuditLog($pdo, null, 'investor_resubmitted', $investorId, [
        'payment_method' => $paymentMethod,
        'transaction_id' => strtoupper(trim($transactionId)),
    ]);

    $pdo->commit();

    InvestorService::jsonResponse([
        'ok'      => true,
        'message' => 'আপনার নতুন পেমেন্ট স্লিপ সফলভাবে জমা হয়েছে! স্লটটি ২৪ ঘণ্টার জন্য সংরক্ষিত করা হয়েছে।',
    ]);
} catch (PDOException $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    InvestorService::cleanupFiles($storedFiles);
    if ((string) $e->getCode() === '23000') {
        InvestorService::jsonError('দুঃখিত, আপনার এনআইডি/মোবাইল বা ট্রানজেকশন আইডি ইতিমধ্যে অন্য সক্রিয় স্লটে ব্যবহৃত হয়েছে।', 409);
    }
    error_log('Investor resubmit PDO error: ' . $e->getMessage());
    InvestorService::jsonError('রি-সাবমিশন সম্পন্ন করা যায়নি।', 500);
} catch (Throwable $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    InvestorService::cleanupFiles($storedFiles);
    error_log('Investor resubmit error: ' . $e->getMessage());
    InvestorService::jsonError('রি-সাবমিশন প্রক্রিয়াকরণে সমস্যা হয়েছে।', 500);
}

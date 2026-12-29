<?php

declare(strict_types=1);

InvestorService::requireMethod('POST');
InvestorService::verifyCsrfToken();

try {
    $pdo = Database::connection();
    InvestorService::enforceRateLimit($pdo, 'public_lead', 10, 600);

    $body = Response::requestJson();
    $fullName = trim((string) ($body['full_name'] ?? ''));
    $phone = InvestorService::normalizeBdPhone((string) ($body['phone'] ?? ''));
    $address = trim((string) ($body['address'] ?? ''));
    $leadNote = trim((string) ($body['lead_note'] ?? ''));

    if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
        InvestorService::jsonError('আপনার পূর্ণ নাম সঠিকভাবে লিখুন।', 422);
    }
    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
        InvestorService::jsonError('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।', 422);
    }
    if (mb_strlen($address) < 3 || mb_strlen($address) > 500) {
        InvestorService::jsonError('আপনার ঠিকানা লিখুন।', 422);
    }
    if (mb_strlen($leadNote) > 500) {
        InvestorService::jsonError('মন্তব্য সর্বোচ্চ ৫০০ অক্ষরের মধ্যে রাখুন।', 422);
    }

    $settings = $pdo->query('SELECT registration_status FROM investor_settings WHERE id = 1 LIMIT 1')->fetch();
    if (!$settings || $settings['registration_status'] !== 'open') {
        InvestorService::jsonError('আবেদন গ্রহণ বর্তমানে সাময়িকভাবে বন্ধ রয়েছে।', 403);
    }

    $dupMsg = InvestorService::findDuplicateIdentityMessage($pdo, $phone);
    if ($dupMsg !== null) {
        InvestorService::jsonError($dupMsg, 409);
    }

    $uDupStmt = $pdo->prepare('SELECT id FROM users WHERE phone = :p LIMIT 1');
    $uDupStmt->execute([':p' => $phone]);
    if ($uDupStmt->fetchColumn()) {
        InvestorService::jsonError('এই মোবাইল নম্বর দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট রয়েছে। অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।', 409);
    }

    $pdo->beginTransaction();
    $userId = InvestorService::ensureInvestorUser($pdo, [
        'full_name'   => $fullName,
        'phone'       => $phone,
        'address'     => $address,
        'allow_login' => 0,
    ], false);

    $ins = $pdo->prepare(
        "INSERT INTO investors (
            user_id, address, source, added_by_admin_id, status, expires_at
        ) VALUES (
            :user_id, :address, 'website', NULL, 'lead', NOW()
        )"
    );
    $ins->execute([
        ':user_id' => $userId,
        ':address' => $address,
    ]);

    $leadId = (int) $pdo->lastInsertId();
    if ($leadNote !== '') {
        InvestorService::insertInvestorNote($pdo, $leadId, null, 'note', 'none', $leadNote);
    }
    InvestorService::writeAuditLog($pdo, null, 'public_lead_submitted', $leadId, ['phone' => $phone]);
    $pdo->commit();

    InvestorService::jsonResponse([
        'ok'      => true,
        'lead_id' => $leadId,
        'message' => 'ধন্যবাদ! আপনার তথ্য আমাদের কাছে পৌঁছেছে। অ্যাডমিন টিম শীঘ্রই কল করে বিস্তারিত জানাবেন ও কনফার্ম করবেন।',
    ], 201);
} catch (PDOException $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ((string) $e->getCode() === '23000') {
        InvestorService::jsonError('এই মোবাইল নম্বর দিয়ে ইতিমধ্যে আবেদন করা হয়েছে।', 409);
    }
    error_log('Public lead PDO error: ' . $e->getMessage());
    InvestorService::jsonError('তথ্য জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($e instanceof RuntimeException && (int) $e->getCode() === 409) {
        InvestorService::jsonError($e->getMessage(), 409);
    }
    error_log('Public lead error: ' . $e->getMessage());
    InvestorService::jsonError('তথ্য প্রক্রিয়াকরণে সমস্যা হয়েছে।', 500);
}

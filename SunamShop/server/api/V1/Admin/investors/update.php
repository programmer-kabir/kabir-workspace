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
$leadNote = trim((string) ($body['lead_note'] ?? ''));
$guardianName = trim((string) ($body['guardian_name'] ?? ''));
$nidNumber = InvestorService::normalizeNidNumber((string) ($body['nid_number'] ?? ''));
$emailRaw = trim((string) ($body['email'] ?? ''));
$email = $emailRaw === '' ? null : $emailRaw;
$nomineeName = trim((string) ($body['nominee_name'] ?? ''));
$nomineeRelation = trim((string) ($body['nominee_relation'] ?? ''));
$nomineeNidPhone = trim((string) ($body['nominee_nid_phone'] ?? ''));
$newPassword = (string) ($body['password'] ?? '');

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

$storedFiles = [];
$kycDir = InvestorService::kycDocsPath();

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
    $stmt->execute([':id' => $investorId]);
    $investor = $stmt->fetch();

    if (!$investor) {
        $pdo->rollBack();
        Response::error('ইনভেস্টর পাওয়া যায়নি।', 404);
    }

    if ($investor['status'] === 'approved') {
        if (mb_strlen($guardianName) < 2 || $nidNumber === '' || mb_strlen($nomineeName) < 2 || mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeNidPhone) < 6) {
            $pdo->rollBack();
            Response::error('অনুমোদিত ইনভেস্টরের পিতা/স্বামীর নাম, এনআইডি এবং নমিনি তথ্য খালি রাখা যাবে না।', 422);
        }
    }

    $dupMsg = InvestorService::findDuplicateIdentityMessage($pdo, $phone, $nidNumber, $investorId);
    if ($dupMsg !== null) {
        $pdo->rollBack();
        Response::error($dupMsg, 409);
    }

    $photoFile = (string) ($investor['investor_photo'] ?? '');
    $nidFrontFile = (string) ($investor['nid_front'] ?? '');
    $nidBackFile = (string) ($investor['nid_back'] ?? '');

    if (!empty($_FILES['investor_photo']) && ($_FILES['investor_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $photoFile = InvestorService::sanitizeAndStoreImage($_FILES['investor_photo'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $photoFile;
    }
    if (!empty($_FILES['nid_front']) && ($_FILES['nid_front']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $nidFrontFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_front'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidFrontFile;
    }
    if (!empty($_FILES['nid_back']) && ($_FILES['nid_back']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        $nidBackFile = InvestorService::sanitizeAndStoreImage($_FILES['nid_back'], $kycDir);
        $storedFiles[] = $kycDir . DIRECTORY_SEPARATOR . $nidBackFile;
    }

    $passwordHash = (string) ($investor['password_hash'] ?? '');
    if ($newPassword !== '') {
        $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);
    }

    $upd = $pdo->prepare(
        "UPDATE investors
         SET full_name = :full_name,
             phone = :phone,
             address = :address,
             lead_note = :lead_note,
             guardian_name = :guardian_name,
             nid_number = :nid_number,
             email = :email,
             nominee_name = :nominee_name,
             nominee_relation = :nominee_relation,
             nominee_nid_phone = :nominee_nid_phone,
             investor_photo = :investor_photo,
             nid_front = :nid_front,
             nid_back = :nid_back,
             password_hash = :password_hash,
             updated_at = NOW()
         WHERE id = :id"
    );
    $upd->execute([
        ':full_name'         => $fullName,
        ':phone'             => $phone,
        ':address'           => $address,
        ':lead_note'         => $leadNote !== '' ? $leadNote : null,
        ':guardian_name'     => $guardianName,
        ':nid_number'        => $nidNumber,
        ':email'             => $email,
        ':nominee_name'      => $nomineeName,
        ':nominee_relation'  => $nomineeRelation,
        ':nominee_nid_phone' => $nomineeNidPhone,
        ':investor_photo'    => $photoFile,
        ':nid_front'         => $nidFrontFile,
        ':nid_back'          => $nidBackFile,
        ':password_hash'     => $passwordHash,
        ':id'                => $investorId,
    ]);

    InvestorService::writeAuditLog($pdo, $adminId, 'admin_update_investor', $investorId, [
        'status'           => $investor['status'],
        'password_changed' => $newPassword !== '',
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

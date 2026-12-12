<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

$pdo = null;
$newPhotoPath = null;

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, false);
    $adminId = (int) $admin['id'];
    $isSuper = ($admin['role'] ?? '') === 'super_admin';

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
    $phone = normalize_bd_phone((string) ($body['phone'] ?? ''));
    $address = trim((string) ($body['address'] ?? ''));
    $leadNote = trim((string) ($body['lead_note'] ?? ''));

    $guardianName = trim((string) ($body['guardian_name'] ?? ''));
    $nidNumber = normalize_nid_number((string) ($body['nid_number'] ?? ''));
    $emailRaw = trim((string) ($body['email'] ?? ''));
    $email = $emailRaw === '' ? null : $emailRaw;
    $nomineeName = trim((string) ($body['nominee_name'] ?? ''));
    $nomineeRelation = trim((string) ($body['nominee_relation'] ?? ''));
    $nomineeNidPhone = trim((string) ($body['nominee_nid_phone'] ?? ''));
    $removePhoto = ((string) ($body['remove_photo'] ?? '0')) === '1';

    if ($investorId <= 0) {
        json_error('Invalid investor ID.', 422);
    }
    if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
        json_error('পূর্ণ নাম সঠিকভাবে লিখুন।', 422);
    }
    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
        json_error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 422);
    }
    if (mb_strlen($address) < 3 || mb_strlen($address) > 500) {
        json_error('ঠিকানা লিখুন।', 422);
    }
    if (mb_strlen($leadNote) > 500) {
        json_error('মন্তব্য সর্বোচ্চ ৫০০ অক্ষরের মধ্যে রাখুন।', 422);
    }
    if ($nidNumber !== '' && preg_match('/^(?:\d{10}|\d{13}|\d{17})$/', $nidNumber) !== 1) {
        json_error('এনআইডি নম্বর অবশ্যই ১০, ১৩ বা ১৭ ডিজিটের হতে হবে।', 422);
    }
    if ($email !== null && (mb_strlen($email) > 120 || filter_var($email, FILTER_VALIDATE_EMAIL) === false)) {
        json_error('সঠিক ইমেইল ঠিকানা দিন অথবা খালি রাখুন।', 422);
    }
    if (mb_strlen($guardianName) > 150 || mb_strlen($nomineeName) > 150 || mb_strlen($nomineeRelation) > 80 || mb_strlen($nomineeNidPhone) > 40) {
        json_error('প্রদত্ত তথ্যের দৈর্ঘ্য সীমা অতিক্রম করেছে।', 422);
    }

    $pdo->beginTransaction();

    $stmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id FOR UPDATE');
    $stmt->execute([':id' => $investorId]);
    $investor = $stmt->fetch();

    if (!$investor) {
        $pdo->rollBack();
        json_error('ইনভেস্টর বা লিড পাওয়া যায়নি।', 404);
    }

    if (!$isSuper) {
        $ownerId = (int) ($investor['added_by_admin_id'] ?? 0);
        if ($ownerId <= 0 || $ownerId !== $adminId) {
            $pdo->rollBack();
            json_error('আপনি শুধুমাত্র আপনার নিজের যুক্ত করা লিড এডিট করতে পারবেন।', 403);
        }
        if ($investor['status'] === 'approved') {
            $pdo->rollBack();
            json_error('অনুমোদিত ইনভেস্টরের তথ্য শুধুমাত্র সুপার অ্যাডমিন এডিট করতে পারবেন।', 403);
        }
    }

    if ($investor['status'] === 'approved') {
        if (mb_strlen($guardianName) < 2) {
            $pdo->rollBack();
            json_error('অনুমোদিত ইনভেস্টরের পিতা/স্বামীর নাম খালি রাখা যাবে না।', 422);
        }
        if ($nidNumber === '') {
            $pdo->rollBack();
            json_error('অনুমোদিত ইনভেস্টরের এনআইডি নম্বর খালি রাখা যাবে না।', 422);
        }
        if (mb_strlen($nomineeName) < 2 || mb_strlen($nomineeRelation) < 2 || mb_strlen($nomineeNidPhone) < 6) {
            $pdo->rollBack();
            json_error('অনুমোদিত ইনভেস্টরের নমিনি তথ্য খালি রাখা যাবে না।', 422);
        }
    }

    assert_unique_investor_identity($pdo, $phone, $nidNumber, $investorId);

    $oldPhoto = (string) ($investor['investor_photo'] ?? '');
    $nextPhoto = $oldPhoto;
    $deleteOldPhoto = false;

    if (!empty($_FILES['investor_photo']) && ($_FILES['investor_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        try {
            $nextPhoto = sanitize_and_store_image($_FILES['investor_photo'], KYC_DOCS_PATH);
            $newPhotoPath = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $nextPhoto;
            $deleteOldPhoto = ($oldPhoto !== '' && $oldPhoto !== $nextPhoto);
        } catch (RuntimeException $fileErr) {
            $pdo->rollBack();
            json_error($fileErr->getMessage(), 422);
        }
    } elseif ($removePhoto) {
        $nextPhoto = '';
        $deleteOldPhoto = ($oldPhoto !== '');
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
        ':investor_photo'    => $nextPhoto,
        ':id'                => $investorId,
    ]);

    write_audit_log($pdo, $adminId, 'admin_update_investor', $investorId, [
        'status'        => $investor['status'],
        'photo_updated' => $newPhotoPath !== null || ($removePhoto && $oldPhoto !== ''),
    ]);

    $pdo->commit();

    if ($deleteOldPhoto) {
        $safeOld = basename($oldPhoto);
        $oldPath = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $safeOld;
        if (is_file($oldPath)) {
            @unlink($oldPath);
        }
    }

    json_response([
        'ok'                 => true,
        'investor_id'        => $investorId,
        'has_investor_photo' => $nextPhoto !== '',
        'message'            => "{$fullName}-এর তথ্য সফলভাবে আপডেট হয়েছে।",
    ]);
} catch (PDOException $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($newPhotoPath !== null && is_file($newPhotoPath)) {
        @unlink($newPhotoPath);
    }
    if ((string) $e->getCode() === '23000') {
        json_error('এই মোবাইল নম্বর বা এনআইডি নম্বরটি ইতিমধ্যে অন্য একটি রেকর্ডে রয়েছে।', 409);
    }
    error_log('Admin update_investor PDO error: ' . $e->getMessage());
    json_error('তথ্য আপডেট করা যায়নি।', 500);
} catch (Throwable $e) {
    if ($pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    if ($newPhotoPath !== null && is_file($newPhotoPath)) {
        @unlink($newPhotoPath);
    }
    error_log('Admin update_investor error: ' . $e->getMessage());
    json_error('তথ্য আপডেট করতে সমস্যা হয়েছে।', 500);
}

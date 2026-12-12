<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

$storedPhotoPath = null;

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, false);

    // Support both multipart/form-data (with optional profile photo) and JSON payloads
    $body = $_POST;
    if ($body === []) {
        $raw = file_get_contents('php://input');
        $decoded = json_decode($raw ?: '', true);
        if (is_array($decoded)) {
            $body = $decoded;
        }
    }

    $fullName = trim((string) ($body['full_name'] ?? ''));
    $phone = normalize_bd_phone((string) ($body['phone'] ?? ''));
    $address = trim((string) ($body['address'] ?? ''));
    $leadNote = trim((string) ($body['lead_note'] ?? ''));

    if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
        json_error('পূর্ণ নাম সঠিকভাবে লিখুন।', 422);
    }
    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
        json_error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন।', 422);
    }
    if (mb_strlen($address) < 3 || mb_strlen($address) > 500) {
        json_error('ঠিকানা লিখুন।', 422);
    }

    assert_unique_investor_identity($pdo, $phone);

    $investorPhotoFile = '';
    if (!empty($_FILES['investor_photo']) && ($_FILES['investor_photo']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE) {
        try {
            $investorPhotoFile = sanitize_and_store_image($_FILES['investor_photo'], KYC_DOCS_PATH);
            $storedPhotoPath = KYC_DOCS_PATH . DIRECTORY_SEPARATOR . $investorPhotoFile;
        } catch (RuntimeException $fileErr) {
            json_error($fileErr->getMessage(), 422);
        }
    }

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
        ':admin_id'       => (int) $admin['id'],
        ':ip_address'     => get_client_ip(),
    ]);

    $leadId = (int) $pdo->lastInsertId();
    if ($leadNote !== '') {
        insert_investor_note($pdo, $leadId, (int) $admin['id'], 'note', 'none', $leadNote, null, false);
    }
    write_audit_log($pdo, (int) $admin['id'], 'admin_add_lead', $leadId, [
        'added_by'           => $admin['name'],
        'has_investor_photo' => $investorPhotoFile !== '',
    ]);

    json_response([
        'ok'                 => true,
        'lead_id'            => $leadId,
        'has_investor_photo' => $investorPhotoFile !== '',
        'message'            => 'নতুন আগ্রহী ব্যক্তি আপনার নামে তালিকায় যুক্ত হয়েছে।',
    ], 201);
} catch (PDOException $e) {
    if ($storedPhotoPath !== null && is_file($storedPhotoPath)) {
        @unlink($storedPhotoPath);
    }
    if ((string) $e->getCode() === '23000') {
        json_error('এই মোবাইল নম্বরটি ইতিমধ্যে তালিকায় রয়েছে।', 409);
    }
    error_log('Admin add_lead PDO error: ' . $e->getMessage());
    json_error('এন্ট্রি সেভ করা যায়নি।', 500);
} catch (Throwable $e) {
    if ($storedPhotoPath !== null && is_file($storedPhotoPath)) {
        @unlink($storedPhotoPath);
    }
    error_log('Admin add_lead error: ' . $e->getMessage());
    json_error('এন্ট্রি প্রক্রিয়াকরণে সমস্যা হয়েছে।', 500);
}

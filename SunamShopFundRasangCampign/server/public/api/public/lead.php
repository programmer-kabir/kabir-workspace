<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

try {
    $pdo = get_db();
    enforce_rate_limit($pdo, 'public_lead', 10, 600);

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $fullName = trim((string) ($body['full_name'] ?? ''));
    $phone = preg_replace('/\s+/', '', trim((string) ($body['phone'] ?? '')));
    $address = trim((string) ($body['address'] ?? ''));
    $leadNote = trim((string) ($body['lead_note'] ?? ''));

    if (mb_strlen($fullName) < 2 || mb_strlen($fullName) > 150) {
        json_error('আপনার পূর্ণ নাম সঠিকভাবে লিখুন।', 422);
    }
    if (preg_match('/^01[3-9][0-9]{8}$/', $phone) !== 1) {
        json_error('সঠিক ১১ ডিজিটের মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।', 422);
    }
    if (mb_strlen($address) < 3 || mb_strlen($address) > 500) {
        json_error('আপনার ঠিকানা লিখুন।', 422);
    }
    if (mb_strlen($leadNote) > 500) {
        json_error('মন্তব্য সর্বোচ্চ ৫০০ অক্ষরের মধ্যে রাখুন।', 422);
    }

    $settings = $pdo->query('SELECT registration_status FROM settings WHERE id = 1 LIMIT 1')->fetch();
    if (!$settings || $settings['registration_status'] !== 'open') {
        json_error('আবেদন গ্রহণ বর্তমানে সাময়িকভাবে বন্ধ রয়েছে।', 403);
    }

    $dupStmt = $pdo->prepare(
        "SELECT id, status FROM investors WHERE phone = :phone AND status IN ('lead', 'pending', 'approved') LIMIT 1"
    );
    $dupStmt->execute([':phone' => $phone]);
    $existing = $dupStmt->fetch();
    if ($existing) {
        $msg = $existing['status'] === 'approved'
            ? 'এই মোবাইল নম্বরটি ইতিমধ্যে অনুমোদিত ফাউন্ডার ইনভেস্টর হিসেবে নিবন্ধিত আছে।'
            : 'এই মোবাইল নম্বর দিয়ে ইতিমধ্যে তথ্য জমা দেওয়া হয়েছে। আমাদের প্রতিনিধি শীঘ্রই যোগাযোগ করবেন।';
        json_error($msg, 409);
    }

    $ins = $pdo->prepare(
        "INSERT INTO investors (
            full_name, phone, address, lead_note, source, added_by_admin_id,
            ip_address, status, expires_at
        ) VALUES (
            :full_name, :phone, :address, :lead_note, 'website', NULL,
            :ip_address, 'lead', NOW()
        )"
    );
    $ins->execute([
        ':full_name'  => $fullName,
        ':phone'      => $phone,
        ':address'    => $address,
        ':lead_note'  => $leadNote !== '' ? $leadNote : null,
        ':ip_address' => get_client_ip(),
    ]);

    $leadId = (int) $pdo->lastInsertId();
    write_audit_log($pdo, null, 'public_lead_submitted', $leadId, ['phone' => $phone]);

    json_response([
        'ok'      => true,
        'lead_id' => $leadId,
        'message' => 'ধন্যবাদ! আপনার তথ্য আমাদের কাছে পৌঁছেছে। অ্যাডমিন টিম শীঘ্রই কল করে বিস্তারিত জানাবেন ও কনফার্ম করবেন।',
    ], 201);
} catch (PDOException $e) {
    if ((string) $e->getCode() === '23000') {
        json_error('এই মোবাইল নম্বর দিয়ে ইতিমধ্যে আবেদন করা হয়েছে।', 409);
    }
    error_log('Public lead PDO error: ' . $e->getMessage());
    json_error('তথ্য জমা দেওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
} catch (Throwable $e) {
    error_log('Public lead error: ' . $e->getMessage());
    json_error('তথ্য প্রক্রিয়াকরণে সমস্যা হয়েছে।', 500);
}

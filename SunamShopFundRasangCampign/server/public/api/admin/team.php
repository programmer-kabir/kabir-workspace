<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

send_cors_headers();
$pdo = get_db();
$admin = require_admin_session_record($pdo, true); // Super Admin only
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($method === 'GET') {
    $globalTarget = get_global_daily_lead_target($pdo);
    $tz = new DateTimeZone('Asia/Dhaka');
    $todayStart = (new DateTimeImmutable('today', $tz))->format('Y-m-d 00:00:00');
    $todayEnd = (new DateTimeImmutable('tomorrow', $tz))->format('Y-m-d 00:00:00');

    $stmt = $pdo->prepare(
        "SELECT a.id, a.name, a.designation, a.email, a.role, a.is_active, a.daily_target, a.created_at,
                COUNT(i.id) AS total_added,
                SUM(CASE WHEN i.created_at >= :ts AND i.created_at < :te THEN 1 ELSE 0 END) AS today_added,
                SUM(CASE WHEN i.status = 'lead' THEN 1 ELSE 0 END) AS lead_count,
                SUM(CASE WHEN i.status = 'approved' THEN 1 ELSE 0 END) AS approved_count
         FROM admins a
         LEFT JOIN investors i ON i.added_by_admin_id = a.id
         GROUP BY a.id
         ORDER BY FIELD(a.role, 'super_admin', 'normal_admin'), a.id ASC"
    );
    $stmt->execute([':ts' => $todayStart, ':te' => $todayEnd]);
    $rows = $stmt->fetchAll();

    foreach ($rows as &$r) {
        $custom = $r['daily_target'] !== null ? (int) $r['daily_target'] : null;
        $r['daily_target'] = $custom;
        $r['effective_daily_target'] = ($custom !== null && $custom > 0) ? $custom : $globalTarget;
        $r['today_added'] = (int) ($r['today_added'] ?? 0);
    }
    unset($r);

    json_response([
        'ok'                  => true,
        'global_daily_target' => $globalTarget,
        'teams'               => $rows,
    ]);
}

if ($method === 'POST') {
    verify_csrf_token();

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $action = trim((string) ($body['action'] ?? 'create'));

    if ($action === 'toggle_active') {
        $targetId = (int) ($body['admin_id'] ?? 0);
        if ($targetId <= 0 || $targetId === (int) $admin['id']) {
            json_error('নিজের অ্যাকাউন্ট বা অবৈধ অ্যাডমিন পরিবর্তন করা যাবে না।', 422);
        }

        $targetStmt = $pdo->prepare('SELECT id, role, is_active FROM admins WHERE id = :id LIMIT 1');
        $targetStmt->execute([':id' => $targetId]);
        $target = $targetStmt->fetch();
        if (!$target || $target['role'] === 'super_admin') {
            json_error('শুধুমাত্র নরমাল অ্যাডমিনের স্ট্যাটাস পরিবর্তন করা যাবে।', 403);
        }

        $nextActive = ((int) $target['is_active'] === 1) ? 0 : 1;
        $upd = $pdo->prepare('UPDATE admins SET is_active = :active WHERE id = :id');
        $upd->execute([':active' => $nextActive, ':id' => $targetId]);

        write_audit_log($pdo, (int) $admin['id'], 'super_admin_toggle_staff', null, [
            'target_admin_id' => $targetId,
            'is_active'       => $nextActive,
        ]);

        json_response([
            'ok'        => true,
            'is_active' => $nextActive,
            'message'   => $nextActive === 1 ? 'অ্যাডমিন সক্রিয় করা হয়েছে।' : 'অ্যাডমিন নিষ্ক্রিয় করা হয়েছে।',
        ]);
    }

    if ($action === 'set_target') {
        $targetId = (int) ($body['admin_id'] ?? 0);
        $rawTarget = trim((string) ($body['daily_target'] ?? ''));
        $customTarget = null;
        if ($rawTarget !== '') {
            $customTarget = (int) $rawTarget;
            if ($customTarget < 1 || $customTarget > 500) {
                json_error('দৈনিক টার্গেট ১ থেকে ৫০০-এর মধ্যে হতে হবে (অথবা খালি রাখলে ডিফল্ট ১০ ধরবে)।', 422);
            }
        }

        $targetStmt = $pdo->prepare('SELECT id, role, name FROM admins WHERE id = :id LIMIT 1');
        $targetStmt->execute([':id' => $targetId]);
        $target = $targetStmt->fetch();
        if (!$target || $target['role'] !== 'normal_admin') {
            json_error('শুধুমাত্র নরমাল অ্যাডমিনের ডেইলি টার্গেট পরিবর্তন করা যাবে।', 403);
        }

        $upd = $pdo->prepare('UPDATE admins SET daily_target = :dt WHERE id = :id');
        $upd->execute([':dt' => $customTarget, ':id' => $targetId]);

        write_audit_log($pdo, (int) $admin['id'], 'super_admin_set_staff_target', null, [
            'target_admin_id' => $targetId,
            'daily_target'    => $customTarget,
        ]);

        json_response([
            'ok'           => true,
            'daily_target' => $customTarget,
            'message'      => $customTarget !== null
                ? "{$target['name']}-এর দৈনিক টার্গেট {$customTarget} সেট হয়েছে।"
                : "{$target['name']}-এর জন্য গ্লোবাল ডিফল্ট টার্গেট চালু হয়েছে।",
        ]);
    }

    // Create new admin (normal_admin or super_admin)
    $name = trim((string) ($body['name'] ?? ''));
    $designation = trim((string) ($body['designation'] ?? 'Field Coordinator'));
    $role = trim((string) ($body['role'] ?? 'normal_admin'));
    $email = trim((string) ($body['email'] ?? ''));
    $password = (string) ($body['password'] ?? '');
    $rawCreateTarget = trim((string) ($body['daily_target'] ?? ''));
    $createTarget = $rawCreateTarget !== '' ? (int) $rawCreateTarget : null;
    if (!in_array($role, ['normal_admin', 'super_admin'], true)) {
        json_error('সঠিক অ্যাডমিন রোল নির্বাচন করুন।', 422);
    }
    if ($createTarget !== null && ($createTarget < 1 || $createTarget > 500)) {
        json_error('দৈনিক টার্গেট ১ থেকে ৫০০-এর মধ্যে হতে হবে।', 422);
    }

    if (mb_strlen($name) < 2 || mb_strlen($designation) < 2) {
        json_error('নাম এবং পদবি সঠিকভাবে লিখুন।', 422);
    }
    if (filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
        json_error('সঠিক ইমেইল ঠিকানা দিন।', 422);
    }
    if (strlen($password) < 6) {
        json_error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 422);
    }

    $dup = $pdo->prepare('SELECT id FROM admins WHERE email = :email LIMIT 1');
    $dup->execute([':email' => $email]);
    if ($dup->fetch()) {
        json_error('এই ইমেইল দিয়ে ইতিমধ্যে একজন অ্যাডমিন রয়েছেন।', 409);
    }

    $ins = $pdo->prepare(
        "INSERT INTO admins (name, designation, email, role, is_active, daily_target, password_hash)
         VALUES (:name, :designation, :email, :role, 1, :daily_target, :hash)"
    );
    $ins->execute([
        ':name'         => $name,
        ':designation'  => $designation,
        ':email'        => $email,
        ':role'         => $role,
        ':daily_target' => $createTarget,
        ':hash'         => password_hash($password, PASSWORD_DEFAULT),
    ]);

    $newId = (int) $pdo->lastInsertId();
    write_audit_log($pdo, (int) $admin['id'], 'super_admin_create_staff', null, [
        'new_admin_id' => $newId,
        'email'        => $email,
        'role'         => $role,
    ]);

    $roleLabel = $role === 'super_admin' ? 'Super Admin' : 'Normal Admin';
    json_response([
        'ok'      => true,
        'message' => "{$roleLabel} ({$name}) সফলভাবে তৈরি হয়েছে।",
    ], 201);
}

json_error('Method not allowed.', 405);

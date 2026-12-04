<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';
require_once dirname(__DIR__, 3) . '/includes/site_content.php';

send_cors_headers();
$pdo = get_db();
$admin = require_admin_session_record($pdo, true);
$adminId = (int) $admin['id'];

$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');

function mask_secret_key(string $key): string
{
    $len = strlen($key);
    if ($len === 0) return '';
    if ($len <= 8) return str_repeat('*', $len);
    return substr($key, 0, 4) . str_repeat('*', $len - 8) . substr($key, -4);
}

if ($method === 'GET') {
    $row = $pdo->query(
        'SELECT target_amount, total_slots, per_slot_amount, daily_lead_target, bank_info, bkash_info,
                gemini_api_key, gemini_model, registration_status, updated_at
         FROM settings WHERE id = 1 LIMIT 1'
    )->fetch();

    $rawKey = trim((string) ($row['gemini_api_key'] ?? ''));

    json_response([
        'ok'       => true,
        'settings' => [
            'target_amount'        => (float) $row['target_amount'],
            'total_slots'          => (int) $row['total_slots'],
            'per_slot_amount'      => (float) $row['per_slot_amount'],
            'daily_lead_target'    => max(1, (int) ($row['daily_lead_target'] ?? 10)),
            'registration_status'  => $row['registration_status'],
            'bank_info'            => json_decode((string) $row['bank_info'], true) ?: [],
            'bkash_info'           => json_decode((string) $row['bkash_info'], true) ?: [],
            'has_gemini_api_key'   => $rawKey !== '',
            'gemini_api_key_mask'  => mask_secret_key($rawKey),
            'gemini_model'         => (string) ($row['gemini_model'] ?: 'gemini-3.5-flash-lite'),
            'site_content'         => load_site_content($pdo),
            'default_site_content' => get_default_site_content(),
            'updated_at'           => $row['updated_at'],
        ],
    ]);
}

if ($method === 'POST') {
    verify_csrf_token();

    $raw = file_get_contents('php://input');
    $body = json_decode($raw ?: '', true);
    if (!is_array($body)) {
        $body = $_POST;
    }

    $action = trim((string) ($body['action'] ?? 'save_general'));

    if ($action === 'save_site_content' || $action === 'reset_site_content') {
        $nextContent = $action === 'reset_site_content'
            ? get_default_site_content()
            : merge_site_content(is_array($body['site_content'] ?? null) ? $body['site_content'] : []);

        $encoded = json_encode($nextContent, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        try {
            $upd = $pdo->prepare('UPDATE settings SET site_content = :sc WHERE id = 1');
            $upd->execute([':sc' => $action === 'reset_site_content' ? null : $encoded]);
        } catch (PDOException $e) {
            if (str_contains($e->getMessage(), 'Unknown column')) {
                $pdo->exec('ALTER TABLE `settings` ADD COLUMN `site_content` LONGTEXT NULL DEFAULT NULL AFTER `registration_status`');
                $upd = $pdo->prepare('UPDATE settings SET site_content = :sc WHERE id = 1');
                $upd->execute([':sc' => $action === 'reset_site_content' ? null : $encoded]);
            } else {
                throw $e;
            }
        }

        write_audit_log($pdo, $adminId, "admin_{$action}", null);

        json_response([
            'ok'           => true,
            'site_content' => $nextContent,
            'message'      => $action === 'reset_site_content'
                ? 'সাইটের সকল লেখা ডিফল্ট অবস্থায় ফিরিয়ে আনা হয়েছে।'
                : 'সাইটের ব্যানার ও সেকশনের লেখাগুলো সফলভাবে আপডেট হয়েছে।',
        ]);
    }

    $regStatus = ($body['registration_status'] ?? '') === 'closed' ? 'closed' : 'open';
    $bankInfo = is_array($body['bank_info'] ?? null) ? $body['bank_info'] : [];
    $bkashInfo = is_array($body['bkash_info'] ?? null) ? $body['bkash_info'] : [];

    $newGeminiKey = trim((string) ($body['gemini_api_key'] ?? ''));
    $geminiModel = trim((string) ($body['gemini_model'] ?? 'gemini-3.5-flash-lite'));
    if ($geminiModel === '') {
        $geminiModel = 'gemini-3.5-flash-lite';
    }
    $dailyLeadTarget = (int) ($body['daily_lead_target'] ?? 10);
    if ($dailyLeadTarget < 1 || $dailyLeadTarget > 500) {
        json_error('দৈনিক বেস টার্গেট ১ থেকে ৫০০-এর মধ্যে হতে হবে।', 422);
    }

    $cleanBank = [
        'bank_name'      => trim((string) ($bankInfo['bank_name'] ?? '')),
        'branch'         => trim((string) ($bankInfo['branch'] ?? '')),
        'account_name'   => trim((string) ($bankInfo['account_name'] ?? '')),
        'account_number' => trim((string) ($bankInfo['account_number'] ?? '')),
        'routing_number' => trim((string) ($bankInfo['routing_number'] ?? '')),
    ];

    $cleanBkash = [
        'bkash_merchant' => trim((string) ($bkashInfo['bkash_merchant'] ?? '')),
        'nagad_merchant' => trim((string) ($bkashInfo['nagad_merchant'] ?? '')),
        'reference_note' => trim((string) ($bkashInfo['reference_note'] ?? '')),
    ];

    $setClauses = [
        'registration_status = :reg_status',
        'bank_info = :bank_info',
        'bkash_info = :bkash_info',
        'daily_lead_target = :daily_target',
        'gemini_model = :gemini_model',
    ];
    $execParams = [
        ':reg_status'   => $regStatus,
        ':bank_info'    => json_encode($cleanBank, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ':bkash_info'   => json_encode($cleanBkash, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ':daily_target' => $dailyLeadTarget,
        ':gemini_model' => $geminiModel,
    ];
    if ($newGeminiKey !== '') {
        $setClauses[] = 'gemini_api_key = :gemini_key';
        $execParams[':gemini_key'] = $newGeminiKey;
    }

    $upd = $pdo->prepare('UPDATE settings SET ' . implode(', ', $setClauses) . ' WHERE id = 1');
    $upd->execute($execParams);

    write_audit_log($pdo, $adminId, 'admin_update_settings', null, [
        'registration_status' => $regStatus,
        'daily_lead_target'   => $dailyLeadTarget,
        'gemini_key_updated'  => $newGeminiKey !== '',
    ]);

    json_response([
        'ok'      => true,
        'message' => 'সিস্টেম সেটিংস সফলভাবে আপডেট করা হয়েছে।',
    ]);
}

json_error('Method not allowed.', 405);

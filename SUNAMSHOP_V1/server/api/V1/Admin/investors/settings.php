<?php

declare(strict_types=1);

$user = AuthMiddleware::requireAuth('admin');
$method = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo = Database::connection();
$adminId = (int) $user['id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($user, ['investor.view', 'investor.manage']);
    $row = $pdo->query(
        'SELECT target_amount, total_slots, per_slot_amount, daily_lead_target, bank_info, bkash_info,
                registration_status, updated_at
         FROM investor_settings WHERE id = 1 LIMIT 1'
    )->fetch();

    if (!$row) {
        Response::error('Investor settings row missing.', 404);
    }

    Response::json([
        'target_amount'        => (float) $row['target_amount'],
        'total_slots'          => (int) $row['total_slots'],
        'per_slot_amount'      => (float) $row['per_slot_amount'],
        'daily_lead_target'    => max(1, (int) ($row['daily_lead_target'] ?? 10)),
        'registration_status'  => $row['registration_status'],
        'bank_info'            => json_decode((string) $row['bank_info'], true) ?: [],
        'bkash_info'           => json_decode((string) $row['bkash_info'], true) ?: [],
        'site_content'         => InvestorService::loadSiteContent($pdo),
        'default_site_content' => InvestorService::getDefaultSiteContent(),
        'updated_at'           => $row['updated_at'],
    ]);
}

if ($method === 'PUT' || $method === 'POST') {
    PermissionMiddleware::requirePermission($user, 'investor.manage');
    $body = Response::requestJson();
    $action = trim((string) ($body['action'] ?? 'save_general'));

    if ($action === 'save_site_content' || $action === 'reset_site_content') {
        $nextContent = $action === 'reset_site_content'
            ? InvestorService::getDefaultSiteContent()
            : InvestorService::mergeSiteContent(is_array($body['site_content'] ?? null) ? $body['site_content'] : []);

        $encoded = json_encode($nextContent, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $pdo->prepare('UPDATE investor_settings SET site_content = :sc WHERE id = 1')
            ->execute([':sc' => $action === 'reset_site_content' ? null : $encoded]);

        InvestorService::writeAuditLog($pdo, $adminId, "admin_{$action}", null);
        Response::json([
            'site_content' => $nextContent,
            'message'      => $action === 'reset_site_content'
                ? 'ইনভেস্টর পোর্টালের লেখা ডিফল্ট অবস্থায় ফিরিয়ে আনা হয়েছে।'
                : 'ইনভেস্টর পোর্টালের লেখাগুলো সফলভাবে আপডেট হয়েছে।',
        ]);
    }

    $regStatus = ($body['registration_status'] ?? '') === 'closed' ? 'closed' : 'open';
    $totalSlots = max(1, min(1000, (int) ($body['total_slots'] ?? 100)));
    $perSlotAmount = max(100, (float) ($body['per_slot_amount'] ?? 20000));
    $targetAmount = $totalSlots * $perSlotAmount;
    $dailyLeadTarget = max(1, min(500, (int) ($body['daily_lead_target'] ?? 10)));

    $bankInfo = is_array($body['bank_info'] ?? null) ? $body['bank_info'] : [];
    $bkashInfo = is_array($body['bkash_info'] ?? null) ? $body['bkash_info'] : [];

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

    $pdo->prepare(
        'UPDATE investor_settings
         SET registration_status = :reg_status,
             total_slots = :total_slots,
             per_slot_amount = :per_slot_amount,
             target_amount = :target_amount,
             daily_lead_target = :daily_target,
             bank_info = :bank_info,
             bkash_info = :bkash_info
         WHERE id = 1'
    )->execute([
        ':reg_status'      => $regStatus,
        ':total_slots'     => $totalSlots,
        ':per_slot_amount' => $perSlotAmount,
        ':target_amount'   => $targetAmount,
        ':daily_target'    => $dailyLeadTarget,
        ':bank_info'       => json_encode($cleanBank, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ':bkash_info'      => json_encode($cleanBkash, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
    ]);

    InvestorService::writeAuditLog($pdo, $adminId, 'admin_update_settings', null, [
        'registration_status' => $regStatus,
        'total_slots'         => $totalSlots,
        'per_slot_amount'     => $perSlotAmount,
    ]);

    Response::json(['message' => 'ইনভেস্টর ও শেয়ার সেটিংস সফলভাবে আপডেট হয়েছে।']);
}

Response::error('Method not allowed.', 405);

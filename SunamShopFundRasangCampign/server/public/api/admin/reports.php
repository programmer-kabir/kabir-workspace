<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

send_cors_headers();
require_method('GET');

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, true); // Super Admin only
    $adminId = (int) $admin['id'];

    $preset = (string) ($_GET['preset'] ?? '7d');
    $range = resolve_crm_date_range($preset, $_GET['from'] ?? null, $_GET['to'] ?? null);
    $export = strtolower(trim((string) ($_GET['export'] ?? '')));

    $perSlotAmount = (float) ($pdo->query('SELECT per_slot_amount FROM settings WHERE id = 1 LIMIT 1')->fetchColumn() ?: 20000);
    $globalDailyTarget = get_global_daily_lead_target($pdo);

    // 1. Daily Progress: Leads Created per Day (uses index idx_investors_created_status)
    $leadsDayStmt = $pdo->prepare(
        "SELECT DATE(created_at) AS d,
                COUNT(*) AS total_leads,
                SUM(CASE WHEN source = 'website' THEN 1 ELSE 0 END) AS website_leads,
                SUM(CASE WHEN source = 'admin' THEN 1 ELSE 0 END) AS admin_leads
         FROM investors
         WHERE created_at >= :start_dt AND created_at < :end_dt
         GROUP BY DATE(created_at)"
    );
    $leadsDayStmt->execute([
        ':start_dt' => $range['start_dt'],
        ':end_dt'   => $range['end_dt_excl'],
    ]);
    $leadsByDay = [];
    foreach ($leadsDayStmt->fetchAll() as $row) {
        $leadsByDay[(string) $row['d']] = $row;
    }

    // 2. Daily Progress: Approved Slots per Day (uses index idx_investors_approved_at)
    $confDayStmt = $pdo->prepare(
        "SELECT DATE(approved_at) AS d,
                COUNT(*) AS confirmed_slots
         FROM investors
         WHERE status = 'approved'
           AND approved_at IS NOT NULL
           AND approved_at >= :start_dt AND approved_at < :end_dt
         GROUP BY DATE(approved_at)"
    );
    $confDayStmt->execute([
        ':start_dt' => $range['start_dt'],
        ':end_dt'   => $range['end_dt_excl'],
    ]);
    $confByDay = [];
    foreach ($confDayStmt->fetchAll() as $row) {
        $confByDay[(string) $row['d']] = (int) $row['confirmed_slots'];
    }

    // 3. Daily Progress: Notes / Calls / Face-to-Face Logged per Day
    $notesDayStmt = $pdo->prepare(
        "SELECT DATE(created_at) AS d,
                COUNT(*) AS notes_logged,
                SUM(CASE WHEN note_type = 'face_to_face' THEN 1 ELSE 0 END) AS face_to_face_logged
         FROM investor_notes
         WHERE created_at >= :start_dt AND created_at < :end_dt
         GROUP BY DATE(created_at)"
    );
    $notesDayStmt->execute([
        ':start_dt' => $range['start_dt'],
        ':end_dt'   => $range['end_dt_excl'],
    ]);
    $notesByDay = [];
    foreach ($notesDayStmt->fetchAll() as $row) {
        $notesByDay[(string) $row['d']] = $row;
    }

    // Fill every contiguous day in Asia/Dhaka so zero-activity days are never skipped
    $dailyProgress = [];
    $periodTotals = [
        'total_leads'         => 0,
        'website_leads'       => 0,
        'admin_leads'         => 0,
        'confirmed_slots'     => 0,
        'confirmed_amount'    => 0.0,
        'notes_logged'        => 0,
        'face_to_face_logged' => 0,
    ];
    foreach ($range['days'] as $dayStr) {
        $lRow = $leadsByDay[$dayStr] ?? [];
        $nRow = $notesByDay[$dayStr] ?? [];
        $totL = (int) ($lRow['total_leads'] ?? 0);
        $webL = (int) ($lRow['website_leads'] ?? 0);
        $admL = (int) ($lRow['admin_leads'] ?? 0);
        $conf = (int) ($confByDay[$dayStr] ?? 0);
        $notes = (int) ($nRow['notes_logged'] ?? 0);
        $f2f = (int) ($nRow['face_to_face_logged'] ?? 0);
        $amount = $conf * $perSlotAmount;

        $dailyProgress[] = [
            'date'                => $dayStr,
            'total_leads'         => $totL,
            'website_leads'       => $webL,
            'admin_leads'         => $admL,
            'confirmed_slots'     => $conf,
            'confirmed_amount'    => $amount,
            'notes_logged'        => $notes,
            'face_to_face_logged' => $f2f,
        ];

        $periodTotals['total_leads'] += $totL;
        $periodTotals['website_leads'] += $webL;
        $periodTotals['admin_leads'] += $admL;
        $periodTotals['confirmed_slots'] += $conf;
        $periodTotals['confirmed_amount'] += $amount;
        $periodTotals['notes_logged'] += $notes;
        $periodTotals['face_to_face_logged'] += $f2f;
    }

    // 4. Per-Normal-Admin Report (separate derived aggregations to avoid JOIN double counting)
    $adminInvStmt = $pdo->prepare(
        "SELECT added_by_admin_id AS admin_id,
                COUNT(*) AS lifetime_leads,
                SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS lifetime_confirmed,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS lifetime_rejected,
                SUM(CASE WHEN status = 'lead' THEN 1 ELSE 0 END) AS open_leads,
                SUM(CASE WHEN created_at >= :today_s1 AND created_at < :today_e1 THEN 1 ELSE 0 END) AS today_leads,
                SUM(CASE WHEN created_at >= :start_dt1 AND created_at < :end_dt1 THEN 1 ELSE 0 END) AS period_leads,
                SUM(CASE WHEN status = 'approved' AND approved_at IS NOT NULL AND approved_at >= :start_dt2 AND approved_at < :end_dt2 THEN 1 ELSE 0 END) AS period_confirmed,
                SUM(CASE WHEN callback_status = 'scheduled' AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS pending_callbacks,
                SUM(CASE WHEN callback_status = 'scheduled' AND callback_at < NOW() AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS overdue_callbacks
         FROM investors
         GROUP BY added_by_admin_id"
    );
    $adminInvStmt->execute([
        ':today_s1'  => $range['today_start'],
        ':today_e1'  => $range['today_end'],
        ':start_dt1' => $range['start_dt'],
        ':end_dt1'   => $range['end_dt_excl'],
        ':start_dt2' => $range['start_dt'],
        ':end_dt2'   => $range['end_dt_excl'],
    ]);
    $invByAdmin = [];
    foreach ($adminInvStmt->fetchAll() as $row) {
        $key = $row['admin_id'] === null ? 'website_null' : (string) ((int) $row['admin_id']);
        $invByAdmin[$key] = $row;
    }

    $adminNotesStmt = $pdo->prepare(
        "SELECT admin_id,
                SUM(CASE WHEN created_at >= :today_s AND created_at < :today_e THEN 1 ELSE 0 END) AS today_notes,
                SUM(CASE WHEN note_type = 'call' THEN 1 ELSE 0 END) AS period_calls,
                SUM(CASE WHEN note_type = 'face_to_face' THEN 1 ELSE 0 END) AS period_face_to_face,
                COUNT(*) AS period_notes
         FROM investor_notes
         WHERE admin_id IS NOT NULL
           AND created_at >= :start_dt AND created_at < :end_dt
         GROUP BY admin_id"
    );
    $adminNotesStmt->execute([
        ':today_s'  => $range['today_start'],
        ':today_e'  => $range['today_end'],
        ':start_dt' => $range['start_dt'],
        ':end_dt'   => $range['end_dt_excl'],
    ]);
    $notesByAdmin = [];
    foreach ($adminNotesStmt->fetchAll() as $row) {
        $notesByAdmin[(string) ((int) $row['admin_id'])] = $row;
    }

    $adminsRows = $pdo->query(
        "SELECT id, name, designation, email, role, is_active, daily_target
         FROM admins
         ORDER BY FIELD(role, 'normal_admin', 'super_admin'), is_active DESC, id ASC"
    )->fetchAll();

    $normalAdminReport = [];
    $superAdminChannels = [];
    $normalTargetsMetToday = 0;
    $activeNormalCount = 0;

    foreach ($adminsRows as $adm) {
        $aid = (string) ((int) $adm['id']);
        $invStats = $invByAdmin[$aid] ?? [];
        $nStats = $notesByAdmin[$aid] ?? [];

        $effectiveTarget = ($adm['daily_target'] !== null && (int) $adm['daily_target'] > 0)
            ? (int) $adm['daily_target']
            : $globalDailyTarget;

        $todayLeads = (int) ($invStats['today_leads'] ?? 0);
        $lifetimeLeads = (int) ($invStats['lifetime_leads'] ?? 0);
        $lifetimeConfirmed = (int) ($invStats['lifetime_confirmed'] ?? 0);
        $convRate = $lifetimeLeads > 0 ? round(($lifetimeConfirmed / $lifetimeLeads) * 100, 1) : 0.0;
        $targetPct = $effectiveTarget > 0 ? round(($todayLeads / $effectiveTarget) * 100, 1) : 0.0;
        $targetMet = $todayLeads >= $effectiveTarget;

        $entry = [
            'admin_id'           => (int) $adm['id'],
            'name'               => (string) $adm['name'],
            'designation'        => (string) $adm['designation'],
            'role'               => (string) $adm['role'],
            'is_active'          => ((int) $adm['is_active']) === 1,
            'daily_target'       => $effectiveTarget,
            'custom_target'      => $adm['daily_target'] !== null ? (int) $adm['daily_target'] : null,
            'today_leads'        => $todayLeads,
            'today_extra'        => max(0, $todayLeads - $effectiveTarget),
            'today_target_pct'   => $targetPct,
            'today_target_met'   => $targetMet,
            'today_notes'         => (int) ($nStats['today_notes'] ?? 0),
            'period_leads'        => (int) ($invStats['period_leads'] ?? 0),
            'period_confirmed'    => (int) ($invStats['period_confirmed'] ?? 0),
            'period_notes'        => (int) ($nStats['period_notes'] ?? 0),
            'period_calls'        => (int) ($nStats['period_calls'] ?? 0),
            'period_face_to_face' => (int) ($nStats['period_face_to_face'] ?? 0),
            'open_leads'         => (int) ($invStats['open_leads'] ?? 0),
            'pending_callbacks'  => (int) ($invStats['pending_callbacks'] ?? 0),
            'overdue_callbacks'  => (int) ($invStats['overdue_callbacks'] ?? 0),
            'lifetime_leads'     => $lifetimeLeads,
            'lifetime_confirmed' => $lifetimeConfirmed,
            'lifetime_rejected'  => (int) ($invStats['lifetime_rejected'] ?? 0),
            'conversion_rate'    => $convRate,
        ];

        if ($adm['role'] === 'normal_admin') {
            $normalAdminReport[] = $entry;
            if ($entry['is_active']) {
                $activeNormalCount++;
                if ($targetMet) {
                    $normalTargetsMetToday++;
                }
            }
        } else {
            $superAdminChannels[] = $entry;
        }
    }

    $webStats = $invByAdmin['website_null'] ?? [];
    $webLifetime = (int) ($webStats['lifetime_leads'] ?? 0);
    $webConfirmed = (int) ($webStats['lifetime_confirmed'] ?? 0);

    $channelSummary = [
        'website_direct' => [
            'label'              => 'Website Direct (Self-Registered)',
            'today_leads'        => (int) ($webStats['today_leads'] ?? 0),
            'period_leads'       => (int) ($webStats['period_leads'] ?? 0),
            'period_confirmed'   => (int) ($webStats['period_confirmed'] ?? 0),
            'open_leads'         => (int) ($webStats['open_leads'] ?? 0),
            'pending_callbacks'  => (int) ($webStats['pending_callbacks'] ?? 0),
            'overdue_callbacks'  => (int) ($webStats['overdue_callbacks'] ?? 0),
            'lifetime_leads'     => $webLifetime,
            'lifetime_confirmed' => $webConfirmed,
            'conversion_rate'    => $webLifetime > 0 ? round(($webConfirmed / $webLifetime) * 100, 1) : 0.0,
        ],
        'super_admins' => $superAdminChannels,
    ];

    if ($export === 'csv') {
        write_audit_log($pdo, $adminId, 'admin_export_team_report_csv', null, [
            'from' => $range['from'],
            'to'   => $range['to'],
        ]);

        $filename = sprintf('sunamshop-admin-report-%s-to-%s.csv', $range['from'], $range['to']);
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');

        $out = fopen('php://output', 'wb');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, [
            'Admin Name',
            'Designation',
            'Status',
            'Daily Base Target',
            'Today Leads',
            'Today Target %',
            'Period Leads',
            'Period Confirmed',
            'Period Notes/Activity',
            'Phone Calls',
            'Face-to-Face Meetings',
            'Open Leads',
            'Pending Callbacks',
            'Overdue Callbacks',
            'Lifetime Leads',
            'Lifetime Confirmed',
            'Conversion %',
        ]);

        foreach ($normalAdminReport as $r) {
            fputcsv($out, array_map('sanitize_csv_cell', [
                $r['name'],
                $r['designation'],
                $r['is_active'] ? 'Active' : 'Inactive',
                $r['daily_target'],
                $r['today_leads'],
                $r['today_target_pct'] . '%',
                $r['period_leads'],
                $r['period_confirmed'],
                $r['period_notes'],
                $r['period_calls'],
                $r['period_face_to_face'],
                $r['open_leads'],
                $r['pending_callbacks'],
                $r['overdue_callbacks'],
                $r['lifetime_leads'],
                $r['lifetime_confirmed'],
                $r['conversion_rate'] . '%',
            ]));
        }
        fclose($out);
        exit;
    }

    json_response([
        'ok'                   => true,
        'range'                => [
            'preset' => $range['preset'],
            'from'   => $range['from'],
            'to'     => $range['to'],
        ],
        'global_daily_target'  => $globalDailyTarget,
        'team_target_summary'  => [
            'active_normal_admins' => $activeNormalCount,
            'targets_met_today'    => $normalTargetsMetToday,
        ],
        'period_totals'        => $periodTotals,
        'daily_progress'       => $dailyProgress,
        'normal_admin_report'  => $normalAdminReport,
        'channel_summary'      => $channelSummary,
    ]);
} catch (Throwable $e) {
    error_log('Admin reports error: ' . $e->getMessage());
    json_error('রিপোর্ট তৈরি করা যায়নি।', 500);
}

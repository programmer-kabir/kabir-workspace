<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';
require_once dirname(__DIR__, 3) . '/includes/crm.php';

send_cors_headers();
require_method('GET');

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, false);

    expire_overdue_pending_slots($pdo, false);
    $summary = get_public_slot_summary($pdo);
    $globalDailyTarget = get_global_daily_lead_target($pdo);

    $tz = new DateTimeZone('Asia/Dhaka');
    $todayStart = (new DateTimeImmutable('today', $tz))->format('Y-m-d 00:00:00');
    $todayEnd = (new DateTimeImmutable('tomorrow', $tz))->format('Y-m-d 00:00:00');

    if ($admin['role'] === 'super_admin') {
        $statusStmt = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN status = 'lead' THEN 1 ELSE 0 END) AS lead_count,
                SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected_count,
                SUM(CASE WHEN status = 'expired' THEN 1 ELSE 0 END) AS expired_count,
                SUM(CASE WHEN source = 'website' THEN 1 ELSE 0 END) AS website_total,
                SUM(CASE WHEN source = 'website' AND status = 'lead' THEN 1 ELSE 0 END) AS website_leads,
                SUM(CASE WHEN source = 'website' AND status = 'approved' THEN 1 ELSE 0 END) AS website_approved,
                SUM(CASE WHEN source = 'admin' THEN 1 ELSE 0 END) AS admin_total,
                SUM(CASE WHEN source = 'admin' AND status = 'lead' THEN 1 ELSE 0 END) AS admin_leads,
                SUM(CASE WHEN source = 'admin' AND status = 'approved' THEN 1 ELSE 0 END) AS admin_approved,
                SUM(CASE WHEN created_at >= :ts1 AND created_at < :te1 THEN 1 ELSE 0 END) AS today_leads,
                SUM(CASE WHEN source = 'website' AND created_at >= :ts2 AND created_at < :te2 THEN 1 ELSE 0 END) AS today_website_leads,
                SUM(CASE WHEN source = 'admin' AND created_at >= :ts3 AND created_at < :te3 THEN 1 ELSE 0 END) AS today_admin_leads,
                SUM(CASE WHEN status = 'approved' AND approved_at >= :ts4 AND approved_at < :te4 THEN 1 ELSE 0 END) AS today_confirmed,
                SUM(CASE WHEN callback_status = 'scheduled' AND callback_at < NOW() AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS overdue_callbacks,
                SUM(CASE WHEN callback_status = 'scheduled' AND callback_at >= :ts5 AND callback_at < :te5 AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS today_callbacks,
                SUM(CASE WHEN source = 'website' AND callback_status = 'scheduled' AND callback_at < NOW() AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS website_overdue_callbacks,
                SUM(CASE WHEN source = 'website' AND callback_status = 'scheduled' AND callback_at >= :ts6 AND callback_at < :te6 AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS website_today_callbacks
             FROM investors"
        );
        $statusStmt->execute([
            ':ts1' => $todayStart, ':te1' => $todayEnd,
            ':ts2' => $todayStart, ':te2' => $todayEnd,
            ':ts3' => $todayStart, ':te3' => $todayEnd,
            ':ts4' => $todayStart, ':te4' => $todayEnd,
            ':ts5' => $todayStart, ':te5' => $todayEnd,
            ':ts6' => $todayStart, ':te6' => $todayEnd,
        ]);
        $statusCounts = $statusStmt->fetch() ?: [];

        $notesTodayStmt = $pdo->prepare(
            'SELECT COUNT(*) FROM investor_notes WHERE created_at >= :ts AND created_at < :te'
        );
        $notesTodayStmt->execute([':ts' => $todayStart, ':te' => $todayEnd]);
        $todayNotes = (int) ($notesTodayStmt->fetchColumn() ?: 0);

        $summary['lead_count'] = (int) ($statusCounts['lead_count'] ?? 0);
        $summary['rejected_count'] = (int) ($statusCounts['rejected_count'] ?? 0);
        $summary['expired_count'] = (int) ($statusCounts['expired_count'] ?? 0);

        $sourceStats = [
            'website_total'    => (int) ($statusCounts['website_total'] ?? 0),
            'website_leads'    => (int) ($statusCounts['website_leads'] ?? 0),
            'website_approved' => (int) ($statusCounts['website_approved'] ?? 0),
            'admin_total'      => (int) ($statusCounts['admin_total'] ?? 0),
            'admin_leads'      => (int) ($statusCounts['admin_leads'] ?? 0),
            'admin_approved'   => (int) ($statusCounts['admin_approved'] ?? 0),
        ];

        $teamStmt = $pdo->prepare(
            "SELECT a.id, a.name, a.designation, a.role, a.is_active, a.daily_target,
                    COUNT(i.id) AS total_added,
                    SUM(CASE WHEN i.created_at >= :ts1 AND i.created_at < :te1 THEN 1 ELSE 0 END) AS today_added,
                    SUM(CASE WHEN i.status = 'lead' THEN 1 ELSE 0 END) AS lead_count,
                    SUM(CASE WHEN i.status = 'approved' THEN 1 ELSE 0 END) AS approved_count,
                    SUM(CASE WHEN i.status = 'rejected' THEN 1 ELSE 0 END) AS rejected_count
             FROM admins a
             LEFT JOIN investors i ON i.added_by_admin_id = a.id
             GROUP BY a.id
             ORDER BY total_added DESC, a.id ASC"
        );
        $teamStmt->execute([':ts1' => $todayStart, ':te1' => $todayEnd]);
        $teamStats = $teamStmt->fetchAll();

        $activeNormalAdmins = 0;
        $normalTargetsMetToday = 0;
        foreach ($teamStats as &$tsRow) {
            $effTarget = ($tsRow['daily_target'] !== null && (int) $tsRow['daily_target'] > 0)
                ? (int) $tsRow['daily_target']
                : $globalDailyTarget;
            $todayAdded = (int) ($tsRow['today_added'] ?? 0);
            $tsRow['today_added'] = $todayAdded;
            $tsRow['effective_daily_target'] = $effTarget;
            $tsRow['target_met_today'] = $todayAdded >= $effTarget;
            if ($tsRow['role'] === 'normal_admin' && (int) $tsRow['is_active'] === 1) {
                $activeNormalAdmins++;
                if ($todayAdded >= $effTarget) {
                    $normalTargetsMetToday++;
                }
            }
        }
        unset($tsRow);

        $logs = $pdo->query(
            'SELECT l.id, l.action, l.target_investor_id, l.details, l.ip_address, l.timestamp,
                    a.name AS admin_name
             FROM audit_logs l
             LEFT JOIN admins a ON a.id = l.admin_id
             ORDER BY l.id DESC
             LIMIT 15'
        )->fetchAll();

        json_response([
            'ok'                => true,
            'admin'             => $admin,
            'daily_lead_target' => $globalDailyTarget,
            'summary'           => $summary,
            'today_stats'       => [
                'today_leads'               => (int) ($statusCounts['today_leads'] ?? 0),
                'today_website_leads'       => (int) ($statusCounts['today_website_leads'] ?? 0),
                'today_admin_leads'         => (int) ($statusCounts['today_admin_leads'] ?? 0),
                'today_confirmed'           => (int) ($statusCounts['today_confirmed'] ?? 0),
                'today_notes'               => $todayNotes,
                'active_normal_admins'      => $activeNormalAdmins,
                'normal_targets_met_today'  => $normalTargetsMetToday,
                'overdue_callbacks'         => (int) ($statusCounts['overdue_callbacks'] ?? 0),
                'today_callbacks'           => (int) ($statusCounts['today_callbacks'] ?? 0),
                'website_overdue_callbacks' => (int) ($statusCounts['website_overdue_callbacks'] ?? 0),
                'website_today_callbacks'   => (int) ($statusCounts['website_today_callbacks'] ?? 0),
            ],
            'source_stats'      => $sourceStats,
            'team_stats'        => $teamStats,
            'recent_logs'       => $logs,
            'csrf_token'        => get_csrf_token(),
        ]);
    }

    // Normal Admin Overview: only their own added stats, daily base target & callback counts
    $myStmt = $pdo->prepare(
        "SELECT
            COUNT(id) AS total_added,
            SUM(CASE WHEN created_at >= :ts1 AND created_at < :te1 THEN 1 ELSE 0 END) AS today_added,
            SUM(CASE WHEN status = 'lead' THEN 1 ELSE 0 END) AS lead_count,
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_count,
            SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) AS rejected_count,
            SUM(CASE WHEN callback_status = 'scheduled' AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS pending_callbacks,
            SUM(CASE WHEN callback_status = 'scheduled' AND callback_at < NOW() AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS overdue_callbacks,
            SUM(CASE WHEN callback_status = 'scheduled' AND callback_at >= :ts2 AND callback_at < :te2 AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS today_callbacks
         FROM investors
         WHERE added_by_admin_id = :id"
    );
    $myStmt->execute([
        ':ts1' => $todayStart, ':te1' => $todayEnd,
        ':ts2' => $todayStart, ':te2' => $todayEnd,
        ':id'  => (int) $admin['id'],
    ]);
    $myStats = $myStmt->fetch() ?: [];

    $admTargetStmt = $pdo->prepare('SELECT daily_target FROM admins WHERE id = :id LIMIT 1');
    $admTargetStmt->execute([':id' => (int) $admin['id']]);
    $customTarget = $admTargetStmt->fetchColumn();
    $myTarget = ($customTarget !== false && $customTarget !== null && (int) $customTarget > 0)
        ? (int) $customTarget
        : $globalDailyTarget;

    $myNotesStmt = $pdo->prepare(
        'SELECT COUNT(*) FROM investor_notes WHERE admin_id = :id AND created_at >= :ts AND created_at < :te'
    );
    $myNotesStmt->execute([':id' => (int) $admin['id'], ':ts' => $todayStart, ':te' => $todayEnd]);
    $myTodayNotes = (int) ($myNotesStmt->fetchColumn() ?: 0);

    json_response([
        'ok'         => true,
        'admin'      => $admin,
        'summary'    => [
            'total_slots'     => $summary['total_slots'],
            'approved_slots'  => $summary['approved_slots'],
            'available_slots' => $summary['available_slots'],
        ],
        'my_stats'   => [
            'daily_target'      => $myTarget,
            'today_added'       => (int) ($myStats['today_added'] ?? 0),
            'today_notes'       => $myTodayNotes,
            'total_added'       => (int) ($myStats['total_added'] ?? 0),
            'lead_count'        => (int) ($myStats['lead_count'] ?? 0),
            'approved_count'    => (int) ($myStats['approved_count'] ?? 0),
            'rejected_count'    => (int) ($myStats['rejected_count'] ?? 0),
            'pending_callbacks' => (int) ($myStats['pending_callbacks'] ?? 0),
            'overdue_callbacks' => (int) ($myStats['overdue_callbacks'] ?? 0),
            'today_callbacks'   => (int) ($myStats['today_callbacks'] ?? 0),
        ],
        'csrf_token' => get_csrf_token(),
    ]);
} catch (Throwable $e) {
    error_log('Admin overview error: ' . $e->getMessage());
    json_error('ওভারভিউ ডেটা লোড করা যায়নি।', 500);
}

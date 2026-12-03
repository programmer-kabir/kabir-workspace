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

    $status = strtolower(trim((string) ($_GET['status'] ?? 'all')));
    $source = strtolower(trim((string) ($_GET['source'] ?? 'all')));
    $addedBy = (int) ($_GET['added_by'] ?? 0);
    $query = trim((string) ($_GET['q'] ?? ''));
    $callbackFilter = strtolower(trim((string) ($_GET['callback'] ?? 'all')));
    $followupFilter = strtolower(trim((string) ($_GET['followup'] ?? 'all')));
    $datePreset = strtolower(trim((string) ($_GET['date_preset'] ?? 'all')));
    $dateField = strtolower(trim((string) ($_GET['date_field'] ?? 'created'))) === 'approved' ? 'approved_at' : 'created_at';
    $sort = strtolower(trim((string) ($_GET['sort'] ?? 'default')));

    $allowedStatuses = ['all', 'lead', 'pending', 'approved', 'rejected', 'expired'];
    if (!in_array($status, $allowedStatuses, true)) {
        $status = 'all';
    }

    $where = [];
    $params = [];

    if ($admin['role'] !== 'super_admin') {
        $where[] = 'i.added_by_admin_id = :me_admin';
        $params[':me_admin'] = (int) $admin['id'];
    } else {
        if (in_array($source, ['website', 'admin'], true)) {
            $where[] = 'i.source = :source';
            $params[':source'] = $source;
        }
        if ($addedBy > 0) {
            $where[] = 'i.added_by_admin_id = :added_by';
            $params[':added_by'] = $addedBy;
        }
    }

    if ($status !== 'all') {
        $where[] = 'i.status = :status';
        $params[':status'] = $status;
    }

    $tz = new DateTimeZone('Asia/Dhaka');
    $todayStart = (new DateTimeImmutable('today', $tz))->format('Y-m-d 00:00:00');
    $todayEnd = (new DateTimeImmutable('tomorrow', $tz))->format('Y-m-d 00:00:00');

    if ($callbackFilter === 'overdue') {
        $where[] = "i.callback_status = 'scheduled' AND i.callback_at < NOW() AND i.status NOT IN ('approved', 'rejected')";
    } elseif ($callbackFilter === 'today') {
        $where[] = "i.callback_status = 'scheduled' AND i.callback_at >= :cb_ts AND i.callback_at < :cb_te AND i.status NOT IN ('approved', 'rejected')";
        $params[':cb_ts'] = $todayStart;
        $params[':cb_te'] = $todayEnd;
    } elseif ($callbackFilter === 'scheduled') {
        $where[] = "i.callback_status = 'scheduled' AND i.status NOT IN ('approved', 'rejected')";
    } elseif ($callbackFilter === 'website_pending' && $admin['role'] === 'super_admin') {
        $where[] = "i.source = 'website' AND i.callback_status = 'scheduled' AND i.status NOT IN ('approved', 'rejected')";
    }

    if ($followupFilter === 'untouched') {
        $where[] = 'i.notes_count = 0';
    } elseif ($followupFilter === 'contacted') {
        $where[] = 'i.notes_count > 0';
    } elseif ($followupFilter === 'face_to_face') {
        $where[] = "EXISTS (SELECT 1 FROM investor_notes fn WHERE fn.investor_id = i.id AND fn.note_type = 'face_to_face')";
    } elseif ($followupFilter === 'call') {
        $where[] = "EXISTS (SELECT 1 FROM investor_notes cn WHERE cn.investor_id = i.id AND cn.note_type = 'call')";
    }

    if (in_array($datePreset, ['today', '7d', '30d', 'month', 'custom'], true)) {
        $range = resolve_crm_date_range($datePreset, $_GET['date_from'] ?? null, $_GET['date_to'] ?? null);
        $col = $dateField === 'approved_at' ? 'i.approved_at' : 'i.created_at';
        if ($dateField === 'approved_at') {
            $where[] = "{$col} IS NOT NULL";
        }
        $where[] = "{$col} >= :df_start AND {$col} < :df_end";
        $params[':df_start'] = $range['start_dt'];
        $params[':df_end'] = $range['end_dt_excl'];
    }

    if ($query !== '') {
        $where[] = '(i.full_name LIKE :q1 OR i.phone LIKE :q2 OR i.nid_number LIKE :q3 OR i.slot_code LIKE :q4 OR lp.transaction_id LIKE :q5 OR i.address LIKE :q6 OR i.last_note_preview LIKE :q7)';
        $like = '%' . $query . '%';
        $params[':q1'] = $like;
        $params[':q2'] = $like;
        $params[':q3'] = $like;
        $params[':q4'] = $like;
        $params[':q5'] = $like;
        $params[':q6'] = $like;
        $params[':q7'] = $like;
    }

    $whereSql = $where !== [] ? ('WHERE ' . implode(' AND ', $where)) : '';

    $orderSql = match ($sort) {
        'callback_soonest' => "CASE WHEN i.callback_status = 'scheduled' AND i.status NOT IN ('approved', 'rejected') THEN 0 ELSE 1 END ASC, i.callback_at ASC, i.id DESC",
        'last_contacted'   => 'COALESCE(i.last_contacted_at, i.created_at) DESC, i.id DESC',
        'newest'           => 'i.created_at DESC, i.id DESC',
        'oldest'           => 'i.created_at ASC, i.id ASC',
        default            => "FIELD(i.status, 'lead', 'pending', 'expired', 'rejected', 'approved'), i.id DESC",
    };

    $sql = "
        SELECT
            i.id, i.slot_number, i.slot_code, i.full_name, i.guardian_name,
            i.phone, i.email, i.address, i.lead_note,
            i.callback_at, i.callback_status, i.last_contacted_at, i.last_note_preview, i.notes_count,
            (SELECT COUNT(*) FROM investor_notes f2f WHERE f2f.investor_id = i.id AND f2f.note_type = 'face_to_face') AS face_to_face_count,
            (CASE WHEN i.callback_status = 'scheduled' AND i.callback_at < NOW() AND i.status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS is_callback_overdue,
            i.source, i.added_by_admin_id,
            adm.name AS added_by_name, adm.designation AS added_by_designation,
            i.nid_number, i.nominee_name, i.nominee_relation, i.nominee_nid_phone,
            i.nid_front, i.nid_back, i.investor_photo, i.signature_file, i.verification_hash,
            i.status, i.reject_reason, i.expires_at, i.created_at, i.approved_at, i.rejected_at,
            GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), i.expires_at)) AS seconds_remaining,
            lp.id AS payment_id, lp.amount AS paid_amount, lp.payment_method,
            lp.transaction_id, lp.slip_file, lp.payment_status, lp.refund_note,
            lp.verified_at, lp.created_at AS payment_created_at
        FROM investors i
        LEFT JOIN admins adm ON adm.id = i.added_by_admin_id
        LEFT JOIN payments lp ON lp.id = (
            SELECT p2.id FROM payments p2 WHERE p2.investor_id = i.id ORDER BY p2.id DESC LIMIT 1
        )
        {$whereSql}
        ORDER BY {$orderSql}
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();

    $investors = array_map(static function (array $r): array {
        $r['has_nid_front'] = !empty($r['nid_front']);
        $r['has_nid_back'] = !empty($r['nid_back']);
        $r['has_investor_photo'] = !empty($r['investor_photo']);
        $r['has_slip'] = !empty($r['slip_file']);
        $r['has_signature'] = !empty($r['signature_file']);
        $r['notes_count'] = (int) ($r['notes_count'] ?? 0);
        $r['face_to_face_count'] = (int) ($r['face_to_face_count'] ?? 0);
        $r['is_callback_overdue'] = ((int) ($r['is_callback_overdue'] ?? 0)) === 1;
        if ($r['status'] !== 'approved') {
            unset($r['verification_hash']);
        }
        unset($r['nid_front'], $r['nid_back'], $r['investor_photo'], $r['slip_file'], $r['signature_file']);
        return $r;
    }, $rows);

    // Role-scoped callback queue summary counts
    if ($admin['role'] === 'super_admin') {
        $cbStmt = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN callback_status = 'scheduled' AND callback_at < NOW() AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS overdue_cnt,
                SUM(CASE WHEN callback_status = 'scheduled' AND callback_at >= :ts1 AND callback_at < :te1 AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS today_cnt,
                SUM(CASE WHEN callback_status = 'scheduled' AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS scheduled_cnt,
                SUM(CASE WHEN source = 'website' AND callback_status = 'scheduled' AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS website_scheduled_cnt
             FROM investors"
        );
        $cbStmt->execute([':ts1' => $todayStart, ':te1' => $todayEnd]);
    } else {
        $cbStmt = $pdo->prepare(
            "SELECT
                SUM(CASE WHEN callback_status = 'scheduled' AND callback_at < NOW() AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS overdue_cnt,
                SUM(CASE WHEN callback_status = 'scheduled' AND callback_at >= :ts1 AND callback_at < :te1 AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS today_cnt,
                SUM(CASE WHEN callback_status = 'scheduled' AND status NOT IN ('approved', 'rejected') THEN 1 ELSE 0 END) AS scheduled_cnt,
                0 AS website_scheduled_cnt
             FROM investors
             WHERE added_by_admin_id = :me"
        );
        $cbStmt->execute([':ts1' => $todayStart, ':te1' => $todayEnd, ':me' => (int) $admin['id']]);
    }
    $cbRow = $cbStmt->fetch() ?: [];

    json_response([
        'ok'              => true,
        'investors'       => $investors,
        'callback_counts' => [
            'overdue'           => (int) ($cbRow['overdue_cnt'] ?? 0),
            'today'             => (int) ($cbRow['today_cnt'] ?? 0),
            'scheduled'         => (int) ($cbRow['scheduled_cnt'] ?? 0),
            'website_scheduled' => (int) ($cbRow['website_scheduled_cnt'] ?? 0),
        ],
    ]);
} catch (Throwable $e) {
    error_log('Admin investors list error: ' . $e->getMessage());
    json_error('তালিকা লোড করা যায়নি।', 500);
}

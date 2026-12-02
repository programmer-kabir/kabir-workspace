<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('GET');

try {
    $pdo = get_db();
    $admin = require_admin_session_record($pdo, true);
    $adminId = (int) $admin['id'];

    $status = strtolower(trim((string) ($_GET['status'] ?? 'approved')));
    $allowed = ['all', 'lead', 'approved', 'pending', 'rejected', 'expired'];
    if (!in_array($status, $allowed, true)) {
        $status = 'approved';
    }

    $whereSql = $status === 'all' ? '' : 'WHERE i.status = :status';

    $sql = "
        SELECT
            i.slot_code, i.status, i.full_name, i.guardian_name, i.phone, i.email,
            i.nid_number, i.address, i.nominee_name, i.nominee_relation, i.nominee_nid_phone,
            lp.payment_method, lp.transaction_id, lp.amount, lp.payment_status, lp.refund_note,
            i.created_at, i.approved_at
        FROM investors i
        LEFT JOIN payments lp ON lp.id = (
            SELECT p2.id FROM payments p2 WHERE p2.investor_id = i.id ORDER BY p2.id DESC LIMIT 1
        )
        {$whereSql}
        ORDER BY COALESCE(i.slot_number, 999) ASC, i.id DESC
    ";

    $stmt = $pdo->prepare($sql);
    if ($status !== 'all') {
        $stmt->execute([':status' => $status]);
    } else {
        $stmt->execute();
    }
    $rows = $stmt->fetchAll();

    write_audit_log($pdo, $adminId, 'admin_export_csv', null, ['filter' => $status, 'count' => count($rows)]);

    $filename = sprintf('sunamshop-investors-%s-%s.csv', $status, date('Ymd-His'));
    header('Content-Type: text/csv; charset=utf-8');
    header('Content-Disposition: attachment; filename="' . $filename . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');

    $out = fopen('php://output', 'wb');
    // UTF-8 BOM for proper Bengali rendering in Microsoft Excel
    fwrite($out, "\xEF\xBB\xBF");

    fputcsv($out, [
        'Slot Code',
        'Status',
        'Full Name',
        'Guardian Name',
        'Phone',
        'Email',
        'NID Number',
        'Address',
        'Nominee Name',
        'Nominee Relation',
        'Nominee NID/Phone',
        'Payment Method',
        'Transaction ID',
        'Amount (BDT)',
        'Payment Status',
        'Refund Note',
        'Submitted At',
        'Approved At',
    ]);

    foreach ($rows as $r) {
        fputcsv($out, array_map('sanitize_csv_cell', [
            $r['slot_code'] ?? '',
            $r['status'],
            $r['full_name'],
            $r['guardian_name'],
            $r['phone'],
            $r['email'] ?? '',
            $r['nid_number'],
            $r['address'],
            $r['nominee_name'],
            $r['nominee_relation'],
            $r['nominee_nid_phone'],
            $r['payment_method'] ?? '',
            $r['transaction_id'] ?? '',
            $r['amount'] ?? '',
            $r['payment_status'] ?? '',
            $r['refund_note'] ?? '',
            $r['created_at'],
            $r['approved_at'] ?? '',
        ]));
    }

    fclose($out);
} catch (Throwable $e) {
    error_log('Admin CSV export error: ' . $e->getMessage());
    json_error('CSV এক্সপোর্ট করা যায়নি।', 500);
}

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('user');
$userId   = (int) $authUser['id'];
$pdo      = Database::connection();

$perSlotAmount = (float) ($pdo->query('SELECT per_slot_amount FROM investor_settings WHERE id = 1 LIMIT 1')->fetchColumn() ?: 20000);

$stmt = $pdo->prepare(
    'SELECT i.id, i.slot_number, i.slot_code, u.first_name AS full_name, i.guardian_name,
            u.phone, u.email, i.address, i.status, i.reject_reason, i.expires_at,
            GREATEST(0, TIMESTAMPDIFF(SECOND, NOW(), i.expires_at)) AS seconds_remaining,
            i.created_at, i.approved_at, i.rejected_at,
            k.nid_number, k.nominee_name, k.nominee_relation, k.nominee_nid_phone,
            k.verification_hash,
            COALESCE(k.nid_front != "", 0) AS has_nid_front,
            COALESCE(k.nid_back != "", 0) AS has_nid_back,
            COALESCE(k.signature_file != "", 0) AS has_signature
     FROM investors i
     INNER JOIN users u ON u.id = i.user_id
     LEFT JOIN investor_kyc k ON k.investor_id = i.id
     WHERE i.user_id = :uid
     ORDER BY i.id DESC
     LIMIT 1'
);
$stmt->execute([':uid' => $userId]);
$investor = $stmt->fetch(PDO::FETCH_ASSOC);

if (!$investor) {
    Response::json([
        'investor'        => null,
        'payments'        => [],
        'per_slot_amount' => $perSlotAmount,
    ]);
}

$investor['per_slot_amount'] = $perSlotAmount;
$investor['kyc_pending'] = (
    $investor['status'] === 'approved' &&
    (trim((string) ($investor['nid_number'] ?? '')) === '' || trim((string) ($investor['nominee_name'] ?? '')) === '')
);

$payStmt = $pdo->prepare(
    "SELECT id, amount, payment_method, transaction_id, slip_file, payment_status,
            verified_at, refund_note, created_at
     FROM investor_payments
     WHERE investor_id = :iid
       AND payment_status IN ('verified', 'pending_verification', 'refunded', 'rejected', 'expired')
     ORDER BY id DESC"
);
$payStmt->execute([':iid' => (int) $investor['id']]);
$payments = $payStmt->fetchAll(PDO::FETCH_ASSOC);

foreach ($payments as &$p) {
    $p['amount']   = round((float) $p['amount'], 2);
    $p['has_slip'] = !empty($p['slip_file']);
    unset($p['slip_file']);
}
unset($p);

$dividends = [];
$dividendSummary = [
    'total_earned'   => 0.0,
    'total_paid'     => 0.0,
    'total_pending'  => 0.0,
    'payout_count'   => 0,
    'last_payout_at' => null,
];
try {
    $divStmt = $pdo->prepare(
        "SELECT p.id, p.distribution_id, d.start_date, d.end_date, d.phase,
                d.fixed_pct, d.shopper_pct, p.shopping_amount,
                p.fixed_amount, p.shopper_bonus, p.total_amount,
                p.status, p.paid_at, p.created_at
         FROM investor_profit_payouts p
         INNER JOIN investor_profit_distributions d ON d.id = p.distribution_id
         WHERE p.investor_id = :iid
           AND p.status = 'paid'
         ORDER BY d.end_date DESC, p.id DESC
         LIMIT 60"
    );
    $divStmt->execute([':iid' => (int) $investor['id']]);
    $dividends = $divStmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($dividends as &$dv) {
        $dv['id']              = (int) $dv['id'];
        $dv['distribution_id'] = (int) $dv['distribution_id'];
        $dv['phase']           = (int) $dv['phase'];
        $dv['fixed_pct']       = (float) $dv['fixed_pct'];
        $dv['shopper_pct']     = (float) $dv['shopper_pct'];
        $dv['shopping_amount'] = round((float) $dv['shopping_amount'], 2);
        $dv['fixed_amount']    = round((float) $dv['fixed_amount'], 2);
        $dv['shopper_bonus']   = round((float) $dv['shopper_bonus'], 2);
        $dv['total_amount']    = round((float) $dv['total_amount'], 2);

        $dividendSummary['total_earned'] += $dv['total_amount'];
        $dividendSummary['payout_count']++;
        if (($dv['status'] ?? '') === 'paid') {
            $dividendSummary['total_paid'] += $dv['total_amount'];
            if ($dividendSummary['last_payout_at'] === null && !empty($dv['paid_at'])) {
                $dividendSummary['last_payout_at'] = $dv['paid_at'];
            }
        } else {
            $dividendSummary['total_pending'] += $dv['total_amount'];
        }
    }
    unset($dv);

    $dividendSummary['total_earned']  = round($dividendSummary['total_earned'], 2);
    $dividendSummary['total_paid']    = round($dividendSummary['total_paid'], 2);
    $dividendSummary['total_pending'] = round($dividendSummary['total_pending'], 2);
} catch (Throwable) {
    $dividends = [];
}

Response::json([
    'investor'         => $investor,
    'payments'         => $payments,
    'dividends'        => $dividends,
    'dividend_summary' => $dividendSummary,
    'per_slot_amount'  => $perSlotAmount,
]);

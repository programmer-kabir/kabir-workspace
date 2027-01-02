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
            (k.nid_front != "") AS has_nid_front,
            (k.nid_back != "") AS has_nid_back,
            (k.signature_file != "") AS has_signature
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

Response::json([
    'investor'        => $investor,
    'payments'        => $payments,
    'per_slot_amount' => $perSlotAmount,
]);

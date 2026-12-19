<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'purchase.create');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();

$locationId = (int) ($input['location_id'] ?? 0);
$contactId  = (int) ($input['contact_id'] ?? 0);
$rawStatus  = (string) ($input['status'] ?? 'received');
$status     = in_array($rawStatus, ['received', 'pending', 'ordered'], true) ? $rawStatus : 'received';
$items      = (array) ($input['items'] ?? []);

if ($locationId <= 0 || $contactId <= 0 || empty($items)) {
    Response::error('Branch, supplier, and at least one purchase item are required.', 422);
}
BusinessRules::enforceLocationAccess($authUser, $locationId);

$txDate = trim((string) ($input['transaction_date'] ?? date('Y-m-d H:i:s')));
if (strlen($txDate) === 10) {
    $txDate .= ' ' . date('H:i:s');
}

$refNo = trim((string) ($input['ref_no'] ?? ''));

$discType   = ($input['discount_type'] ?? 'fixed') === 'percentage' ? 'percentage' : 'fixed';
$discInput  = (float) ($input['discount_amount'] ?? 0);
$addCharges = (float) ($input['additional_expense_amount'] ?? 0);

$subTotal = 0.0;
$parsedItems = [];
foreach ($items as $item) {
    $pid   = (int) ($item['product_id'] ?? 0);
    $vid   = (int) ($item['variation_id'] ?? 0);
    $qty   = (float) ($item['quantity'] ?? 0);
    $pp    = (float) ($item['purchase_price'] ?? 0);
    $discP = (float) ($item['discount_percent'] ?? 0);
    $sellP = isset($item['sell_price']) && $item['sell_price'] !== '' ? (float) $item['sell_price'] : null;

    if ($pid <= 0 || $vid <= 0 || $qty <= 0) {
        continue;
    }

    $netUnitCost = $pp * (1 - ($discP / 100));
    $lineTotal   = $qty * $netUnitCost;
    $subTotal   += $lineTotal;

    $parsedItems[] = [
        'product_id'     => $pid,
        'variation_id'   => $vid,
        'quantity'       => $qty,
        'purchase_price' => $netUnitCost,
        'sell_price'     => $sellP,
        'lot_number'     => trim((string) ($item['lot_number'] ?? '')),
    ];
}

if (empty($parsedItems)) {
    Response::error('Valid purchase items with quantity > 0 are required.', 422);
}

$discountTotal = $discType === 'percentage' ? ($subTotal * $discInput / 100) : $discInput;
$finalTotal    = max(0, $subTotal - $discountTotal + $addCharges);

$paidAmount = max(0.0, (float) ($input['paid_amount'] ?? 0));
if (($input['save_mode'] ?? '') === 'paid' && $paidAmount <= 0) {
    $paidAmount = $finalTotal;
} elseif (($input['save_mode'] ?? '') === 'due') {
    $paidAmount = 0.0;
}

$paymentStatus = 'due';
if ($paidAmount >= $finalTotal && $finalTotal > 0) {
    $paymentStatus = 'paid';
} elseif ($paidAmount > 0) {
    $paymentStatus = 'partial';
}

$result = Database::transaction(function (PDO $db) use (
    $businessId, $locationId, $contactId, $authUser, $status, $paymentStatus,
    $refNo, $txDate, $subTotal, $discType, $discountTotal, $addCharges,
    $finalTotal, $paidAmount, $input, $parsedItems
): array {
    $finalRef = $refNo !== '' ? $refNo : StockService::nextReference($db, $businessId, 'purchase', 'PO');

    $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, contact_id, ref_no,
            transaction_date, total_before_tax, discount_type, discount_amount,
            additional_expense_amount, final_total, additional_notes, created_by
         ) VALUES (
            :biz, :lid, "purchase", :status, :pstatus, :cid, :ref,
            :tx_date, :sub, :dtype, :damt,
            :add_exp, :total, :notes, :uid
         )'
    )->execute([
        ':biz'     => $businessId,
        ':lid'     => $locationId,
        ':status'  => $status,
        ':pstatus' => $paymentStatus,
        ':cid'     => $contactId,
        ':ref'     => $finalRef,
        ':tx_date' => $txDate,
        ':sub'     => $subTotal,
        ':dtype'   => $discType,
        ':damt'    => $discountTotal,
        ':add_exp' => $addCharges,
        ':total'   => $finalTotal,
        ':notes'   => trim((string) ($input['additional_notes'] ?? '')),
        ':uid'     => $authUser['id'],
    ]);

    $txId = (int) $db->lastInsertId();

    $insLine = $db->prepare(
        'INSERT INTO purchase_lines (transaction_id, product_id, variation_id, quantity, purchase_price, purchase_price_inc_tax, lot_number)
         VALUES (:tx, :pid, :vid, :qty, :pp, :pp_inc, :lot)'
    );

    foreach ($parsedItems as $line) {
        $insLine->execute([
            ':tx'     => $txId,
            ':pid'    => $line['product_id'],
            ':vid'    => $line['variation_id'],
            ':qty'    => $line['quantity'],
            ':pp'     => $line['purchase_price'],
            ':pp_inc' => $line['purchase_price'],
            ':lot'    => $line['lot_number'] !== '' ? $line['lot_number'] : null,
        ]);

        if ($status === 'received') {
            StockService::adjustLocationStock(
                $db,
                $line['product_id'],
                $line['variation_id'],
                $locationId,
                $line['quantity'],
                false
            );
        }

        if ($line['sell_price'] !== null) {
            $db->prepare(
                'UPDATE variations SET default_purchase_price = :pp, dpp_inc_tax = :pp2, default_sell_price = :sp, sell_price_inc_tax = :sp2 WHERE id = :vid'
            )->execute([
                ':pp'  => $line['purchase_price'],
                ':pp2' => $line['purchase_price'],
                ':sp'  => $line['sell_price'],
                ':sp2' => $line['sell_price'],
                ':vid' => $line['variation_id'],
            ]);
        }
    }

    if ($paidAmount > 0) {
        $payMethod = trim((string) ($input['payment_method'] ?? 'cash'));
        if (strtolower($payMethod) === 'advance') {
            BusinessRules::consumeContactAdvance($db, $businessId, $contactId, $paidAmount);
        }
        $paidOn    = trim((string) ($input['paid_on'] ?? $txDate));
        if (strlen($paidOn) === 10) {
            $paidOn .= ' ' . date('H:i:s');
        }
        $payRef = StockService::nextReference($db, $businessId, 'purchase_payment', 'PP');

        $db->prepare(
            'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, payment_ref_no, paid_on, note, created_by)
             VALUES (:biz, :tx, :cid, :amt, :method, :ref, :paid_on, :note, :uid)'
        )->execute([
            ':biz'     => $businessId,
            ':tx'      => $txId,
            ':cid'     => $contactId,
            ':amt'     => $paidAmount,
            ':method'  => $payMethod,
            ':ref'     => $payRef,
            ':paid_on' => $paidOn,
            ':note'    => trim((string) ($input['payment_note'] ?? '')),
            ':uid'     => $authUser['id'],
        ]);
    }

    $db->prepare(
        'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
         VALUES (:biz, :uid, :subj, :sid, "purchase_created", :desc)'
    )->execute([
        ':biz'  => $businessId,
        ':uid'  => $authUser['id'],
        ':subj' => 'App\\Transaction',
        ':sid'  => $txId,
        ':desc' => "Purchase {$finalRef} ({$status}) total {$finalTotal}",
    ]);

    return ['id' => $txId, 'ref_no' => $finalRef, 'final_total' => $finalTotal, 'payment_status' => $paymentStatus];
});

Response::json($result, 201);

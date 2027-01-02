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
if (!empty($_POST['payload']) && is_string($_POST['payload'])) {
    $decoded = json_decode($_POST['payload'], true);
    if (is_array($decoded)) {
        $input = $decoded;
    }
}

$locationId = (int) ($input['location_id'] ?? 0);
$contactId  = (int) ($input['contact_id'] ?? 0);
$rawStatus  = (string) ($input['status'] ?? 'received');
$status     = in_array($rawStatus, ['received', 'pending', 'ordered'], true) ? $rawStatus : 'received';
$items      = (array) ($input['items'] ?? []);

if ($locationId <= 0 || $contactId <= 0 || empty($items)) {
    Response::error('Branch, supplier, and at least one purchase item are required.', 422);
}
$locChk = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
$locChk->execute([':id' => $locationId, ':biz' => $businessId]);
if (!$locChk->fetch()) {
    Response::error('Invalid business location.', 422);
}
BusinessRules::enforceLocationAccess($authUser, $locationId);

$supChk = $pdo->prepare('SELECT id, is_active FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
$supChk->execute([':id' => $contactId, ':biz' => $businessId]);
$supRow = $supChk->fetch(PDO::FETCH_ASSOC);
if (!$supRow) {
    Response::error('Invalid supplier.', 422);
}
if (isset($supRow['is_active']) && (int) $supRow['is_active'] === 0) {
    Response::error('Selected supplier is inactive. Activate the supplier before creating a new purchase.', 422);
}

$txDate = BusinessRules::normalizeDateTime((string) ($input['transaction_date'] ?? ''));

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
$useCredit  = max(0.0, (float) ($input['use_credit_amount'] ?? 0));
if (($input['save_mode'] ?? '') === 'paid' && $paidAmount <= 0 && $useCredit <= 0) {
    $paidAmount = $finalTotal;
} elseif (($input['save_mode'] ?? '') === 'due') {
    $paidAmount = 0.0;
}

$totalSettled = $paidAmount + $useCredit;
$paymentStatus = 'due';
if ($totalSettled >= $finalTotal - 0.01 && $finalTotal > 0) {
    $paymentStatus = 'paid';
} elseif ($totalSettled > 0) {
    $paymentStatus = 'partial';
}

$result = Database::transaction(function (PDO $db) use (
    $businessId, $locationId, $contactId, $authUser, $status, $paymentStatus,
    $refNo, $txDate, $subTotal, $discType, $discountTotal, $addCharges, $useCredit,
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

    $ownChk = $db->prepare(
        'SELECT v.id FROM variations v INNER JOIN products p ON p.id = v.product_id
         WHERE v.id = :vid AND p.id = :pid AND p.business_id = :biz LIMIT 1'
    );

    foreach ($parsedItems as $line) {
        $ownChk->execute([':vid' => $line['variation_id'], ':pid' => $line['product_id'], ':biz' => $businessId]);
        if (!$ownChk->fetchColumn()) {
            throw new RuntimeException('Invalid product/variation in purchase items.');
        }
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
                'UPDATE variations v
                 INNER JOIN products p ON p.id = v.product_id
                 SET v.default_purchase_price = :pp, v.dpp_inc_tax = :pp2, v.default_sell_price = :sp, v.sell_price_inc_tax = :sp2
                 WHERE v.id = :vid AND p.business_id = :biz'
            )->execute([
                ':pp'  => $line['purchase_price'],
                ':pp2' => $line['purchase_price'],
                ':sp'  => $line['sell_price'],
                ':sp2' => $line['sell_price'],
                ':vid' => $line['variation_id'],
                ':biz' => $businessId,
            ]);
        }
    }

    if ($useCredit > 0) {
        $retLeft = $useCredit;
        $retStmt = $db->prepare(
            'SELECT t.id, t.final_total, COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amt
             FROM transactions t
             WHERE t.business_id = :biz AND t.contact_id = :cid AND t.type = "purchase_return"
             ORDER BY t.id ASC FOR UPDATE'
        );
        $retStmt->execute([':biz' => $businessId, ':cid' => $contactId]);
        $appliedCredit = 0.0;
        foreach ($retStmt->fetchAll() as $rRow) {
            if ($retLeft <= 0.009) break;
            $rem = max(0.0, (float) $rRow['final_total'] - (float) $rRow['paid_amt']);
            if ($rem <= 0.009) continue;
            $take = min($retLeft, $rem);
            $rPayRef = StockService::nextReference($db, $businessId, 'purchase_payment', 'PR-ADJ');
            $db->prepare(
                'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, payment_ref_no, paid_on, note, created_by)
                 VALUES (:biz, :tx, :cid, :amt, "return_credit", :ref, :paid_on, :note, :uid)'
            )->execute([
                ':biz' => $businessId,
                ':tx' => (int) $rRow['id'],
                ':cid' => $contactId,
                ':amt' => $take,
                ':ref' => $rPayRef,
                ':paid_on' => $txDate,
                ':note' => "Adjusted against {$finalRef}",
                ':uid' => $authUser['id'],
            ]);
            $newRStatus = ((float) $rRow['paid_amt'] + $take) >= ((float) $rRow['final_total'] - 0.01) ? 'paid' : 'partial';
            $db->prepare('UPDATE transactions SET payment_status = :ps WHERE id = :id')->execute([
                ':ps' => $newRStatus,
                ':id' => (int) $rRow['id'],
            ]);
            $appliedCredit += $take;
            $retLeft -= $take;
        }
        if ($appliedCredit > 0) {
            $cPayRef = StockService::nextReference($db, $businessId, 'purchase_payment', 'PP-CR');
            $db->prepare(
                'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, payment_ref_no, paid_on, note, created_by)
                 VALUES (:biz, :tx, :cid, :amt, "return_credit", :ref, :paid_on, :note, :uid)'
            )->execute([
                ':biz' => $businessId,
                ':tx' => $txId,
                ':cid' => $contactId,
                ':amt' => $appliedCredit,
                ':ref' => $cPayRef,
                ':paid_on' => $txDate,
                ':note' => 'Adjusted from Purchase Return Credit',
                ':uid' => $authUser['id'],
            ]);
        }
        $actualTotalPaid = $paidAmount + $appliedCredit;
        $actualPayStatus = $actualTotalPaid >= ($finalTotal - 0.009) ? 'paid' : ($actualTotalPaid > 0 ? 'partial' : 'due');
        $paymentStatus   = $actualPayStatus;
        $db->prepare('UPDATE transactions SET payment_status = :ps WHERE id = :id AND business_id = :biz')
           ->execute([':ps' => $actualPayStatus, ':id' => $txId, ':biz' => $businessId]);
    }

    if ($paidAmount > 0) {
        $payMethod = trim((string) ($input['payment_method'] ?? 'cash'));
        if (strtolower($payMethod) === 'advance') {
            BusinessRules::consumeContactAdvance($db, $businessId, $contactId, $paidAmount);
        }
        $paidOn    = BusinessRules::normalizeDateTime((string) ($input['paid_on'] ?? ''), $txDate);
        $payRef = StockService::nextReference($db, $businessId, 'purchase_payment', 'PP');
        $accountId = AccountService::resolveAccountId(
            $db,
            $businessId,
            !empty($input['account_id']) ? (int) $input['account_id'] : null,
            $locationId,
            $payMethod
        );

        $db->prepare(
            'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
             VALUES (:biz, :tx, :cid, :amt, :method, :aid, :ref, :paid_on, :note, :uid)'
        )->execute([
            ':biz'     => $businessId,
            ':tx'      => $txId,
            ':cid'     => $contactId,
            ':amt'     => $paidAmount,
            ':method'  => $payMethod,
            ':aid'     => $accountId,
            ':ref'     => $payRef,
            ':paid_on' => $paidOn,
            ':note'    => trim((string) ($input['payment_note'] ?? '')),
            ':uid'     => $authUser['id'],
        ]);
        AccountService::recordPaymentEntry(
            $db, $businessId, $accountId, $txId, (int) $db->lastInsertId(), $paidAmount,
            $payMethod, 'debit', $paidOn,
            trim((string) ($input['payment_note'] ?? '')) !== '' ? trim((string) ($input['payment_note'] ?? '')) : "Purchase {$finalRef}",
            (int) $authUser['id']
        );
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

if (!empty($_FILES['documents'])) {
    $docs = ImageService::processPurchaseDocuments($_FILES['documents'], (int) $result['id']);
    if (!empty($docs)) {
        $pdo->prepare('UPDATE transactions SET document = :doc WHERE id = :id')->execute([
            ':doc' => json_encode($docs, JSON_UNESCAPED_SLASHES),
            ':id'  => (int) $result['id'],
        ]);
        $result['documents'] = $docs;
    }
}

Response::json($result, 201);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('user');
$userId     = (int) $authUser['id'];
$businessId = (int) ($authUser['business_id'] ?? 1);
$locationId = 1;
$input      = Response::requestJson();
$items      = $input['items'] ?? [];
$note       = trim((string) ($input['note'] ?? ''));
$address    = trim((string) ($input['delivery_address'] ?? ''));
$rawMethod  = strtolower(trim((string) ($input['payment_method'] ?? 'cash')));
$payMethod  = in_array($rawMethod, ['cash', 'bkash', 'nagad', 'bank_transfer'], true) ? $rawMethod : 'cash';
$payRef     = trim((string) ($input['payment_ref'] ?? ''));

if (!is_array($items) || empty($items)) {
    Response::error('Please add at least one product to your order.', 422);
}

$pdo = Database::connection();

// Ensure user has a linked contact record (auto-create one if needed)
$cStmt = $pdo->prepare('SELECT id, name FROM contacts WHERE user_id = :uid LIMIT 1');
$cStmt->execute([':uid' => $userId]);
$contact = $cStmt->fetch(PDO::FETCH_ASSOC);

if (!$contact) {
    $fullName = trim(($authUser['first_name'] ?? '') . ' ' . ($authUser['last_name'] ?? '')) ?: $authUser['username'];
    $cidCode  = 'CU-' . str_pad((string) $userId, 4, '0', STR_PAD_LEFT);
    $insC     = $pdo->prepare(
        "INSERT INTO contacts (business_id, user_id, type, contact_id, first_name, name, mobile, email, address_line_1, created_by)
         VALUES (:biz, :uid, 'customer', :cid, :fn, :name, :mob, :em, :addr, :uid2)"
    );
    $insC->execute([
        ':biz'  => $businessId,
        ':uid'  => $userId,
        ':cid'  => $cidCode,
        ':fn'   => $fullName,
        ':name' => $fullName,
        ':mob'  => $authUser['phone'] ?? null,
        ':em'   => $authUser['email'] ?? null,
        ':addr' => $address !== '' ? $address : null,
        ':uid2' => $userId,
    ]);
    $contactId   = (int) $pdo->lastInsertId();
    $contactName = $fullName;
} else {
    $contactId   = (int) $contact['id'];
    $contactName = (string) $contact['name'];
}

$result = Database::transaction(function (PDO $db) use (
    $businessId,
    $locationId,
    $contactId,
    $contactName,
    $userId,
    $items,
    $note,
    $address,
    $payMethod,
    $payRef
): array {
    $totalBeforeTax = 0.0;
    $resolvedLines  = [];

    $varStmt = $db->prepare(
        "SELECT v.id AS variation_id, v.product_id, v.sell_price_inc_tax, p.name, p.enable_stock,
                COALESCE(vld.qty_available, 0) AS qty_available
         FROM variations v
         INNER JOIN products p ON p.id = v.product_id
         LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :loc
         WHERE v.id = :vid AND p.business_id = :biz AND p.is_inactive = 0
         LIMIT 1"
    );

    foreach ($items as $raw) {
        $vid = (int) ($raw['variation_id'] ?? 0);
        $qty = (float) ($raw['quantity'] ?? 0);
        if ($vid <= 0 || $qty <= 0) {
            continue;
        }

        $varStmt->execute([':loc' => $locationId, ':vid' => $vid, ':biz' => $businessId]);
        $prod = $varStmt->fetch(PDO::FETCH_ASSOC);
        if (!$prod) {
            throw new RuntimeException('Selected product not found.');
        }

        if ((int) $prod['enable_stock'] === 1 && (float) $prod['qty_available'] < $qty) {
            throw new RuntimeException("Insufficient stock for {$prod['name']} (Available: {$prod['qty_available']}).");
        }

        $unitPrice = round((float) $prod['sell_price_inc_tax'], 2);
        $lineTotal = round($unitPrice * $qty, 2);
        $totalBeforeTax += $lineTotal;

        $resolvedLines[] = [
            'product_id'   => (int) $prod['product_id'],
            'variation_id' => $vid,
            'quantity'     => $qty,
            'unit_price'   => $unitPrice,
            'enable_stock' => (int) $prod['enable_stock'],
        ];
    }

    if (empty($resolvedLines)) {
        throw new RuntimeException('No valid order items provided.');
    }

    $invoiceNo = SalesService::nextInvoiceNo($db, $businessId, $locationId);
    $now       = date('Y-m-d H:i:s');
    $netBeforeInv = round($totalBeforeTax, 2);
    $isInvestor   = SalesService::isApprovedInvestorUser($db, $userId);
    $invDiscPct   = $isInvestor ? SalesService::INVESTOR_DISCOUNT_PERCENT : 0.0;
    $invDiscAmt   = $isInvestor ? round($netBeforeInv * ($invDiscPct / 100.0), 2) : 0.0;
    $finalTotal   = (float) ceil(max(0.0, round($netBeforeInv - $invDiscAmt, 2)));

    $txStmt = $db->prepare(
        "INSERT INTO transactions (
            business_id, location_id, type, sub_type, status, payment_status, shipping_status,
            contact_id, invoice_no, transaction_date,
            total_before_tax, tax_amount, investor_discount_percent, investor_discount_amount, final_total,
            shipping_details, delivered_to, additional_notes,
            is_direct_sale, created_by, created_at
        ) VALUES (
            :biz, :loc, 'sell', 'online_order', 'draft', 'due', 'ordered',
            :cid, :inv, :tdate1,
            :tot1, 0, :inv_pct, :inv_amt, :tot2,
            :sdet, :dto, :notes,
            1, :uid, :tdate2
        )"
    );
    $metaTag = '[Payment: ' . $payMethod . ($payRef !== '' ? ' | Ref: ' . $payRef : '') . ']';
    $combinedNote = trim($metaTag . ($note !== '' ? ' ' . $note : ' Placed via User Portal'));

    $txStmt->execute([
        ':biz'     => $businessId,
        ':loc'     => $locationId,
        ':cid'     => $contactId,
        ':inv'     => $invoiceNo,
        ':tdate1'  => $now,
        ':tot1'    => $netBeforeInv,
        ':inv_pct' => $invDiscPct,
        ':inv_amt' => $invDiscAmt,
        ':tot2'    => $finalTotal,
        ':sdet'    => $address !== '' ? $address : null,
        ':dto'     => $contactName,
        ':notes'   => $combinedNote,
        ':uid'     => $userId,
        ':tdate2'  => $now,
    ]);
    $txId = (int) $db->lastInsertId();

    $lineStmt = $db->prepare(
        "INSERT INTO transaction_sell_lines (
            transaction_id, product_id, variation_id, quantity,
            unit_price_before_discount, unit_price, unit_price_inc_tax
        ) VALUES (:tid, :pid, :vid, :qty, :up1, :up2, :up3)"
    );

    foreach ($resolvedLines as $line) {
        $lineStmt->execute([
            ':tid' => $txId,
            ':pid' => $line['product_id'],
            ':vid' => $line['variation_id'],
            ':qty' => $line['quantity'],
            ':up1' => $line['unit_price'],
            ':up2' => $line['unit_price'],
            ':up3' => $line['unit_price'],
        ]);
    }

    return [
        'transaction_id'            => $txId,
        'invoice_no'                => $invoiceNo,
        'total_before_tax'          => $netBeforeInv,
        'investor_discount_percent' => $invDiscPct,
        'investor_discount_amount'  => $invDiscAmt,
        'final_total'               => $finalTotal,
    ];
});

if (class_exists('NotificationService')) {
    NotificationService::send(
        $pdo,
        $businessId,
        'admin',
        null,
        'order',
        'নতুন অনলাইন অর্ডার এসেছে!',
        'New Online Order Received!',
        "ইনভয়েস #{$result['invoice_no']} — মোট ৳" . number_format((float) $result['final_total'], 0),
        "Invoice #{$result['invoice_no']} — Total ৳" . number_format((float) $result['final_total'], 0),
        '/sells/online-orders'
    );
}

Response::json([
    'message' => 'Order placed successfully!',
    'order'   => $result,
], 201);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('user');
$userId     = (int) $authUser['id'];
$businessId = (int) ($authUser['business_id'] ?? 1);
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

$locStmt = $pdo->prepare('SELECT id FROM business_locations WHERE business_id = :biz AND is_active = 1 ORDER BY id ASC LIMIT 1');
$locStmt->execute([':biz' => $businessId]);
$locationId = (int) ($locStmt->fetchColumn() ?: 1);

// Ensure user has a linked contact record (auto-create one if needed)
$nameParts   = array_filter([
    trim((string) ($authUser['prefix'] ?? '')),
    trim((string) ($authUser['first_name'] ?? '')),
    trim((string) ($authUser['middle_name'] ?? '')),
    trim((string) ($authUser['last_name'] ?? '')),
], static fn(string $s): bool => $s !== '');
$contactName = !empty($nameParts) ? implode(' ', $nameParts) : (string) $authUser['username'];
$contactId   = UserModel::ensureCustomerContact($pdo, $userId, [
    'business_id' => $businessId,
    'address'     => $address,
]);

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
        "SELECT v.id AS variation_id, v.product_id, v.sell_price_inc_tax, p.name, p.type AS product_type, p.enable_stock,
                CASE
                  WHEN p.type = 'combo' AND EXISTS (
                    SELECT 1 FROM combo_product_items ci0 WHERE ci0.business_id = p.business_id AND ci0.product_id = p.id
                  ) THEN COALESCE((
                    SELECT MIN(FLOOR(COALESCE(vld_c.qty_available, 0) / GREATEST(0.0001, ci.quantity)))
                    FROM combo_product_items ci
                    INNER JOIN products pc ON pc.id = ci.component_product_id AND pc.business_id = p.business_id
                    LEFT JOIN variation_location_details vld_c ON vld_c.variation_id = ci.component_variation_id AND vld_c.location_id = :loc_combo
                    WHERE ci.business_id = p.business_id AND ci.product_id = p.id AND pc.enable_stock = 1
                  ), 999999)
                  ELSE COALESCE(vld.qty_available, 0)
                END AS qty_available
         FROM variations v
         INNER JOIN products p ON p.id = v.product_id
         LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :loc
         WHERE v.id = :vid AND p.business_id = :biz AND p.is_inactive = 0 AND p.not_for_selling = 0
         LIMIT 1"
    );

    // Aggregate duplicate variation_ids first so stock check cannot be bypassed via split lines
    $qtyByVariation = [];
    foreach ($items as $raw) {
        $vid = (int) ($raw['variation_id'] ?? 0);
        $qty = (float) ($raw['quantity'] ?? 0);
        if ($vid <= 0 || !is_finite($qty) || $qty <= 0) {
            continue;
        }
        $qtyByVariation[$vid] = ($qtyByVariation[$vid] ?? 0.0) + $qty;
    }

    foreach ($qtyByVariation as $vid => $qty) {
        $varStmt->execute([':loc' => $locationId, ':loc_combo' => $locationId, ':vid' => $vid, ':biz' => $businessId]);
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
        'item_count'                => count($resolvedLines),
    ];
});

if (class_exists('NotificationService')) {
    $custName = trim((string) ($authUser['name'] ?? $authUser['first_name'] ?? 'Customer'));
    $custMob  = trim((string) ($authUser['phone'] ?? $authUser['mobile'] ?? ''));
    $itemCnt  = (int) ($result['item_count'] ?? 0);
    $payLabel = ucfirst(str_replace('_', ' ', $payMethod !== '' ? $payMethod : 'cash'));
    $amtStr   = number_format((float) $result['final_total'], 0);
    $whoStr   = $custMob !== '' ? "{$custName} ({$custMob})" : $custName;

    NotificationService::send(
        $pdo,
        $businessId,
        'admin',
        null,
        'order',
        "নতুন অনলাইন অর্ডার #{$result['invoice_no']} · ৳{$amtStr}",
        "New Online Order #{$result['invoice_no']} · ৳{$amtStr}",
        "{$whoStr} · {$itemCnt}টি পণ্য · {$payLabel}",
        "{$whoStr} · {$itemCnt} items · {$payLabel}",
        '/online-orders'
    );
}

Response::json([
    'message' => 'Order placed successfully!',
    'order'   => $result,
], 201);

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

$fromLoc = (int) ($input['from_location_id'] ?? 0);
$toLoc   = (int) ($input['to_location_id'] ?? 0);
$rawStatus = (string) ($input['status'] ?? 'completed');
$status  = in_array($rawStatus, ['pending', 'in_transit', 'completed'], true) ? $rawStatus : 'completed';
$shipping = (float) ($input['shipping_charges'] ?? 0);
$items   = (array) ($input['items'] ?? []);

if ($fromLoc <= 0 || $toLoc <= 0 || $fromLoc === $toLoc || empty($items)) {
    Response::error('Different source and destination branches and at least one item are required.', 422);
}
$locChk = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
$locChk->execute([':id' => $fromLoc, ':biz' => $businessId]);
if (!$locChk->fetch()) {
    Response::error('Invalid source location.', 422);
}
$locChk->execute([':id' => $toLoc, ':biz' => $businessId]);
if (!$locChk->fetch()) {
    Response::error('Invalid destination location.', 422);
}
BusinessRules::enforceLocationAccess($authUser, $fromLoc);
BusinessRules::enforceLocationAccess($authUser, $toLoc);

$txDate = BusinessRules::normalizeDateTime((string) ($input['transaction_date'] ?? ''));

$subTotal = 0.0;
$parsed = [];
foreach ($items as $item) {
    $pid  = (int) ($item['product_id'] ?? 0);
    $vid  = (int) ($item['variation_id'] ?? 0);
    $qty  = (float) ($item['quantity'] ?? 0);
    $cost = (float) ($item['unit_price'] ?? 0);
    if ($pid <= 0 || $vid <= 0 || $qty <= 0) {
        continue;
    }
    $subTotal += $qty * $cost;
    $parsed[] = [
        'product_id'   => $pid,
        'variation_id' => $vid,
        'quantity'     => $qty,
        'unit_price'   => $cost,
    ];
}

if (empty($parsed)) {
    Response::error('Valid items with quantity > 0 are required.', 422);
}

$finalTotal = $subTotal + $shipping;

$res = Database::transaction(function (PDO $db) use (
    $businessId, $fromLoc, $toLoc, $status, $shipping, $subTotal, $finalTotal,
    $txDate, $input, $authUser, $parsed
): array {
    $refNo = trim((string) ($input['ref_no'] ?? ''));
    if ($refNo === '') {
        $refNo = StockService::nextReference($db, $businessId, 'stock_transfer', 'ST');
    }

    // Outgoing transfer transaction
    $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, ref_no,
            transaction_date, total_before_tax, shipping_charges, final_total,
            additional_notes, created_by
         ) VALUES (
            :biz, :lid, "stock_transfer", :status, "paid", :ref,
            :tx_date, :sub, :ship, :total, :notes, :uid
         )'
    )->execute([
        ':biz'     => $businessId,
        ':lid'     => $fromLoc,
        ':status'  => $status,
        ':ref'     => $refNo,
        ':tx_date' => $txDate,
        ':sub'     => $subTotal,
        ':ship'    => $shipping,
        ':total'   => $finalTotal,
        ':notes'   => trim((string) ($input['additional_notes'] ?? '')),
        ':uid'     => $authUser['id'],
    ]);
    $outId = (int) $db->lastInsertId();

    // Incoming transfer transaction linked via transfer_parent_id
    $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, ref_no,
            transfer_parent_id, transaction_date, total_before_tax, shipping_charges,
            final_total, additional_notes, created_by
         ) VALUES (
            :biz, :lid, "stock_transfer", :status, "paid", :ref,
            :parent, :tx_date, :sub, :ship, :total, :notes, :uid
         )'
    )->execute([
        ':biz'     => $businessId,
        ':lid'     => $toLoc,
        ':status'  => $status,
        ':ref'     => $refNo,
        ':parent'  => $outId,
        ':tx_date' => $txDate,
        ':sub'     => $subTotal,
        ':ship'    => $shipping,
        ':total'   => $finalTotal,
        ':notes'   => trim((string) ($input['additional_notes'] ?? '')),
        ':uid'     => $authUser['id'],
    ]);
    $inId = (int) $db->lastInsertId();

    $insLine = $db->prepare(
        'INSERT INTO purchase_lines (transaction_id, product_id, variation_id, quantity, purchase_price, purchase_price_inc_tax)
         VALUES (:tx, :pid, :vid, :qty, :pp, :pp2)'
    );

    $ownChk = $db->prepare(
        'SELECT v.id FROM variations v INNER JOIN products p ON p.id = v.product_id
         WHERE v.id = :vid AND p.id = :pid AND p.business_id = :biz LIMIT 1'
    );

    foreach ($parsed as $line) {
        $ownChk->execute([':vid' => $line['variation_id'], ':pid' => $line['product_id'], ':biz' => $businessId]);
        if (!$ownChk->fetchColumn()) {
            throw new RuntimeException('Invalid product/variation in stock transfer items.');
        }
        $insLine->execute([
            ':tx'  => $outId,
            ':pid' => $line['product_id'],
            ':vid' => $line['variation_id'],
            ':qty' => $line['quantity'],
            ':pp'  => $line['unit_price'],
            ':pp2' => $line['unit_price'],
        ]);
        $insLine->execute([
            ':tx'  => $inId,
            ':pid' => $line['product_id'],
            ':vid' => $line['variation_id'],
            ':qty' => $line['quantity'],
            ':pp'  => $line['unit_price'],
            ':pp2' => $line['unit_price'],
        ]);

        if ($status === 'completed') {
            StockService::adjustLocationStock($db, $line['product_id'], $line['variation_id'], $fromLoc, -$line['quantity'], true);
            StockService::adjustLocationStock($db, $line['product_id'], $line['variation_id'], $toLoc, $line['quantity'], false);
        }
    }

    return ['id' => $outId, 'ref_no' => $refNo, 'final_total' => $finalTotal];
});

Response::json($res, 201);

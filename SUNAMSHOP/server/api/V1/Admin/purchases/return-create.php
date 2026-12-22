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

// Support multipart FormData where items is JSON string
$itemsRaw = $input['items'] ?? [];
if (is_string($itemsRaw)) {
    $itemsRaw = json_decode($itemsRaw, true) ?? [];
}

$locationId = (int) ($input['location_id'] ?? 0);
$contactId  = (int) ($input['contact_id'] ?? 0);
$taxAmount  = (float) ($input['tax_amount'] ?? 0);

if ($locationId <= 0 || $contactId <= 0 || empty($itemsRaw)) {
    Response::error('Supplier, branch, and return items are required.', 422);
}

$txDate = trim((string) ($input['transaction_date'] ?? date('Y-m-d H:i:s')));
if (strlen($txDate) === 10) {
    $txDate .= ' ' . date('H:i:s');
}

$docPath = null;
if (!empty($_FILES['document']['tmp_name'])) {
    $maxBytes = (int) Config::get('MAX_UPLOAD_BYTES', '20971520');
    if ((int) $_FILES['document']['size'] > $maxBytes) {
        Response::error('Document exceeds 20 MB limit.', 422);
    }
    $ext = strtolower(pathinfo((string) $_FILES['document']['name'], PATHINFO_EXTENSION));
    if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'avif'], true)) {
        Response::error('Unsupported document image format.', 422);
    }
    $dir = dirname(__DIR__, 4) . '/public/uploads/documents';
    if (!is_dir($dir)) {
        mkdir($dir, 0755, true);
    }
    $fname = 'pr_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    if (move_uploaded_file($_FILES['document']['tmp_name'], $dir . '/' . $fname)) {
        $docPath = 'uploads/documents/' . $fname;
    }
}

$subTotal = 0.0;
$parsed = [];
foreach ($itemsRaw as $item) {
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
    Response::error('Valid return items required.', 422);
}

$finalTotal = max(0, $subTotal + $taxAmount);

$res = Database::transaction(function (PDO $db) use (
    $businessId, $locationId, $contactId, $authUser, $input,
    $txDate, $subTotal, $taxAmount, $finalTotal, $docPath, $parsed
): array {
    $refNo = trim((string) ($input['ref_no'] ?? ''));
    if ($refNo === '') {
        $refNo = StockService::nextReference($db, $businessId, 'purchase_return', 'PR');
    }

    $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, contact_id, ref_no,
            transaction_date, total_before_tax, tax_amount, final_total, document, created_by
         ) VALUES (
            :biz, :lid, "purchase_return", "final", "due", :cid, :ref,
            :tx_date, :sub, :tax, :total, :doc, :uid
         )'
    )->execute([
        ':biz'     => $businessId,
        ':lid'     => $locationId,
        ':cid'     => $contactId,
        ':ref'     => $refNo,
        ':tx_date' => $txDate,
        ':sub'     => $subTotal,
        ':tax'     => $taxAmount,
        ':total'   => $finalTotal,
        ':doc'     => $docPath,
        ':uid'     => $authUser['id'],
    ]);

    $txId = (int) $db->lastInsertId();
    $insLine = $db->prepare(
        'INSERT INTO purchase_lines (transaction_id, product_id, variation_id, quantity, purchase_price, purchase_price_inc_tax)
         VALUES (:tx, :pid, :vid, :qty, :pp, :pp2)'
    );

    foreach ($parsed as $line) {
        StockService::adjustLocationStock(
            $db,
            $line['product_id'],
            $line['variation_id'],
            $locationId,
            -$line['quantity'],
            true
        );
        StockService::consumeFifoLines(
            $db,
            $businessId,
            $locationId,
            $line['variation_id'],
            $line['quantity'],
            'quantity_returned'
        );

        $insLine->execute([
            ':tx'  => $txId,
            ':pid' => $line['product_id'],
            ':vid' => $line['variation_id'],
            ':qty' => $line['quantity'],
            ':pp'  => $line['unit_price'],
            ':pp2' => $line['unit_price'],
        ]);
    }

    return ['id' => $txId, 'ref_no' => $refNo, 'final_total' => $finalTotal];
});

Response::json($res, 201);

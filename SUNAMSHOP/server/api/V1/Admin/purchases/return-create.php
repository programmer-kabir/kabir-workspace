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
$taxId      = !empty($input['tax_id']) ? (int) $input['tax_id'] : null;
$taxAmount  = (float) ($input['tax_amount'] ?? 0);

if ($locationId <= 0 || $contactId <= 0 || empty($itemsRaw)) {
    Response::error('Supplier, branch, and return items are required.', 422);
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
    Response::error('Selected supplier is inactive. Activate the supplier first.', 422);
}

$txDate = BusinessRules::normalizeDateTime((string) ($input['transaction_date'] ?? ''));

$subTotal = 0.0;
$parsed = [];
foreach ($itemsRaw as $item) {
    $pid  = (int) ($item['product_id'] ?? 0);
    $vid  = (int) ($item['variation_id'] ?? 0);
    $qty  = (float) ($item['quantity'] ?? 0);
    $cost = (float) ($item['unit_price'] ?? 0);
    $lot  = trim((string) ($item['lot_number'] ?? ''));
    if ($pid <= 0 || $vid <= 0 || $qty <= 0) {
        continue;
    }
    $subTotal += $qty * $cost;
    $parsed[] = [
        'product_id'   => $pid,
        'variation_id' => $vid,
        'quantity'     => $qty,
        'unit_price'   => $cost,
        'lot_number'   => $lot !== '' ? mb_substr($lot, 0, 100) : null,
    ];
}

if (empty($parsed)) {
    Response::error('Valid return items required.', 422);
}

if ($taxId !== null) {
    $tStmt = $pdo->prepare('SELECT amount FROM tax_rates WHERE id = :id AND business_id = :biz LIMIT 1');
    $tStmt->execute([':id' => $taxId, ':biz' => $businessId]);
    $tRate = $tStmt->fetchColumn();
    if ($tRate === false) {
        Response::error('Invalid tax rate selected.', 422);
    }
    $taxAmount = round($subTotal * ((float) $tRate / 100), 2);
} else {
    $taxAmount = max(0.0, $taxAmount);
}

$docPath = null;
if (isset($_FILES['document']) && is_array($_FILES['document'])) {
    $dFile = $_FILES['document'];
    $dErr  = (int) ($dFile['error'] ?? UPLOAD_ERR_NO_FILE);
    if ($dErr !== UPLOAD_ERR_NO_FILE) {
        if ($dErr !== UPLOAD_ERR_OK) {
            Response::error('Document upload failed (check file size limit).', 422);
        }
        $maxBytes = (int) Config::get('MAX_UPLOAD_BYTES', '20971520');
        $dSize    = (int) ($dFile['size'] ?? 0);
        $dTmp     = (string) ($dFile['tmp_name'] ?? '');
        if ($dSize <= 0 || $dSize > $maxBytes) {
            Response::error('Document must be between 1 byte and 20 MB.', 422);
        }
        if ($dTmp === '' || !is_uploaded_file($dTmp)) {
            Response::error('Invalid document upload.', 422);
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $dMime = $finfo->file($dTmp) ?: '';
        $allowedMimes = [
            'application/pdf' => 'pdf',
            'image/jpeg'      => 'jpg',
            'image/png'       => 'png',
            'image/webp'      => 'webp',
            'image/gif'       => 'gif',
            'image/bmp'       => 'bmp',
            'image/avif'      => 'avif',
        ];
        if (!isset($allowedMimes[$dMime])) {
            Response::error('Unsupported document format (use valid PDF or image).', 422);
        }
        $dir = ImageService::publicRoot() . '/uploads/documents';
        if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
            Response::error('Unable to create document upload folder.', 500);
        }
        $fname = 'pr_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $allowedMimes[$dMime];
        if (!move_uploaded_file($dTmp, $dir . '/' . $fname)) {
            Response::error('Failed to store document file.', 500);
        }
        $docPath = 'uploads/documents/' . $fname;
    }
}

$finalTotal = max(0, $subTotal + $taxAmount);

try {
$res = Database::transaction(function (PDO $db) use (
    $businessId, $locationId, $contactId, $authUser, $input,
    $txDate, $subTotal, $taxId, $taxAmount, $finalTotal, $docPath, $parsed
): array {
    $refNo = trim((string) ($input['ref_no'] ?? ''));
    if ($refNo === '') {
        $refNo = StockService::nextReference($db, $businessId, 'purchase_return', 'PR');
    }

    $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, contact_id, ref_no,
            transaction_date, total_before_tax, tax_id, tax_amount, final_total, document, created_by
         ) VALUES (
            :biz, :lid, "purchase_return", "final", "due", :cid, :ref,
            :tx_date, :sub, :tax_id, :tax, :total, :doc, :uid
         )'
    )->execute([
        ':biz'     => $businessId,
        ':lid'     => $locationId,
        ':cid'     => $contactId,
        ':ref'     => $refNo,
        ':tx_date' => $txDate,
        ':sub'     => $subTotal,
        ':tax_id'  => $taxId,
        ':tax'     => $taxAmount,
        ':total'   => $finalTotal,
        ':doc'     => $docPath,
        ':uid'     => $authUser['id'],
    ]);

    $txId = (int) $db->lastInsertId();
    $insLine = $db->prepare(
        'INSERT INTO purchase_lines (transaction_id, product_id, variation_id, quantity, purchase_price, purchase_price_inc_tax, lot_number)
         VALUES (:tx, :pid, :vid, :qty, :pp, :pp2, :lot)'
    );

    $ownChk = $db->prepare(
        'SELECT v.id FROM variations v INNER JOIN products p ON p.id = v.product_id
         WHERE v.id = :vid AND p.id = :pid AND p.business_id = :biz LIMIT 1'
    );

    foreach ($parsed as $line) {
        $ownChk->execute([':vid' => $line['variation_id'], ':pid' => $line['product_id'], ':biz' => $businessId]);
        if (!$ownChk->fetchColumn()) {
            throw new RuntimeException('Invalid product/variation in purchase return items.');
        }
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
            ':lot' => $line['lot_number'],
        ]);
    }

    return ['id' => $txId, 'ref_no' => $refNo, 'final_total' => $finalTotal];
});
} catch (Throwable $e) {
    if ($docPath !== null) {
        ImageService::deleteRelativeFile($docPath);
    }
    throw $e;
}

Response::json($res, 201);

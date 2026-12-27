<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'PUT';
if ($method !== 'PUT' && $method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'purchase.update');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();
if (!empty($_POST['payload']) && is_string($_POST['payload'])) {
    $decoded = json_decode($_POST['payload'], true);
    if (is_array($decoded)) {
        $input = $decoded;
    }
}
$id         = (int) ($_GET['id'] ?? $input['id'] ?? 0);

if ($id <= 0) {
    Response::error('Purchase ID is required.', 422);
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
if (!$supChk->fetch(PDO::FETCH_ASSOC)) {
    Response::error('Invalid supplier.', 422);
}

$txDate = BusinessRules::normalizeDateTime((string) ($input['transaction_date'] ?? ''));

$discType   = ($input['discount_type'] ?? 'fixed') === 'percentage' ? 'percentage' : 'fixed';
$discInput  = (float) ($input['discount_amount'] ?? 0);
$addCharges = (float) ($input['additional_expense_amount'] ?? 0);

$subTotal    = 0.0;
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
    $subTotal   += $qty * $netUnitCost;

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
$finalTotal    = max(0.0, $subTotal - $discountTotal + $addCharges);

$result = Database::transaction(function (PDO $db) use (
    $id, $businessId, $locationId, $contactId, $authUser, $status,
    $txDate, $subTotal, $discType, $discountTotal, $addCharges, $finalTotal, $input, $parsedItems
): array {
    $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "purchase" LIMIT 1 FOR UPDATE');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $tx = $stmt->fetch();
    if (!$tx) {
        Response::error('Purchase not found.', 404);
    }

    BusinessRules::enforceLocationAccess($authUser, (int) $tx['location_id']);
    BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $tx['transaction_date']);

    // Reverse old stock if previously received (unless FIFO consumed/adjusted/returned)
    if ($tx['status'] === 'received') {
        $oldLines = $db->prepare(
            'SELECT product_id, variation_id, quantity, quantity_sold, quantity_adjusted, quantity_returned
             FROM purchase_lines WHERE transaction_id = :tx'
        );
        $oldLines->execute([':tx' => $id]);
        foreach ($oldLines->fetchAll() as $ol) {
            if ((float) $ol['quantity_sold'] > 0 || (float) $ol['quantity_adjusted'] > 0 || (float) $ol['quantity_returned'] > 0) {
                throw new RuntimeException('Cannot modify lines: some stock from this purchase has already been sold, adjusted, or returned.');
            }
            StockService::adjustLocationStock(
                $db,
                (int) $ol['product_id'],
                (int) $ol['variation_id'],
                (int) $tx['location_id'],
                -(float) $ol['quantity'],
                true
            );
        }
    }

    $db->prepare('DELETE FROM purchase_lines WHERE transaction_id = :tx')->execute([':tx' => $id]);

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
            ':tx'     => $id,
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

    $paidStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx');
    $paidStmt->execute([':tx' => $id]);
    $paidAmount = (float) $paidStmt->fetchColumn();

    $paymentStatus = 'due';
    if ($paidAmount >= ($finalTotal - 0.009) && $finalTotal > 0) {
        $paymentStatus = 'paid';
    } elseif ($paidAmount > 0) {
        $paymentStatus = 'partial';
    }

    $refNo = trim((string) ($input['ref_no'] ?? $tx['ref_no']));
    $db->prepare(
        'UPDATE transactions SET
            location_id = :lid, status = :status, payment_status = :pstatus, contact_id = :cid,
            ref_no = :ref, transaction_date = :tx_date, total_before_tax = :sub,
            discount_type = :dtype, discount_amount = :damt, additional_expense_amount = :add_exp,
            final_total = :total, additional_notes = :notes
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':lid'     => $locationId,
        ':status'  => $status,
        ':pstatus' => $paymentStatus,
        ':cid'     => $contactId,
        ':ref'     => $refNo,
        ':tx_date' => $txDate,
        ':sub'     => $subTotal,
        ':dtype'   => $discType,
        ':damt'    => $discountTotal,
        ':add_exp' => $addCharges,
        ':total'   => $finalTotal,
        ':notes'   => trim((string) ($input['additional_notes'] ?? '')),
        ':id'      => $id,
        ':biz'     => $businessId,
    ]);

    $db->prepare(
        'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
         VALUES (:biz, :uid, :subj, :sid, "purchase_updated", :desc)'
    )->execute([
        ':biz'  => $businessId,
        ':uid'  => $authUser['id'],
        ':subj' => 'App\\Transaction',
        ':sid'  => $id,
        ':desc' => "Purchase {$refNo} updated ({$status}) total {$finalTotal}",
    ]);

    return ['id' => $id, 'ref_no' => $refNo, 'final_total' => $finalTotal, 'payment_status' => $paymentStatus];
});

if (array_key_exists('existing_documents', $input) || !empty($_FILES['documents'])) {
    $expectedPrefix = "uploads/purchases/{$id}/";
    $existingDocs = array_values(array_filter(
        array_map('strval', (array) ($input['existing_documents'] ?? [])),
        static fn(string $v): bool => $v !== '' && !str_contains($v, '..') && str_starts_with(ltrim($v, '/'), $expectedPrefix)
    ));
    $newDocs = !empty($_FILES['documents'])
        ? ImageService::processPurchaseDocuments($_FILES['documents'], (int) $id)
        : [];
    $allDocs = array_values(array_unique(array_merge($existingDocs, $newDocs)));
    Database::connection()->prepare('UPDATE transactions SET document = :doc WHERE id = :id')->execute([
        ':doc' => !empty($allDocs) ? json_encode($allDocs, JSON_UNESCAPED_SLASHES) : null,
        ':id'  => (int) $id,
    ]);
    $result['documents'] = $allDocs;
}

Response::json($result);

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
$adjDir     = ($input['adj_direction'] ?? 'decrease') === 'increase' ? 'increase' : 'decrease';
$adjType    = ($input['adjustment_type'] ?? 'normal') === 'abnormal' ? 'abnormal' : 'normal';
$reason     = trim((string) ($input['additional_notes'] ?? 'Damage Product'));
$recovered  = (float) ($input['total_amount_recovered'] ?? 0);
$items      = (array) ($input['items'] ?? []);

if ($locationId <= 0 || empty($items)) {
    Response::error('Business location and at least one product are required.', 422);
}
$locChk = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
$locChk->execute([':id' => $locationId, ':biz' => $businessId]);
if (!$locChk->fetch()) {
    Response::error('Invalid business location.', 422);
}
BusinessRules::enforceLocationAccess($authUser, $locationId);

$txDate = BusinessRules::normalizeDateTime((string) ($input['transaction_date'] ?? ''));

$totalAmount = 0.0;
$parsed = [];
foreach ($items as $item) {
    $pid  = (int) ($item['product_id'] ?? 0);
    $vid  = (int) ($item['variation_id'] ?? 0);
    $qty  = (float) ($item['quantity'] ?? 0);
    $cost = (float) ($item['unit_price'] ?? 0);
    if ($pid <= 0 || $vid <= 0 || $qty <= 0) {
        continue;
    }
    $totalAmount += $qty * $cost;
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

$res = Database::transaction(function (PDO $db) use (
    $businessId, $locationId, $adjDir, $adjType, $reason, $recovered,
    $totalAmount, $txDate, $input, $authUser, $parsed
): array {
    $refNo = trim((string) ($input['ref_no'] ?? ''));
    if ($refNo === '') {
        $refNo = StockService::nextReference($db, $businessId, 'stock_adjustment', 'SA');
    }

    $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, sub_type, status, payment_status, ref_no,
            transaction_date, total_before_tax, final_total, total_amount_recovered,
            adjustment_type, additional_notes, created_by
         ) VALUES (
            :biz, :lid, "stock_adjustment", :sub_type, "final", "paid", :ref,
            :tx_date, :t1, :t2, :rec, :atype, :notes, :uid
         )'
    )->execute([
        ':biz'      => $businessId,
        ':lid'      => $locationId,
        ':sub_type' => $adjDir,
        ':ref'      => $refNo,
        ':tx_date'  => $txDate,
        ':t1'       => $totalAmount,
        ':t2'       => $totalAmount,
        ':rec'      => $recovered,
        ':atype'    => $adjType,
        ':notes'    => $reason,
        ':uid'      => $authUser['id'],
    ]);

    $txId = (int) $db->lastInsertId();
    $insLine = $db->prepare(
        'INSERT INTO stock_adjustment_lines (transaction_id, product_id, variation_id, quantity, unit_price)
         VALUES (:tx, :pid, :vid, :qty, :up)'
    );

    $ownChk = $db->prepare(
        'SELECT v.id FROM variations v INNER JOIN products p ON p.id = v.product_id
         WHERE v.id = :vid AND p.id = :pid AND p.business_id = :biz LIMIT 1'
    );

    foreach ($parsed as $line) {
        $ownChk->execute([':vid' => $line['variation_id'], ':pid' => $line['product_id'], ':biz' => $businessId]);
        if (!$ownChk->fetchColumn()) {
            throw new RuntimeException('Invalid product/variation in stock adjustment items.');
        }
        $delta = $adjDir === 'increase' ? $line['quantity'] : -$line['quantity'];
        StockService::adjustLocationStock(
            $db,
            $line['product_id'],
            $line['variation_id'],
            $locationId,
            $delta,
            $adjDir === 'decrease'
        );

        if ($adjDir === 'decrease') {
            StockService::consumeFifoLines(
                $db,
                $businessId,
                $locationId,
                $line['variation_id'],
                $line['quantity'],
                'quantity_adjusted'
            );
        }

        $insLine->execute([
            ':tx'  => $txId,
            ':pid' => $line['product_id'],
            ':vid' => $line['variation_id'],
            ':qty' => $line['quantity'],
            ':up'  => $line['unit_price'],
        ]);
    }

    if ($recovered > 0 && class_exists('CashLedgerService') && CashLedgerService::tablesReady($db)) {
        $recMethod = strtolower(trim((string) ($input['recovery_method'] ?? 'cash')));
        $recAid = AccountService::resolveAccountId(
            $db,
            $businessId,
            !empty($input['account_id']) ? (int) $input['account_id'] : null,
            $locationId,
            $recMethod
        );
        if ($recAid !== null && $recAid > 0) {
            CashLedgerService::recordEntry($db, $businessId, [
                'direction'      => 'in',
                'category'       => 'damage_recovery',
                'account_id'     => $recAid,
                'transaction_id' => $txId,
                'source_key'     => 'stk_rec:' . $txId,
                'source_ref'     => $refNo,
                'amount'         => round($recovered, 2),
                'entry_date'     => $txDate,
                'payment_method' => $recMethod,
                'note'           => "Stock adjustment recovery ({$refNo}) — {$reason}",
                'created_by'     => (int) $authUser['id'],
                'force_status'   => 'approved',
            ]);
        }
    }

    return ['id' => $txId, 'ref_no' => $refNo, 'final_total' => $totalAmount];
});

Response::json($res, 201);

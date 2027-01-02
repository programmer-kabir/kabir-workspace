<?php

declare(strict_types=1);

$method = $_SERVER['REQUEST_METHOD'] ?? 'PUT';
if ($method !== 'PUT' && $method !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'pos.update']);

$input = Response::requestJson();
$id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);
if ($id <= 0) {
    Response::error('Sale ID is required.', 422);
}

$result = Database::transaction(function (PDO $db) use ($authUser, $input, $id): array {
    $businessId = (int) $authUser['business_id'];

    // Shortcut: convert Draft/Quotation to Final using existing lines & customer without re-sending items
    if (!empty($input['convert_to_final'])) {
        $detail = SalesService::fetchSaleDetail($db, $businessId, $id);
        if (!$detail) {
            Response::error('Sale not found.', 404);
        }
        $s = $detail['sale'];
        $payload = [
            'location_id'       => (int) $s['location_id'],
            'contact_id'        => (int) $s['contact_id'],
            'status'            => 'final',
            'transaction_date'  => $input['transaction_date'] ?? date('Y-m-d H:i:s'),
            'discount_type'     => $s['discount_type'] ?? 'fixed',
            'discount_amount'   => (float) $s['discount_amount'],
            'tax_id'            => $s['tax_id'] ? (int) $s['tax_id'] : null,
            'shipping_charges'  => (float) $s['shipping_charges'],
            'shipping_status'   => $input['shipping_status'] ?? $s['shipping_status'],
            'additional_notes'  => $s['additional_notes'] ?? '',
            'staff_note'        => $s['staff_note'] ?? '',
            'commission_agent'  => $s['commission_agent'] ? (int) $s['commission_agent'] : null,
            'items'             => array_map(fn (array $l) => [
                'product_id'                 => (int) $l['product_id'],
                'variation_id'               => (int) $l['variation_id'],
                'quantity'                   => (float) $l['quantity'],
                'unit_price_before_discount' => (float) $l['unit_price_before_discount'],
                'line_discount_type'         => $l['line_discount_type'] ?? 'fixed',
                'line_discount_amount'       => (float) $l['line_discount_amount'],
                'tax_id'                     => $l['tax_id'] ? (int) $l['tax_id'] : null,
                'sell_line_note'             => $l['sell_line_note'] ?? '',
            ], $detail['lines']),
            'payments'          => $input['payments'] ?? [],
            'paid_amount'       => $input['paid_amount'] ?? 0,
            'payment_method'    => $input['payment_method'] ?? 'cash',
        ];
        return SalesService::createOrUpdateSale($db, $authUser, $payload, !(bool) $s['is_direct_sale'], $id);
    }

    // Shortcut: add payment to an existing sale
    if (!empty($input['add_payment'])) {
        $stmt = $db->prepare('SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "sell" LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $sale = $stmt->fetch();
        if (!$sale) {
            Response::error('Sale not found.', 404);
        }
        if ($sale['status'] !== 'final') {
            Response::error('Only finalized sales can receive payments.', 422);
        }
        BusinessRules::enforceLocationAccess($authUser, (int) $sale['location_id']);
        BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $sale['transaction_date']);
        $amt = max(0.0, (float) ($input['amount'] ?? 0));
        if ($amt <= 0) {
            Response::error('Payment amount must be greater than 0.', 422);
        }
        $prevStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx');
        $prevStmt->execute([':tx' => $id]);
        $alreadyPaid = (float) $prevStmt->fetchColumn();
        $remaining   = max(0.0, (float) $sale['final_total'] - $alreadyPaid);
        if ($remaining <= 0.009) {
            Response::error('This sale is already fully paid.', 422);
        }
        $amt = min($amt, $remaining);
        $methodName = trim((string) ($input['method'] ?? 'cash'));
        if (!in_array($methodName, SalesService::PAYMENT_METHODS, true)) {
            $methodName = 'cash';
        }
        if (strtolower($methodName) === 'advance') {
            BusinessRules::consumeContactAdvance($db, $businessId, (int) $sale['contact_id'], $amt);
        }
        $paidOn     = BusinessRules::normalizeDateTime((string) ($input['paid_on'] ?? ''));
        $payRef = StockService::nextReference($db, $businessId, 'sell_payment', 'SP');
        $accountId = AccountService::resolveAccountId(
            $db,
            $businessId,
            !empty($input['account_id']) ? (int) $input['account_id'] : null,
            (int) $sale['location_id'],
            $methodName
        );

        $db->prepare(
            'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
             VALUES (:biz, :tx, :cid, :amt, :method, :aid, :ref, :paid_on, :note, :uid)'
        )->execute([
            ':biz'     => $businessId,
            ':tx'      => $id,
            ':cid'     => $sale['contact_id'],
            ':amt'     => $amt,
            ':method'  => $methodName,
            ':aid'     => $accountId,
            ':ref'     => $payRef,
            ':paid_on' => $paidOn,
            ':note'    => trim((string) ($input['note'] ?? '')),
            ':uid'     => $authUser['id'],
        ]);
        $payId = (int) $db->lastInsertId();
        AccountService::recordPaymentEntry(
            $db, $businessId, $accountId, $id, $payId, $amt, $methodName, 'credit', $paidOn,
            trim((string) ($input['note'] ?? '')) !== '' ? trim((string) $input['note']) : ('Sale payment ' . ($sale['invoice_no'] ?? $id)),
            (int) $authUser['id']
        );

        SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], $id, $amt, $methodName, 'sell');

        $sumStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx');
        $sumStmt->execute([':tx' => $id]);
        $paidTotal = (float) $sumStmt->fetchColumn();
        $finalTot  = (float) $sale['final_total'];
        $pStatus   = $paidTotal >= ($finalTot - 0.009) ? 'paid' : ($paidTotal > 0 ? 'partial' : 'due');

        $db->prepare('UPDATE transactions SET payment_status = :ps WHERE id = :id')
           ->execute([':ps' => $pStatus, ':id' => $id]);

        $creditsEarned = 0.0;
        if ($pStatus === 'paid') {
            $creditsEarned = RewardCreditService::maybeAwardOrderCredits($db, $businessId, $id, (int) $authUser['id']);
        }

        return [
            'id'                    => $id,
            'payment_status'        => $pStatus,
            'paid_amount'           => $paidTotal,
            'reward_credits_earned' => $creditsEarned,
        ];
    }

    return SalesService::createOrUpdateSale($db, $authUser, $input, !empty($input['is_pos']), $id);
});

Response::json($result);

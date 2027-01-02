<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$businessId = (int) $authUser['business_id'];
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'shipment.view']);

    $statusFilter = trim((string) ($_GET['status'] ?? ''));
    $search       = trim((string) ($_GET['search'] ?? ''));

    $where  = ["t.business_id = :biz", "t.type = 'sell'", "t.sub_type = 'online_order'"];
    $params = [':biz' => $businessId];
    $ooLocSql = BusinessRules::locationFilterSql($authUser, 't.location_id', $params, 'ooloc');
    if ($ooLocSql !== '') {
        $where[] = preg_replace('/^\s*AND\s+/', '', $ooLocSql) ?? $ooLocSql;
    }

    if ($statusFilter === 'pending') {
        $where[] = "t.status = 'draft'";
    } elseif ($statusFilter === 'approved') {
        $where[] = "t.status = 'final'";
    } elseif ($statusFilter === 'cancelled') {
        $where[] = "t.status = 'cancelled'";
    }

    $nameExpr = UserModel::nameExpr('cu');
    if ($search !== '') {
        $where[]       = "(t.invoice_no LIKE :s1 OR {$nameExpr} LIKE :s2 OR cu.phone LIKE :s3)";
        $like          = '%' . $search . '%';
        $params[':s1'] = $like;
        $params[':s2'] = $like;
        $params[':s3'] = $like;
    }

    $whereSql = implode(' AND ', $where);

    $offersReady = OfferService::tablesReady($pdo);
    $rcReady     = RewardCreditService::tablesReady($pdo);
    $offerCols   = ($offersReady ? ', t.coupon_id, t.coupon_code, t.free_shipping_applied, t.offer_meta_json' : '')
        . ($rcReady ? ', t.reward_credits_earned, t.reward_credits_redeemed, t.reward_credit_discount' : '');
    $sql = "
        SELECT t.id, t.contact_id, t.invoice_no, t.transaction_date, t.status, t.payment_status,
               t.shipping_status, t.total_before_tax, t.discount_type, t.discount_amount,
               t.tax_id, t.tax_amount, t.shipping_charges,
               t.investor_discount_percent, t.investor_discount_amount,
               t.final_total, t.shipping_details, t.additional_notes{$offerCols},
               {$nameExpr} AS customer_name, cu.phone AS customer_mobile,
               EXISTS(
                   SELECT 1 FROM investors inv
                   INNER JOIN user_roles ur ON ur.user_id = inv.user_id
                   INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'investor'
                   WHERE inv.user_id = c.user_id AND inv.status = 'approved'
               ) AS is_approved_investor,
               (SELECT COUNT(*) FROM transaction_sell_lines tsl WHERE tsl.transaction_id = t.id) AS item_count,
               COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount
        FROM transactions t
        LEFT JOIN contacts c ON c.id = t.contact_id
        LEFT JOIN users cu ON cu.id = c.user_id
        WHERE {$whereSql}
        ORDER BY FIELD(t.status, 'draft', 'final', 'cancelled'), t.transaction_date DESC, t.id DESC
        LIMIT 100
    ";
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $orders = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $lineStmt = $pdo->prepare(
        "SELECT tsl.id, tsl.variation_id, v.name AS variation_name, p.name AS product_name, p.sku,
                tsl.quantity, tsl.unit_price_before_discount, tsl.unit_price_inc_tax, tsl.sell_line_note,
                ROUND(tsl.quantity * tsl.unit_price_inc_tax, 2) AS line_total
         FROM transaction_sell_lines tsl
         INNER JOIN products p ON p.id = tsl.product_id
         LEFT JOIN variations v ON v.id = tsl.variation_id
         WHERE tsl.transaction_id = :tid"
    );

    $payStmt = $pdo->prepare(
        "SELECT id, amount, method, payment_ref_no, paid_on, note
         FROM transaction_payments
         WHERE transaction_id = :tid
         ORDER BY paid_on ASC, id ASC"
    );

    foreach ($orders as &$o) {
        $tid = (int) $o['id'];
        $lineStmt->execute([':tid' => $tid]);
        $payStmt->execute([':tid' => $tid]);
        $itemsRaw = $lineStmt->fetchAll(PDO::FETCH_ASSOC);
        foreach ($itemsRaw as &$it) {
            $it['is_free_gift'] = OfferService::isFreeGiftNote($it['sell_line_note'] ?? null);
        }
        unset($it);
        $o['items']                     = $itemsRaw;
        $o['payments']                  = $payStmt->fetchAll(PDO::FETCH_ASSOC);
        $o['coupon_code']               = $offersReady ? ($o['coupon_code'] ?? null) : null;
        $o['free_shipping_applied']     = $offersReady ? !empty($o['free_shipping_applied']) : false;
        $o['reward_credits_earned']     = $rcReady ? round((float) ($o['reward_credits_earned'] ?? 0), 2) : 0.0;
        $o['reward_credits_redeemed']   = $rcReady ? round((float) ($o['reward_credits_redeemed'] ?? 0), 2) : 0.0;
        $o['reward_credit_discount']    = $rcReady ? round((float) ($o['reward_credit_discount'] ?? 0), 2) : 0.0;
        $o['offer_meta']                = ($offersReady && is_string($o['offer_meta_json'] ?? null))
            ? (json_decode($o['offer_meta_json'], true) ?: null)
            : null;
        unset($o['offer_meta_json']);
        $o['total_before_tax']          = round((float) ($o['total_before_tax'] ?? 0), 2);
        $o['discount_amount']           = round((float) ($o['discount_amount'] ?? 0), 2);
        $o['tax_amount']                = round((float) ($o['tax_amount'] ?? 0), 2);
        $o['shipping_charges']          = round((float) ($o['shipping_charges'] ?? 0), 2);
        $o['investor_discount_percent'] = round((float) ($o['investor_discount_percent'] ?? 0), 2);
        $o['investor_discount_amount']  = round((float) ($o['investor_discount_amount'] ?? 0), 2);
        $o['final_total']               = round((float) $o['final_total'], 2);
        $o['paid_amount']               = round((float) $o['paid_amount'], 2);
        $o['due_amount']                = ($o['status'] === 'cancelled')
            ? 0.0
            : max(0.0, round($o['final_total'] - $o['paid_amount'], 2));
        $o['is_approved_investor']      = (bool) ($o['is_approved_investor'] ?? false);
        $o['item_count']                = (int) $o['item_count'];

        // Extract customer preferred payment tag from additional_notes if present
        $notes = (string) ($o['additional_notes'] ?? '');
        $prefMethod = null;
        $prefRef = null;
        if (preg_match('/^\[Payment:\s*([a-z0-9_]+)(?:\s*\|\s*Ref:\s*([^\]]+))?\]\s*/i', $notes, $m)) {
            $prefMethod = strtolower(trim($m[1]));
            $prefRef = isset($m[2]) ? trim($m[2]) : null;
        }
        $o['preferred_payment_method'] = $prefMethod;
        $o['preferred_payment_ref']    = $prefRef;
    }
    unset($o);

    $taxStmt = $pdo->prepare('SELECT id, name, amount FROM tax_rates WHERE business_id = :biz ORDER BY id ASC');
    $taxStmt->execute([':biz' => $businessId]);

    Response::json([
        'orders'    => $orders,
        'tax_rates' => $taxStmt->fetchAll(PDO::FETCH_ASSOC),
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'sell.create', 'shipment.update']);

    $input  = Response::requestJson();
    $id     = (int) ($input['id'] ?? 0);
    $action = trim((string) ($input['action'] ?? ''));

    if ($id <= 0 || !in_array($action, ['approve', 'reject', 'deliver', 'collect_payment', 'update_shipping'], true)) {
        Response::error('Invalid order ID or action.', 422);
    }

    $result = Database::transaction(function (PDO $db) use ($businessId, $id, $action, $input, $authUser): array {
        $stmt = $db->prepare(
            "SELECT * FROM transactions
             WHERE id = :id AND business_id = :biz AND type = 'sell' AND sub_type = 'online_order'
             LIMIT 1 FOR UPDATE"
        );
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $order = $stmt->fetch(PDO::FETCH_ASSOC);

        if (!$order) {
            throw new RuntimeException('Online order not found.');
        }

        if ($action === 'approve') {
            if ($order['status'] !== 'draft') {
                throw new RuntimeException('Order is already processed.');
            }

            $locationId = (int) ($order['location_id'] ?: 1);
            $linesStmt  = $db->prepare(
                "SELECT tsl.product_id, tsl.variation_id, tsl.quantity, tsl.unit_price_inc_tax, p.name, p.type AS product_type, p.enable_stock,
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
                 FROM transaction_sell_lines tsl
                 INNER JOIN products p ON p.id = tsl.product_id
                 LEFT JOIN variation_location_details vld ON vld.variation_id = tsl.variation_id AND vld.location_id = :loc
                 WHERE tsl.transaction_id = :tid"
            );
            $linesStmt->execute([':loc' => $locationId, ':loc_combo' => $locationId, ':tid' => $id]);
            $lines = $linesStmt->fetchAll(PDO::FETCH_ASSOC);

            $subTotal = 0.0;
            $qtyByVar = [];
            $varMeta  = [];
            foreach ($lines as $line) {
                $qty = (float) $line['quantity'];
                $vid = (int) $line['variation_id'];
                $subTotal += $qty * (float) $line['unit_price_inc_tax'];
                $qtyByVar[$vid] = ($qtyByVar[$vid] ?? 0.0) + $qty;
                if (!isset($varMeta[$vid])) {
                    $varMeta[$vid] = [
                        'name'         => (string) $line['name'],
                        'enable_stock' => (int) $line['enable_stock'],
                        'available'    => (float) $line['qty_available'],
                    ];
                }
            }
            // Aggregate stock check across paid + free gift lines sharing a variation_id
            foreach ($qtyByVar as $vid => $neededQty) {
                $m = $varMeta[$vid];
                if ($m['enable_stock'] === 1 && $m['available'] < $neededQty) {
                    throw new RuntimeException(
                        "Insufficient stock for {$m['name']} (Needed: {$neededQty}, Available: {$m['available']})."
                    );
                }
            }
            $subTotal = round($subTotal, 2);

            // Preserve server-validated coupon discount (do not let staff discount cap block customer coupons)
            $offersReady    = OfferService::tablesReady($db);
            $hasCoupon      = $offersReady && !empty($order['coupon_code']);
            $savedDiscType  = ($order['discount_type'] ?? 'fixed') === 'percentage' ? 'percentage' : 'fixed';
            $savedDiscInput = max(0.0, (float) ($order['discount_amount'] ?? 0));
            $savedDiscTotal = $savedDiscType === 'percentage'
                ? $subTotal * (min(100.0, $savedDiscInput) / 100.0)
                : min($subTotal, $savedDiscInput);

            $discType = array_key_exists('discount_type', $input)
                ? (($input['discount_type'] ?? 'fixed') === 'percentage' ? 'percentage' : 'fixed')
                : $savedDiscType;
            $discInput = array_key_exists('discount_amount', $input)
                ? max(0.0, (float) $input['discount_amount'])
                : $savedDiscInput;
            $discTotal = $discType === 'percentage'
                ? $subTotal * (min(100.0, $discInput) / 100.0)
                : min($subTotal, $discInput);

            $extraAdminDisc = $hasCoupon ? max(0.0, $discTotal - $savedDiscTotal) : $discTotal;
            BusinessRules::enforceMaxSalesDiscount(
                $authUser,
                $subTotal > 0 ? ($extraAdminDisc / $subTotal) * 100.0 : 0.0
            );

            $orderTaxId = array_key_exists('tax_id', $input)
                ? (!empty($input['tax_id']) ? (int) $input['tax_id'] : null)
                : (!empty($order['tax_id']) ? (int) $order['tax_id'] : null);
            $orderTaxPct = 0.0;
            if ($orderTaxId) {
                $tStmt = $db->prepare('SELECT amount FROM tax_rates WHERE id = :id AND business_id = :biz LIMIT 1');
                $tStmt->execute([':id' => $orderTaxId, ':biz' => $businessId]);
                $orderTaxPct = (float) ($tStmt->fetchColumn() ?: 0);
            }

            $taxableBase  = max(0.0, $subTotal - $discTotal);
            $orderTaxAmt  = round($taxableBase * ($orderTaxPct / 100.0), 2);
            $shippingChg  = array_key_exists('shipping_charges', $input)
                ? max(0.0, (float) $input['shipping_charges'])
                : max(0.0, (float) ($order['shipping_charges'] ?? 0));
            $freeShipFlag = ($offersReady && !empty($order['free_shipping_applied']))
                ? ($shippingChg <= 0.009 ? 1 : 0)
                : 0;
            $netBeforeInv = max(0.0, $taxableBase + $orderTaxAmt + $shippingChg);

            $isInvestor = SalesService::isApprovedInvestorContact($db, (int) ($order['contact_id'] ?? 0));
            $invDiscPct = $isInvestor ? SalesService::INVESTOR_DISCOUNT_PERCENT : 0.0;
            $invDiscAmt = $isInvestor ? round($netBeforeInv * ($invDiscPct / 100.0), 2) : 0.0;
            $payableBeforeRc = max(0.0, round($netBeforeInv - $invDiscAmt, 2));

            // Preserve already-redeemed customer reward credits; refund excess if manual discount lowered bill
            $rcReady     = RewardCreditService::tablesReady($db);
            $savedRcCred = $rcReady ? max(0.0, (float) ($order['reward_credits_redeemed'] ?? 0)) : 0.0;
            $savedRcDisc = $rcReady ? max(0.0, (float) ($order['reward_credit_discount'] ?? 0)) : 0.0;
            $finalRcDisc = min($savedRcDisc, $payableBeforeRc);
            $finalRcCred = $savedRcCred;
            if ($rcReady && $savedRcDisc > 0 && $finalRcDisc < $savedRcDisc - 0.009) {
                $rcSettings   = RewardCreditService::getSettings($db, $businessId);
                $valPerCr     = max(0.01, (float) ($rcSettings['credit_value_taka'] ?? 1));
                $excessTaka   = round($savedRcDisc - $finalRcDisc, 2);
                $excessCred   = min($savedRcCred, round($excessTaka / $valPerCr, 2));
                $finalRcCred  = max(0.0, round($savedRcCred - $excessCred, 2));
                if ($excessCred > 0 && !empty($order['contact_id'])) {
                    RewardCreditService::applyLedgerEntry(
                        $db,
                        $businessId,
                        (int) $order['contact_id'],
                        'refund_redeem',
                        $excessCred,
                        $excessTaka,
                        $id,
                        "refund_redeem_excess:tx:{$id}",
                        "Excess credits refunded on order adjustment #{$order['invoice_no']}",
                        (int) $authUser['id'],
                        null
                    );
                }
            }

            $finalTotal = (float) ceil(max(0.0, round($payableBeforeRc - $finalRcDisc, 2)));

            // Deduct stock atomically via SalesService::consumeLineStock (handles combo components)
            $rules = BusinessRules::loadRules($db, $businessId);
            foreach ($lines as $line) {
                if ((int) $line['enable_stock'] === 1) {
                    SalesService::consumeLineStock(
                        $db,
                        $businessId,
                        $locationId,
                        (int) $line['product_id'],
                        (int) $line['variation_id'],
                        (float) $line['quantity'],
                        !$rules['allow_overselling']
                    );
                }
            }

            // Record optional payment from Approve modal
            $paidInput = max(0.0, (float) ($input['paid_amount'] ?? 0));
            $payMethod = trim((string) ($input['payment_method'] ?? 'cash'));
            if (!in_array($payMethod, SalesService::PAYMENT_METHODS, true)) {
                $payMethod = 'cash';
            }
            $payNote = trim((string) ($input['payment_note'] ?? ''));
            $payRef  = trim((string) ($input['payment_ref_no'] ?? ''));

            $existingPaidStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tid');
            $existingPaidStmt->execute([':tid' => $id]);
            $alreadyPaid = (float) $existingPaidStmt->fetchColumn();

            $remaining = max(0.0, $finalTotal - $alreadyPaid);
            $applied   = min($paidInput, $remaining);
            if ($applied > 0) {
                if (strtolower($payMethod) === 'advance') {
                    BusinessRules::consumeContactAdvance($db, $businessId, (int) ($order['contact_id'] ?? 0), $applied);
                }
                if ($payRef === '') {
                    $payRef = StockService::nextReference($db, $businessId, 'sell_payment', 'SP');
                }
                $onlineAccId = AccountService::resolveAccountId(
                    $db,
                    $businessId,
                    !empty($input['account_id']) ? (int) $input['account_id'] : null,
                    !empty($order['location_id']) ? (int) $order['location_id'] : null,
                    $payMethod
                );
                $db->prepare(
                    "INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
                     VALUES (:biz, :tid, :cid, :amt, :method, :aid, :ref, NOW(), :note, :uid)"
                )->execute([
                    ':biz'    => $businessId,
                    ':tid'    => $id,
                    ':cid'    => (int) ($order['contact_id'] ?? 0),
                    ':amt'    => $applied,
                    ':method' => $payMethod,
                    ':aid'    => $onlineAccId,
                    ':ref'    => $payRef,
                    ':note'   => $payNote !== '' ? $payNote : 'Online order checkout',
                    ':uid'    => (int) $authUser['id'],
                ]);
                AccountService::recordPaymentEntry(
                    $db, $businessId, $onlineAccId, $id, (int) $db->lastInsertId(), $applied,
                    $payMethod, 'credit', date('Y-m-d H:i:s'),
                    $payNote !== '' ? $payNote : 'Online order checkout',
                    (int) $authUser['id']
                );
                SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], $id, $applied, $payMethod, 'sell');
            }

            $totalPaid     = $alreadyPaid + $applied;
            $paymentStatus = $totalPaid >= ($finalTotal - 0.009) ? 'paid' : ($totalPaid > 0 ? 'partial' : 'due');

            $extraSet = ($offersReady ? ', free_shipping_applied = :fship' : '')
                . ($rcReady ? ', reward_credits_redeemed = :rcred, reward_credit_discount = :rdisc' : '');
            $updParams = [
                ':pstatus' => $paymentStatus,
                ':tbt'     => $subTotal,
                ':dtype'   => $discType,
                ':damt'    => $discInput,
                ':tax_id'  => $orderTaxId,
                ':tax_amt' => $orderTaxAmt,
                ':ship'    => $shippingChg,
                ':inv_pct' => $invDiscPct,
                ':inv_amt' => $invDiscAmt,
                ':final'   => $finalTotal,
                ':id'      => $id,
            ];
            if ($offersReady) {
                $updParams[':fship'] = $freeShipFlag;
            }
            if ($rcReady) {
                $updParams[':rcred'] = $finalRcCred;
                $updParams[':rdisc'] = $finalRcDisc;
            }
            $db->prepare(
                "UPDATE transactions
                 SET status = 'final',
                     shipping_status = 'packed',
                     payment_status = :pstatus,
                     total_before_tax = :tbt,
                     discount_type = :dtype,
                     discount_amount = :damt,
                     tax_id = :tax_id,
                     tax_amount = :tax_amt,
                     shipping_charges = :ship{$extraSet},
                     investor_discount_percent = :inv_pct,
                     investor_discount_amount = :inv_amt,
                     final_total = :final,
                     updated_at = NOW()
                 WHERE id = :id"
            )->execute($updParams);

            OfferService::redeemCouponOnApprove($db, $businessId, $id);
            RewardCreditService::maybeAwardOrderCredits($db, $businessId, $id, (int) $authUser['id']);

            $db->prepare(
                "INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
                 VALUES (:biz, :uid, 'App\\\\Transaction', :sid, 'অনলাইন অর্ডার অ্যাপ্রুভ', :desc)"
            )->execute([
                ':biz'  => $businessId,
                ':uid'  => (int) $authUser['id'],
                ':sid'  => $id,
                ':desc' => "Approved online order {$order['invoice_no']} (total {$finalTotal}, paid {$totalPaid}, {$payMethod})",
            ]);

            return [
                'status'          => 'final',
                'shipping_status' => 'packed',
                'payment_status'  => $paymentStatus,
                'final_total'     => $finalTotal,
                'paid_amount'     => $totalPaid,
                'inv_discount'    => $invDiscAmt,
                'pay_method'      => $payMethod,
                'invoice_no'      => (string) $order['invoice_no'],
                'contact_id'      => (int) ($order['contact_id'] ?? 0),
                'send_receipt'    => $applied > 0,
                'message'         => 'Order approved, stock deducted & checkout saved.',
            ];
        }

        if ($action === 'collect_payment') {
            if ($order['status'] !== 'final') {
                throw new RuntimeException('Approve the order before collecting payment.');
            }
            $paidInput = max(0.0, (float) ($input['paid_amount'] ?? 0));
            if ($paidInput <= 0) {
                throw new RuntimeException('Payment amount must be greater than zero.');
            }
            $payMethod = trim((string) ($input['payment_method'] ?? 'cash'));
            if (!in_array($payMethod, SalesService::PAYMENT_METHODS, true)) {
                $payMethod = 'cash';
            }
            $payRef  = trim((string) ($input['payment_ref_no'] ?? ''));
            $payNote = trim((string) ($input['payment_note'] ?? ''));

            $existingPaidStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tid');
            $existingPaidStmt->execute([':tid' => $id]);
            $alreadyPaid = (float) $existingPaidStmt->fetchColumn();

            $finalTotal = (float) $order['final_total'];
            $remaining  = max(0.0, $finalTotal - $alreadyPaid);
            if ($remaining <= 0.009) {
                throw new RuntimeException('This order is already fully paid.');
            }
            $applied = min($paidInput, $remaining);
            if (strtolower($payMethod) === 'advance') {
                BusinessRules::consumeContactAdvance($db, $businessId, (int) ($order['contact_id'] ?? 0), $applied);
            }
            if ($payRef === '') {
                $payRef = StockService::nextReference($db, $businessId, 'sell_payment', 'SP');
            }

            $onlineAccId = AccountService::resolveAccountId(
                $db,
                $businessId,
                !empty($input['account_id']) ? (int) $input['account_id'] : null,
                !empty($order['location_id']) ? (int) $order['location_id'] : null,
                $payMethod
            );
            $db->prepare(
                "INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
                 VALUES (:biz, :tid, :cid, :amt, :method, :aid, :ref, NOW(), :note, :uid)"
            )->execute([
                ':biz'    => $businessId,
                ':tid'    => $id,
                ':cid'    => (int) ($order['contact_id'] ?? 0),
                ':amt'    => $applied,
                ':method' => $payMethod,
                ':aid'    => $onlineAccId,
                ':ref'    => $payRef,
                ':note'   => $payNote !== '' ? $payNote : 'Online order payment collected',
                ':uid'    => (int) $authUser['id'],
            ]);
            AccountService::recordPaymentEntry(
                $db, $businessId, $onlineAccId, $id, (int) $db->lastInsertId(), $applied,
                $payMethod, 'credit', date('Y-m-d H:i:s'),
                $payNote !== '' ? $payNote : 'Online order payment collected',
                (int) $authUser['id']
            );
            SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], $id, $applied, $payMethod, 'sell');

            $totalPaid     = $alreadyPaid + $applied;
            $paymentStatus = $totalPaid >= ($finalTotal - 0.009) ? 'paid' : 'partial';

            $db->prepare(
                "UPDATE transactions SET payment_status = :pstatus, updated_at = NOW() WHERE id = :id"
            )->execute([':pstatus' => $paymentStatus, ':id' => $id]);
            if ($paymentStatus === 'paid') {
                RewardCreditService::maybeAwardOrderCredits($db, $businessId, $id, (int) $authUser['id']);
            }

            return [
                'payment_status' => $paymentStatus,
                'paid_amount'    => $totalPaid,
                'final_total'    => $finalTotal,
                'inv_discount'   => (float) ($order['investor_discount_amount'] ?? 0),
                'pay_method'     => $payMethod,
                'invoice_no'     => (string) $order['invoice_no'],
                'contact_id'     => (int) ($order['contact_id'] ?? 0),
                'send_receipt'   => true,
                'message'        => 'Payment collected successfully.',
            ];
        }

        if ($action === 'deliver') {
            if ($order['status'] !== 'final') {
                throw new RuntimeException('Approve the order before marking delivered.');
            }
            $db->prepare(
                "UPDATE transactions SET shipping_status = 'delivered', updated_at = NOW() WHERE id = :id"
            )->execute([':id' => $id]);
            RewardCreditService::maybeAwardOrderCredits($db, $businessId, $id, (int) $authUser['id']);

            return ['status' => 'final', 'shipping_status' => 'delivered', 'contact_id' => (int) ($order['contact_id'] ?? 0), 'invoice_no' => (string) ($order['invoice_no'] ?? ''), 'message' => 'Order marked as delivered.'];
        }

        if ($action === 'update_shipping') {
            if ($order['status'] !== 'final') {
                throw new RuntimeException('Approve the order before updating delivery status.');
            }
            $newShipping = trim((string) ($input['shipping_status'] ?? ''));
            if ($newShipping === 'cancelled') {
                throw new RuntimeException('Approved orders cannot be cancelled here. Use Sell Return or Sales Delete to properly reverse stock and payments.');
            }
            if (!in_array($newShipping, ['ordered', 'packed', 'shipped', 'delivered'], true)) {
                throw new RuntimeException('Invalid delivery status.');
            }
            $db->prepare(
                "UPDATE transactions SET shipping_status = :ship, updated_at = NOW() WHERE id = :id"
            )->execute([':ship' => $newShipping, ':id' => $id]);
            if ($newShipping === 'delivered') {
                RewardCreditService::maybeAwardOrderCredits($db, $businessId, $id, (int) $authUser['id']);
            }

            return [
                'status' => 'final',
                'shipping_status' => $newShipping,
                'contact_id' => (int) ($order['contact_id'] ?? 0),
                'invoice_no' => (string) ($order['invoice_no'] ?? ''),
                'message' => 'Delivery status updated.',
            ];
        }

        // reject
        if ($order['status'] !== 'draft') {
            throw new RuntimeException('Only pending orders can be rejected.');
        }
        $db->prepare(
            "UPDATE transactions SET status = 'cancelled', shipping_status = 'cancelled', updated_at = NOW() WHERE id = :id"
        )->execute([':id' => $id]);
        OfferService::releaseCouponOnCancel($db, $businessId, $id);
        RewardCreditService::reverseTransactionCredits($db, $businessId, $id, 'order_rejected', (int) $authUser['id']);

        return ['status' => 'cancelled', 'shipping_status' => 'cancelled', 'contact_id' => (int) ($order['contact_id'] ?? 0), 'invoice_no' => (string) ($order['invoice_no'] ?? ''), 'message' => 'Order cancelled.'];
    });

    if (!empty($result['contact_id'])) {
        $uStmt = $pdo->prepare('SELECT user_id FROM contacts WHERE id = :cid LIMIT 1');
        $uStmt->execute([':cid' => (int) $result['contact_id']]);
        $targetUid = (int) ($uStmt->fetchColumn() ?: 0);
        if ($targetUid > 0) {
            $st = (string) ($result['shipping_status'] ?? '');
            $invNo = (string) ($result['invoice_no'] ?? '');
            $statusMap = [
                'packed'    => ['অর্ডার প্যাক করা হয়েছে', 'Order Packed', "আপনার অর্ডার #{$invNo} ডেলিভারির জন্য প্যাক করা হয়েছে।", "Your order #{$invNo} has been packed for delivery."],
                'shipped'   => ['অর্ডার পাঠানো হয়েছে', 'Order Shipped', "আপনার অর্ডার #{$invNo} ডেলিভারির জন্য পাঠানো হয়েছে।", "Your order #{$invNo} has been shipped."],
                'delivered' => ['অর্ডার ডেলিভারি সম্পন্ন!', 'Order Delivered!', "আপনার অর্ডার #{$invNo} ডেলিভারি সম্পন্ন হয়েছে।", "Your order #{$invNo} has been delivered."],
                'cancelled' => ['অর্ডার বাতিল করা হয়েছে', 'Order Cancelled', "আপনার অর্ডার #{$invNo} বাতিল করা হয়েছে।", "Your order #{$invNo} has been cancelled."],
            ];
            if ($action === 'approve') {
                $withPayment = !empty($result['send_receipt']);
                NotificationService::send(
                    $pdo,
                    $businessId,
                    'user',
                    $targetUid,
                    $withPayment ? 'payment' : 'status',
                    $withPayment ? 'অর্ডার অনুমোদিত ও পেমেন্ট গৃহীত!' : 'অর্ডার অনুমোদিত হয়েছে!',
                    $withPayment ? 'Order Approved & Payment Received!' : 'Order Approved!',
                    $withPayment
                        ? "আপনার অর্ডার #{$invNo} অনুমোদন করা হয়েছে এবং পেমেন্ট সফলভাবে গ্রহণ করা হয়েছে।"
                        : "আপনার অর্ডার #{$invNo} অনুমোদন করা হয়েছে এবং প্রসেসিং শুরু হয়েছে।",
                    $withPayment
                        ? "Your order #{$invNo} has been approved and payment has been received."
                        : "Your order #{$invNo} has been approved and is being processed.",
                    '/purchases'
                );
            } elseif ($st !== '' && isset($statusMap[$st])) {
                [$tBn, $tEn, $mBn, $mEn] = $statusMap[$st];
                NotificationService::send($pdo, $businessId, 'user', $targetUid, 'status', $tBn, $tEn, $mBn, $mEn, '/purchases');
            }
        }
    }

    if (!empty($result['send_receipt']) && !empty($result['contact_id'])) {
        if ($action !== 'approve') {
            $uPayStmt = $pdo->prepare('SELECT user_id FROM contacts WHERE id = :cid LIMIT 1');
            $uPayStmt->execute([':cid' => (int) $result['contact_id']]);
            $payUid = (int) ($uPayStmt->fetchColumn() ?: 0);
            if ($payUid > 0) {
                NotificationService::send(
                    $pdo,
                    $businessId,
                    'user',
                    $payUid,
                    'payment',
                    'পেমেন্ট গ্রহণ করা হয়েছে',
                    'Payment Received',
                    'আপনার অর্ডারের পেমেন্ট সফলভাবে গ্রহণ করা হয়েছে।',
                    'Your order payment has been received successfully.',
                    '/purchases'
                );
            }
        }
        $uNameExpr = UserModel::nameExpr('u');
        $cStmt = $pdo->prepare(
            "SELECT u.email AS email, {$uNameExpr} AS name
             FROM contacts c
             LEFT JOIN users u ON u.id = c.user_id
             WHERE c.id = :cid LIMIT 1"
        );
        $cStmt->execute([':cid' => (int) $result['contact_id']]);
        $ci = $cStmt->fetch(PDO::FETCH_ASSOC);
        if ($ci && !empty($ci['email'])) {
            MailService::sendSaleReceipt(
                $pdo,
                (string) $ci['email'],
                (string) ($ci['name'] ?? 'Customer'),
                (string) ($result['invoice_no'] ?? ''),
                (float) ($result['final_total'] ?? 0),
                (float) ($result['paid_amount'] ?? 0),
                (float) ($result['inv_discount'] ?? 0),
                (string) ($result['pay_method'] ?? '')
            );
        }
    }

    Response::json($result);
}

Response::error('Method not allowed.', 405);

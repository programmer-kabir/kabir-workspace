<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'pos.view']);

    $nameExpr = UserModel::nameExpr('cu');
    $sql = "SELECT sr.*,
                   parent.invoice_no AS parent_invoice_no,
                   bl.name AS location_name,
                   {$nameExpr} AS customer_name,
                   COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = sr.id), 0) AS paid_amount
            FROM transactions sr
            LEFT JOIN transactions parent ON parent.id = sr.return_parent_id
            LEFT JOIN business_locations bl ON bl.id = sr.location_id
            LEFT JOIN contacts c ON c.id = sr.contact_id
            LEFT JOIN users cu ON cu.id = c.user_id
            WHERE sr.business_id = :biz AND sr.type = \"sell_return\"";

    $params = [':biz' => $businessId];
    if (!empty($_GET['location_id'])) {
        $sql .= ' AND sr.location_id = :lid';
        $params[':lid'] = (int) $_GET['location_id'];
    }
    $sql .= BusinessRules::locationFilterSql($authUser, 'sr.location_id', $params, 'srloc');
    if (!empty($_GET['contact_id'])) {
        $sql .= ' AND sr.contact_id = :cid';
        $params[':cid'] = (int) $_GET['contact_id'];
    }
    if (!empty($_GET['created_by'])) {
        $sql .= ' AND sr.created_by = :uid';
        $params[':uid'] = (int) $_GET['created_by'];
    }
    if (!empty($_GET['start_date'])) {
        $sql .= ' AND DATE(sr.transaction_date) >= :sd';
        $params[':sd'] = trim((string) $_GET['start_date']);
    }
    if (!empty($_GET['end_date'])) {
        $sql .= ' AND DATE(sr.transaction_date) <= :ed';
        $params[':ed'] = trim((string) $_GET['end_date']);
    }

    $sql .= ' ORDER BY sr.transaction_date DESC, sr.id DESC LIMIT 250';
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$r) {
        $r['payment_due'] = max(0.0, (float) $r['final_total'] - (float) $r['paid_amount']);
    }
    unset($r);

    Response::json(['sell_returns' => $rows]);
}

if ($method === 'POST') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.create', 'pos.create', 'sell.update']);

    $input      = Response::requestJson();
    $parentId   = !empty($input['return_parent_id']) ? (int) $input['return_parent_id'] : null;
    $locationId = (int) ($input['location_id'] ?? 0);
    $contactId  = (int) ($input['contact_id'] ?? 0);
    $itemsRaw   = (array) ($input['items'] ?? []);

    if ($locationId <= 0 || $contactId <= 0 || empty($itemsRaw)) {
        Response::error('Branch, customer, and at least one return item are required.', 422);
    }
    $locChk = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
    $locChk->execute([':id' => $locationId, ':biz' => $businessId]);
    if (!$locChk->fetchColumn()) {
        Response::error('Invalid business location.', 422);
    }
    BusinessRules::enforceLocationAccess($authUser, $locationId);

    $res = Database::transaction(function (PDO $db) use ($businessId, $authUser, $parentId, $locationId, $contactId, $itemsRaw, $input): array {
        $cChk = $db->prepare('SELECT id FROM contacts WHERE id = :cid AND business_id = :biz LIMIT 1');
        $cChk->execute([':cid' => $contactId, ':biz' => $businessId]);
        if (!$cChk->fetch()) {
            Response::error('Customer not found.', 404);
        }

        if ($parentId) {
            $pChk = $db->prepare(
                'SELECT id FROM transactions WHERE id = :pid AND business_id = :biz AND type = "sell" AND status = "final" LIMIT 1 FOR UPDATE'
            );
            $pChk->execute([':pid' => $parentId, ':biz' => $businessId]);
            if (!$pChk->fetch()) {
                Response::error('Parent sale not found or not finalized.', 404);
            }
        }
        $txDate = BusinessRules::normalizeDateTime((string) ($input['transaction_date'] ?? ''));
        $invNo = trim((string) ($input['invoice_no'] ?? ''));
        if ($invNo === '') {
            $invNo = StockService::nextReference($db, $businessId, 'sell_return', 'CN');
        }

        $discType  = ($input['discount_type'] ?? 'fixed') === 'percentage' ? 'percentage' : 'fixed';
        $discInput = max(0.0, (float) ($input['discount_amount'] ?? 0));
        $taxAmt    = max(0.0, (float) ($input['tax_amount'] ?? 0));

        $subTotal = 0.0;
        $parsed   = [];
        $lockedParents = [];
        foreach ($itemsRaw as $item) {
            $pid  = (int) ($item['product_id'] ?? 0);
            $vid  = (int) ($item['variation_id'] ?? 0);
            $qty  = (float) ($item['quantity'] ?? 0);
            $up   = max(0.0, (float) ($item['unit_price'] ?? 0));
            $slid = !empty($item['sell_line_id']) ? (int) $item['sell_line_id'] : null;
            if ($pid <= 0 || $vid <= 0 || $qty <= 0) {
                continue;
            }

            if ($parentId) {
                if ($slid) {
                    $chkStmt = $db->prepare('SELECT id, quantity, quantity_returned, unit_price_inc_tax, sell_line_note FROM transaction_sell_lines WHERE id = :slid AND transaction_id = :ptx LIMIT 1 FOR UPDATE');
                    $chkStmt->execute([':slid' => $slid, ':ptx' => $parentId]);
                    $pLine = $chkStmt->fetch(PDO::FETCH_ASSOC);
                } else {
                    $dupStmt = $db->prepare('SELECT id, quantity, quantity_returned, unit_price_inc_tax, sell_line_note FROM transaction_sell_lines WHERE transaction_id = :ptx AND variation_id = :vid FOR UPDATE');
                    $dupStmt->execute([':ptx' => $parentId, ':vid' => $vid]);
                    $matches = $dupStmt->fetchAll(PDO::FETCH_ASSOC);
                    if (count($matches) > 1) {
                        Response::error('This invoice has both paid and free gift lines for the same product. Please specify sell_line_id.', 422);
                    }
                    $pLine = $matches[0] ?? false;
                }
                if (!$pLine) {
                    Response::error('Return item does not belong to parent sale.', 422);
                }
                // Lock refund price to ৳0 for BXGY free gift lines (prevents client refund manipulation)
                if ((float) ($pLine['unit_price_inc_tax'] ?? 0) <= 0.0001 || OfferService::isFreeGiftNote($pLine['sell_line_note'] ?? null)) {
                    $up = 0.0;
                }
                $lockedParents[] = $pLine;
                $slid = (int) $pLine['id'];
            }

            $subTotal += $qty * $up;
            $parsed[] = [
                'product_id'   => $pid,
                'variation_id' => $vid,
                'quantity'     => $qty,
                'unit_price'   => $up,
                'sell_line_id' => $slid,
            ];
        }
        if (empty($parsed)) {
            Response::error('Valid return items with quantity > 0 are required.', 422);
        }

        $discTotal  = $discType === 'percentage' ? ($subTotal * min(100.0, $discInput) / 100) : $discInput;

        // Server-validated reward credit restoration cap (only if cashier opted to reduce cash refund by credit offset)
        $refundRcFlag = !empty($input['refund_reward_credits']) && $parentId !== null;
        $requestedRcOffset = $refundRcFlag ? max(0.0, (float) ($input['reward_credit_offset_taka'] ?? $discTotal)) : 0.0;
        if ($refundRcFlag && RewardCreditService::tablesReady($db)) {
            $rcChk = $db->prepare('SELECT reward_credit_discount FROM transactions WHERE id = :pid AND business_id = :biz LIMIT 1');
            $rcChk->execute([':pid' => $parentId, ':biz' => $businessId]);
            $maxRcDisc = max(0.0, (float) ($rcChk->fetchColumn() ?: 0));
            $cappedRcOffset = round(min($subTotal, $requestedRcOffset, $maxRcDisc), 2);
            if ($discType === 'fixed' && $discInput > $cappedRcOffset && $maxRcDisc > 0) {
                $requestedRcOffset = $cappedRcOffset;
            } else {
                $requestedRcOffset = $cappedRcOffset;
                $discType = 'fixed';
                $discInput = $cappedRcOffset;
                $discTotal = $cappedRcOffset;
            }
        } else {
            $refundRcFlag = false;
            $requestedRcOffset = 0.0;
        }

        $finalTotal = max(0.0, $subTotal - $discTotal + $taxAmt);

        $paidAmount = max(0.0, (float) ($input['paid_amount'] ?? 0));
        $appliedPay = min($paidAmount, $finalTotal);
        $payStatus  = $appliedPay >= ($finalTotal - 0.009) ? 'paid' : ($appliedPay > 0 ? 'partial' : 'due');

        $db->prepare(
            'INSERT INTO transactions (
                business_id, location_id, type, status, payment_status, contact_id,
                invoice_no, ref_no, return_parent_id, transaction_date,
                total_before_tax, tax_amount, discount_type, discount_amount,
                final_total, additional_notes, created_by
             ) VALUES (
                :biz, :lid, "sell_return", "final", :pstatus, :cid,
                :inv, :ref, :rpid, :tx_date,
                :tbt, :tax, :dtype, :damt,
                :final, :notes, :uid
             )'
        )->execute([
            ':biz'     => $businessId,
            ':lid'     => $locationId,
            ':pstatus' => $payStatus,
            ':cid'     => $contactId,
            ':inv'     => $invNo,
            ':ref'     => $invNo,
            ':rpid'    => $parentId,
            ':tx_date' => $txDate,
            ':tbt'     => $subTotal,
            ':tax'     => $taxAmt,
            ':dtype'   => $discType,
            ':damt'    => $discInput,
            ':final'   => $finalTotal,
            ':notes'   => trim((string) ($input['additional_notes'] ?? '')),
            ':uid'     => $authUser['id'],
        ]);
        $retId = (int) $db->lastInsertId();

        $insLine = $db->prepare(
            'INSERT INTO transaction_sell_lines (transaction_id, product_id, variation_id, quantity, unit_price_before_discount, unit_price, unit_price_inc_tax)
             VALUES (:tx, :pid, :vid, :qty, :up1, :up2, :up3)'
        );
        $enChk = $db->prepare('SELECT enable_stock FROM products WHERE id = :pid AND business_id = :biz LIMIT 1');
        $ownChk = $db->prepare(
            'SELECT v.id FROM variations v INNER JOIN products p ON p.id = v.product_id
             WHERE v.id = :vid AND p.id = :pid AND p.business_id = :biz LIMIT 1'
        );

        $parentIdx = 0;
        foreach ($parsed as $l) {
            $ownChk->execute([':vid' => $l['variation_id'], ':pid' => $l['product_id'], ':biz' => $businessId]);
            if (!$ownChk->fetchColumn()) {
                throw new RuntimeException('Invalid product/variation in sell return items.');
            }
            $insLine->execute([
                ':tx'  => $retId,
                ':pid' => $l['product_id'],
                ':vid' => $l['variation_id'],
                ':qty' => $l['quantity'],
                ':up1' => $l['unit_price'],
                ':up2' => $l['unit_price'],
                ':up3' => $l['unit_price'],
            ]);

            if ($parentId) {
                $pLine = $lockedParents[$parentIdx++];
                $returnable = max(0.0, (float) $pLine['quantity'] - (float) $pLine['quantity_returned']);
                if ($l['quantity'] > $returnable + 0.0001) {
                    Response::error("Return quantity ({$l['quantity']}) exceeds returnable quantity ({$returnable}).", 422);
                }
                $db->prepare(
                    'UPDATE transaction_sell_lines SET quantity_returned = LEAST(quantity, quantity_returned + :qty)
                     WHERE id = :slid'
                )->execute([':qty' => $l['quantity'], ':slid' => (int) $pLine['id']]);
            }

            $enChk->execute([':pid' => $l['product_id'], ':biz' => $businessId]);
            if ((int) ($enChk->fetchColumn() ?: 0) === 1) {
                SalesService::restoreLineStock($db, $businessId, $locationId, $l['product_id'], $l['variation_id'], $l['quantity']);
            }
        }

        if ($appliedPay > 0) {
            $payMethod = trim((string) ($input['payment_method'] ?? 'cash'));
            $payRef    = StockService::nextReference($db, $businessId, 'sell_payment', 'SP');
            $accountId = AccountService::resolveAccountId(
                $db,
                $businessId,
                !empty($input['account_id']) ? (int) $input['account_id'] : null,
                $locationId,
                $payMethod
            );
            $db->prepare(
                'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, is_return, created_by)
                 VALUES (:biz, :tx, :cid, :amt, :method, :aid, :ref, :paid_on, :note, 1, :uid)'
            )->execute([
                ':biz'     => $businessId,
                ':tx'      => $retId,
                ':cid'     => $contactId,
                ':amt'     => $appliedPay,
                ':method'  => $payMethod,
                ':aid'     => $accountId,
                ':ref'     => $payRef,
                ':paid_on' => $txDate,
                ':note'    => trim((string) ($input['payment_note'] ?? 'Sell Return Refund')),
                ':uid'     => $authUser['id'],
            ]);
            $payId = (int) $db->lastInsertId();
            AccountService::recordPaymentEntry(
                $db, $businessId, $accountId, $retId, $payId, $appliedPay, $payMethod, 'debit', $txDate,
                'Sell Return Refund ' . $invNo, (int) $authUser['id']
            );

            SalesService::recordRegisterMovement($db, $businessId, (int) $authUser['id'], $retId, $appliedPay, $payMethod, 'refund');
        }

        $reversedEarnedCredits = 0.0;
        $restoredRc = ['credits' => 0.0, 'taka' => 0.0];
        if ($parentId) {
            if ($refundRcFlag && $requestedRcOffset > 0.009) {
                $restoredRc = RewardCreditService::refundRedeemedForReturn($db, $businessId, $parentId, $retId, $requestedRcOffset, (int) $authUser['id']);
            }
            $reversedEarnedCredits = RewardCreditService::reverseEarnedForReturn($db, $businessId, $parentId, $retId, $subTotal, (int) $authUser['id']);
        }

        $db->prepare(
            'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
             VALUES (:biz, :uid, :subj, :sid, "sell_return_created", :desc)'
        )->execute([
            ':biz'  => $businessId,
            ':uid'  => $authUser['id'],
            ':subj' => 'App\\Transaction',
            ':sid'  => $retId,
            ':desc' => "Sell Return {$invNo} total {$finalTotal}",
        ]);

        return [
            'id'                      => $retId,
            'invoice_no'              => $invNo,
            'final_total'             => $finalTotal,
            'payment_status'          => $payStatus,
            'restored_reward_credits' => (float) ($restoredRc['credits'] ?? 0),
            'reversed_earned_credits' => $reversedEarnedCredits,
        ];
    });

    Response::json($res, 201);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'sell.delete');
    $id = (int) ($_GET['id'] ?? 0);
    if ($id <= 0) {
        Response::error('Invalid sell return id.', 422);
    }

    Database::transaction(function (PDO $db) use ($id, $businessId, $authUser): void {
        $retStmt = $db->prepare(
            "SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = 'sell_return' LIMIT 1 FOR UPDATE"
        );
        $retStmt->execute([':id' => $id, ':biz' => $businessId]);
        $retTx = $retStmt->fetch(PDO::FETCH_ASSOC);
        if (!$retTx) {
            Response::error('Sell return not found.', 404);
        }

        BusinessRules::enforceLocationAccess($authUser, (int) $retTx['location_id']);
        BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $retTx['transaction_date']);

        $linesStmt = $db->prepare('SELECT product_id, variation_id, quantity, unit_price_inc_tax FROM transaction_sell_lines WHERE transaction_id = :tx');
        $linesStmt->execute([':tx' => $id]);
        $parentSaleId = !empty($retTx['return_parent_id']) ? (int) $retTx['return_parent_id'] : 0;
        foreach ($linesStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $l) {
            $qty = (float) $l['quantity'];
            if ($qty > 0) {
                SalesService::consumeLineStock($db, $businessId, (int) $retTx['location_id'], (int) $l['product_id'], (int) $l['variation_id'], $qty, false);
                if ($parentSaleId > 0) {
                    $isFreeRet = (float) ($l['unit_price_inc_tax'] ?? 0) <= 0.0001;
                    $priceCond = $isFreeRet ? 'AND unit_price_inc_tax <= 0.0001' : 'AND unit_price_inc_tax > 0.0001';
                    $updRet = $db->prepare(
                        "UPDATE transaction_sell_lines
                         SET quantity_returned = GREATEST(0, quantity_returned - :qty)
                         WHERE transaction_id = :pid AND variation_id = :vid {$priceCond}
                         LIMIT 1"
                    );
                    $updRet->execute([':qty' => $qty, ':pid' => $parentSaleId, ':vid' => (int) $l['variation_id']]);
                    if ($updRet->rowCount() === 0) {
                        $db->prepare(
                            'UPDATE transaction_sell_lines
                             SET quantity_returned = GREATEST(0, quantity_returned - :qty)
                             WHERE transaction_id = :pid AND variation_id = :vid
                             LIMIT 1'
                        )->execute([':qty' => $qty, ':pid' => $parentSaleId, ':vid' => (int) $l['variation_id']]);
                    }
                }
            }
        }

        AccountService::deleteEntriesForTransaction($db, $businessId, $id);
        $db->prepare('DELETE FROM cash_register_transactions WHERE transaction_id = :tid AND transaction_type = "refund"')
           ->execute([':tid' => $id]);
        $db->prepare('DELETE FROM transaction_payments WHERE transaction_id = :tid AND business_id = :biz')
           ->execute([':tid' => $id, ':biz' => $businessId]);
        $db->prepare("DELETE FROM transactions WHERE id = :id AND business_id = :biz AND type = 'sell_return'")
           ->execute([':id' => $id, ':biz' => $businessId]);
    });

    Response::json(['message' => 'Sell return deleted successfully.']);
}

Response::error('Method not allowed.', 405);

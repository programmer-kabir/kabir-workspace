<?php

declare(strict_types=1);

/**
 * Shared Sales, POS, Cash Register & Listing Service.
 */
final class SalesService
{
    // Turned off per official agreement Clause 9 (profit sharing + shopper bonus replace flat 2% discount)
    public const INVESTOR_DISCOUNT_PERCENT = 0.0;

    public const DELIVERY_STATUSES = [
        'ordered',
        'packed',
        'shipped',
        'delivered',
        'cancelled',
        'returned',
        'pending',
        'partial',
    ];

    public const PAYMENT_METHODS = [
        'cash',
        'bkash',
        'nagad',
        'card',
        'cheque',
        'bank_transfer',
        'advance',
        'other',
        'custom_pay_1',
        'custom_pay_2',
        'custom_pay_3',
        'custom_pay_4',
        'custom_pay_5',
        'custom_pay_6',
        'custom_pay_7',
    ];

    public static function isApprovedInvestorUser(PDO $db, int $userId): bool
    {
        if ($userId <= 0) {
            return false;
        }
        $stmt = $db->prepare(
            "SELECT 1
             FROM investors i
             INNER JOIN user_roles ur ON ur.user_id = i.user_id
             INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'investor'
             WHERE i.user_id = :uid AND i.status = 'approved'
             LIMIT 1"
        );
        $stmt->execute([':uid' => $userId]);
        return (bool) $stmt->fetchColumn();
    }

    public static function isApprovedInvestorContact(PDO $db, int $contactId): bool
    {
        if ($contactId <= 0) {
            return false;
        }
        $stmt = $db->prepare(
            "SELECT 1
             FROM contacts c
             INNER JOIN investors i ON i.user_id = c.user_id AND i.status = 'approved'
             INNER JOIN user_roles ur ON ur.user_id = c.user_id
             INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'investor'
             WHERE c.id = :cid
             LIMIT 1"
        );
        $stmt->execute([':cid' => $contactId]);
        return (bool) $stmt->fetchColumn();
    }

    public static function nextInvoiceNo(PDO $db, int $businessId, int $locationId): string
    {
        $schemeStmt = $db->prepare(
            'SELECT isch.*
             FROM business_locations bl
             LEFT JOIN invoice_schemes isch ON isch.id = bl.invoice_scheme_id
             WHERE bl.id = :lid AND bl.business_id = :biz
             LIMIT 1'
        );
        $schemeStmt->execute([':lid' => $locationId, ':biz' => $businessId]);
        $scheme = $schemeStmt->fetch();

        if (!$scheme || empty($scheme['id'])) {
            $defStmt = $db->prepare(
                'SELECT * FROM invoice_schemes WHERE business_id = :biz ORDER BY is_default DESC, id ASC LIMIT 1'
            );
            $defStmt->execute([':biz' => $businessId]);
            $scheme = $defStmt->fetch();
        }

        if ($scheme) {
            $lockStmt = $db->prepare('SELECT * FROM invoice_schemes WHERE id = :id LIMIT 1 FOR UPDATE');
            $lockStmt->execute([':id' => $scheme['id']]);
            $locked = $lockStmt->fetch();
            if ($locked) {
                $nextCount = ((int) $locked['invoice_count']) + 1;
                $db->prepare('UPDATE invoice_schemes SET invoice_count = :cnt WHERE id = :id')
                   ->execute([':cnt' => $nextCount, ':id' => $locked['id']]);

                $digits = max(4, min(10, (int) ($locked['total_digits'] ?? 4)));
                $numVal = (int) ($locked['start_number'] ?? 0) + $nextCount;
                $padded = str_pad((string) $numVal, $digits, '0', STR_PAD_LEFT);
                $prefix = (string) ($locked['prefix'] ?? '');
                if (($locked['scheme_type'] ?? 'blank') === 'year') {
                    return date('Y') . '-' . $padded;
                }
                return $prefix . $padded;
            }
        }

        return StockService::nextReference($db, $businessId, 'sell', 'INV');
    }

    public static function restoreLineStock(
        PDO $db,
        int $businessId,
        int $locationId,
        int $productId,
        int $variationId,
        float $qty
    ): void {
        if ($qty <= 0) {
            return;
        }
        $ptStmt = $db->prepare('SELECT type, enable_stock FROM products WHERE id = :pid AND business_id = :biz LIMIT 1');
        $ptStmt->execute([':pid' => $productId, ':biz' => $businessId]);
        $pRow = $ptStmt->fetch(PDO::FETCH_ASSOC);
        if (!$pRow || (int) ($pRow['enable_stock'] ?? 0) !== 1) {
            return;
        }
        if (($pRow['type'] ?? 'single') === 'combo') {
            $cStmt = $db->prepare(
                'SELECT ci.component_product_id, ci.component_variation_id, ci.quantity AS combo_qty, p.enable_stock
                 FROM combo_product_items ci
                 INNER JOIN products p ON p.id = ci.component_product_id AND p.business_id = :biz
                 WHERE ci.business_id = :biz2 AND ci.product_id = :pid'
            );
            $cStmt->execute([':biz' => $businessId, ':biz2' => $businessId, ':pid' => $productId]);
            $comps = $cStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
            if (!empty($comps)) {
                foreach ($comps as $comp) {
                    if ((int) ($comp['enable_stock'] ?? 1) !== 1) {
                        continue;
                    }
                    $restoreQty = $qty * max(0.0001, (float) ($comp['combo_qty'] ?? 1));
                    StockService::adjustLocationStock($db, (int) $comp['component_product_id'], (int) $comp['component_variation_id'], $locationId, $restoreQty, false);
                    StockService::releaseFifoLines($db, $businessId, $locationId, (int) $comp['component_variation_id'], $restoreQty, 'quantity_sold');
                }
                return;
            }
        }
        StockService::adjustLocationStock($db, $productId, $variationId, $locationId, $qty, false);
        StockService::releaseFifoLines($db, $businessId, $locationId, $variationId, $qty, 'quantity_sold');
    }

    public static function consumeLineStock(
        PDO $db,
        int $businessId,
        int $locationId,
        int $productId,
        int $variationId,
        float $qty,
        bool $preventNegative
    ): void {
        if ($qty <= 0) {
            return;
        }
        $ptStmt = $db->prepare('SELECT type, enable_stock FROM products WHERE id = :pid AND business_id = :biz LIMIT 1');
        $ptStmt->execute([':pid' => $productId, ':biz' => $businessId]);
        $pRow = $ptStmt->fetch(PDO::FETCH_ASSOC);
        if (!$pRow || (int) ($pRow['enable_stock'] ?? 0) !== 1) {
            return;
        }
        if (($pRow['type'] ?? 'single') === 'combo') {
            $cStmt = $db->prepare(
                'SELECT ci.component_product_id, ci.component_variation_id, ci.quantity AS combo_qty, p.enable_stock
                 FROM combo_product_items ci
                 INNER JOIN products p ON p.id = ci.component_product_id AND p.business_id = :biz
                 WHERE ci.business_id = :biz2 AND ci.product_id = :pid'
            );
            $cStmt->execute([':biz' => $businessId, ':biz2' => $businessId, ':pid' => $productId]);
            $comps = $cStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
            if (!empty($comps)) {
                foreach ($comps as $comp) {
                    if ((int) ($comp['enable_stock'] ?? 1) !== 1) {
                        continue;
                    }
                    $deductQty = $qty * max(0.0001, (float) ($comp['combo_qty'] ?? 1));
                    StockService::consumeFifoLines($db, $businessId, $locationId, (int) $comp['component_variation_id'], $deductQty, 'quantity_sold');
                    StockService::adjustLocationStock($db, (int) $comp['component_product_id'], (int) $comp['component_variation_id'], $locationId, -$deductQty, $preventNegative);
                }
                return;
            }
        }
        StockService::consumeFifoLines($db, $businessId, $locationId, $variationId, $qty, 'quantity_sold');
        StockService::adjustLocationStock($db, $productId, $variationId, $locationId, -$qty, $preventNegative);
    }

    public static function getOpenRegister(PDO $db, int $businessId, int $userId): ?array
    {
        $stmt = $db->prepare(
            'SELECT cr.*, bl.name AS location_name, bl.location_id AS location_code
             FROM cash_registers cr
             LEFT JOIN business_locations bl ON bl.id = cr.location_id
             WHERE cr.business_id = :biz AND cr.user_id = :uid AND cr.status = "open"
             ORDER BY cr.id DESC
             LIMIT 1'
        );
        $stmt->execute([':biz' => $businessId, ':uid' => $userId]);
        $reg = $stmt->fetch();
        if (!$reg) {
            return null;
        }

        return self::hydrateRegisterSummary($db, $reg);
    }

    public static function hydrateRegisterSummary(PDO $db, array $reg): array
    {
        $txStmt = $db->prepare(
            'SELECT pay_method, type, transaction_type, COALESCE(SUM(amount), 0) AS total
             FROM cash_register_transactions
             WHERE cash_register_id = :rid
             GROUP BY pay_method, type, transaction_type'
        );
        $txStmt->execute([':rid' => $reg['id']]);

        $byMethod     = [];
        $cashInHand   = 0.0;
        $totalSell    = 0.0;
        $totalRefund  = 0.0;
        $totalExpense = 0.0;

        foreach ($txStmt->fetchAll() as $row) {
            $amt    = (float) $row['total'];
            $method = (string) $row['pay_method'];
            $tType  = (string) $row['transaction_type'];
            $dir    = (string) $row['type'];

            if ($tType === 'initial') {
                $cashInHand += $amt;
                continue;
            }
            if ($tType === 'sell') {
                $totalSell += $amt;
                $byMethod[$method] = ($byMethod[$method] ?? 0.0) + $amt;
            } elseif ($tType === 'refund') {
                $totalRefund += $amt;
                $byMethod[$method] = ($byMethod[$method] ?? 0.0) - $amt;
            } elseif ($tType === 'expense') {
                $totalExpense += $amt;
                if ($dir === 'debit') {
                    $byMethod[$method] = ($byMethod[$method] ?? 0.0) - $amt;
                }
            }
        }

        $cashNet = $cashInHand + ($byMethod['cash'] ?? 0.0);

        return array_merge($reg, [
            'cash_in_hand'  => $cashInHand,
            'total_sell'    => $totalSell,
            'total_refund'  => $totalRefund,
            'total_expense' => $totalExpense,
            'by_method'     => $byMethod,
            'expected_cash' => $cashNet,
        ]);
    }

    public static function recordRegisterMovement(
        PDO $db,
        int $businessId,
        int $userId,
        ?int $transactionId,
        float $amount,
        string $payMethod,
        string $txType
    ): void {
        if ($amount <= 0 || strtolower(trim($payMethod)) === 'advance') {
            return;
        }
        $stmt = $db->prepare(
            'SELECT id FROM cash_registers WHERE business_id = :biz AND user_id = :uid AND status = "open" ORDER BY id DESC LIMIT 1'
        );
        $stmt->execute([':biz' => $businessId, ':uid' => $userId]);
        $regId = (int) ($stmt->fetchColumn() ?: 0);
        if ($regId <= 0) {
            return;
        }

        $dir = $txType === 'sell' ? 'credit' : 'debit';
        $db->prepare(
            'INSERT INTO cash_register_transactions (cash_register_id, amount, pay_method, type, transaction_type, transaction_id)
             VALUES (:rid, :amt, :method, :dir, :ttype, :txid)'
        )->execute([
            ':rid'    => $regId,
            ':amt'    => $amount,
            ':method' => $payMethod !== '' ? $payMethod : 'cash',
            ':dir'    => $dir,
            ':ttype'  => $txType,
            ':txid'   => ($transactionId !== null && $transactionId > 0) ? $transactionId : null,
        ]);
    }

    public static function createOrUpdateSale(
        PDO $db,
        array $authUser,
        array $input,
        bool $isPos = false,
        ?int $existingId = null
    ): array {
        $businessId = (int) $authUser['business_id'];
        $locationId = (int) ($input['location_id'] ?? 0);
        $contactId  = (int) ($input['contact_id'] ?? 0);
        $itemsRaw   = (array) ($input['items'] ?? []);

        if ($locationId <= 0 || $contactId <= 0 || empty($itemsRaw)) {
            Response::error('Branch, customer, and at least one item are required.', 422);
        }

        // Ownership checks
        $locChk = $db->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
        $locChk->execute([':id' => $locationId, ':biz' => $businessId]);
        if (!$locChk->fetch()) {
            Response::error('Invalid business location.', 422);
        }
        BusinessRules::enforceLocationAccess($authUser, $locationId);

        $conChk = $db->prepare('SELECT id, is_active FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
        $conChk->execute([':id' => $contactId, ':biz' => $businessId]);
        $conRow = $conChk->fetch(PDO::FETCH_ASSOC);
        if (!$conRow) {
            Response::error('Invalid customer.', 422);
        }
        if ($existingId === null && isset($conRow['is_active']) && (int) $conRow['is_active'] === 0) {
            Response::error('Selected customer is inactive. Activate the customer before creating a new sale.', 422);
        }

        $rules = BusinessRules::loadRules($db, $businessId);

        $rawStatus = strtolower(trim((string) ($input['status'] ?? 'final')));
        $status    = in_array($rawStatus, ['final', 'draft', 'quotation', 'proforma'], true) ? $rawStatus : 'final';
        $subType   = trim((string) ($input['sub_type'] ?? ($status === 'proforma' ? 'proforma' : '')));

        $txDate = BusinessRules::normalizeDateTime((string) ($input['transaction_date'] ?? ''));

        $existingTx = null;
        if ($existingId !== null && $existingId > 0) {
            $exStmt = $db->prepare(
                'SELECT * FROM transactions WHERE id = :id AND business_id = :biz AND type = "sell" LIMIT 1 FOR UPDATE'
            );
            $exStmt->execute([':id' => $existingId, ':biz' => $businessId]);
            $existingTx = $exStmt->fetch();
            if (!$existingTx) {
                Response::error('Sale transaction not found.', 404);
            }
            BusinessRules::enforceLocationAccess($authUser, (int) $existingTx['location_id']);
            BusinessRules::enforceTransactionEditDays($db, $businessId, (string) $existingTx['transaction_date']);

            $retChk = $db->prepare('SELECT id FROM transactions WHERE return_parent_id = :tx LIMIT 1');
            $retChk->execute([':tx' => $existingId]);
            if ($retChk->fetch()) {
                Response::error('Cannot edit a sale that already has sell returns.', 422);
            }

            if ($existingTx['status'] === 'final' && $status !== 'final') {
                $payExistStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx');
                $payExistStmt->execute([':tx' => $existingId]);
                if ((float) $payExistStmt->fetchColumn() > 0.0001) {
                    Response::error("Cannot change a paid or partially-paid final sale back to {$status}. Please delete its payments first.", 422);
                }
            }

            // If previous state was final, restore its deducted stock before applying new lines
            if ($existingTx['status'] === 'final') {
                $oldLinesStmt = $db->prepare(
                    'SELECT tsl.product_id, tsl.variation_id, (tsl.quantity - tsl.quantity_returned) AS net_qty, p.enable_stock
                     FROM transaction_sell_lines tsl
                     INNER JOIN products p ON p.id = tsl.product_id
                     WHERE tsl.transaction_id = :tx'
                );
                $oldLinesStmt->execute([':tx' => $existingId]);
                foreach ($oldLinesStmt->fetchAll() as $ol) {
                    if ((int) $ol['enable_stock'] === 1 && (float) $ol['net_qty'] > 0) {
                        self::restoreLineStock(
                            $db,
                            $businessId,
                            (int) $existingTx['location_id'],
                            (int) $ol['product_id'],
                            (int) $ol['variation_id'],
                            (float) $ol['net_qty']
                        );
                    }
                }
            }

            $db->prepare('DELETE FROM transaction_sell_lines WHERE transaction_id = :tx')
               ->execute([':tx' => $existingId]);
        }

        // Load tax map
        $taxRows = $db->prepare('SELECT id, amount FROM tax_rates WHERE business_id = :biz');
        $taxRows->execute([':biz' => $businessId]);
        $taxMap = [];
        foreach ($taxRows->fetchAll() as $tr) {
            $taxMap[(int) $tr['id']] = (float) $tr['amount'];
        }

        // Validate & parse lines
        $prodCheck = $db->prepare(
            'SELECT p.id, p.enable_stock, v.id AS vid
             FROM products p
             INNER JOIN variations v ON v.product_id = p.id
             WHERE p.id = :pid AND v.id = :vid AND p.business_id = :biz
             LIMIT 1'
        );

        $subTotal    = 0.0;
        $parsedLines = [];
        foreach ($itemsRaw as $item) {
            $pid = (int) ($item['product_id'] ?? 0);
            $vid = (int) ($item['variation_id'] ?? 0);
            $qty = (float) ($item['quantity'] ?? 0);
            if ($pid <= 0 || $vid <= 0 || $qty <= 0) {
                continue;
            }
            $prodCheck->execute([':pid' => $pid, ':vid' => $vid, ':biz' => $businessId]);
            $pRow = $prodCheck->fetch();
            if (!$pRow) {
                Response::error("Product #{$pid} / variation #{$vid} not found.", 422);
            }

            $basePrice = max(0.0, (float) ($item['unit_price_before_discount'] ?? $item['unit_price'] ?? 0));
            $lDiscType = ($item['line_discount_type'] ?? 'fixed') === 'percentage' ? 'percentage' : 'fixed';
            $lDiscAmt  = max(0.0, (float) ($item['line_discount_amount'] ?? 0));
            $afterDisc = $lDiscType === 'percentage'
                ? $basePrice * (1 - min(100.0, $lDiscAmt) / 100)
                : max(0.0, $basePrice - $lDiscAmt);

            $lineTaxId  = !empty($item['tax_id']) ? (int) $item['tax_id'] : null;
            $lineTaxPct = ($lineTaxId && isset($taxMap[$lineTaxId])) ? $taxMap[$lineTaxId] : 0.0;
            if ($lineTaxId && isset($taxMap[$lineTaxId])) {
                $itemTax = $afterDisc * ($lineTaxPct / 100);
            } elseif (isset($item['item_tax']) && $item['item_tax'] !== '' && is_numeric($item['item_tax'])) {
                $itemTax = max(0.0, (float) $item['item_tax']);
            } else {
                $itemTax = 0.0;
            }
            $incTax     = $afterDisc + $itemTax;
            $lineTotal  = $qty * $incTax;
            $subTotal  += $lineTotal;

            $lineNote = trim((string) ($item['sell_line_note'] ?? ''));
            // Ignore client-supplied free gift lines — OfferService computes BXGY gifts server-side
            if (OfferService::isFreeGiftNote($lineNote)) {
                continue;
            }
            $parsedLines[] = [
                'product_id'                 => $pid,
                'variation_id'               => $vid,
                'enable_stock'               => (int) $pRow['enable_stock'],
                'quantity'                   => $qty,
                'unit_price_before_discount' => $basePrice,
                'unit_price'                 => $afterDisc,
                'line_discount_type'         => $lDiscType,
                'line_discount_amount'       => $lDiscAmt,
                'unit_price_inc_tax'         => $incTax,
                'tax_id'                     => $lineTaxId,
                'item_tax'                   => $itemTax,
                'sell_line_note'             => $lineNote,
            ];
        }

        if (empty($parsedLines)) {
            Response::error('At least one valid sale line with quantity > 0 is required.', 422);
        }

        $offersReady      = OfferService::tablesReady($db);
        $rawCouponCode    = trim((string) ($input['coupon_code'] ?? ''));
        $isNewOrDraftToOk = !$existingTx || ($existingTx['status'] ?? '') !== 'final';
        $evalForSale      = null;
        $appliedCoupon    = null;
        $couponDiscount   = 0.0;
        $freeShippingFlag = 0;

        if ($offersReady && ($rawCouponCode !== '' || ($status === 'final' && $isNewOrDraftToOk && empty($input['is_suspended'])))) {
            $custUidStmt = $db->prepare('SELECT user_id FROM contacts WHERE id = :cid AND business_id = :biz LIMIT 1');
            $custUidStmt->execute([':cid' => $contactId, ':biz' => $businessId]);
            $custUserId = (int) ($custUidStmt->fetchColumn() ?: 0) ?: null;

            $offerPaidLines = array_map(static fn(array $l): array => [
                'product_id'   => $l['product_id'],
                'variation_id' => $l['variation_id'],
                'quantity'     => $l['quantity'],
                'unit_price'   => $l['unit_price_inc_tax'],
            ], $parsedLines);

            $evalForSale = OfferService::evaluateOrderOffers(
                $db,
                $businessId,
                $locationId,
                $custUserId,
                $contactId,
                $offerPaidLines,
                $rawCouponCode !== '' ? $rawCouponCode : null,
                $rawCouponCode !== '',
                false,
                null
            );

            $appliedCoupon    = $evalForSale['applied_coupon'];
            $couponDiscount   = round((float) $evalForSale['coupon_discount'], 2);
            $freeShippingFlag = !empty($appliedCoupon['free_shipping']) ? 1 : 0;

            if ($isNewOrDraftToOk && $status === 'final' && empty($input['is_suspended'])) {
                foreach ($evalForSale['free_lines'] as $fl) {
                    $parsedLines[] = [
                        'product_id'                 => (int) $fl['product_id'],
                        'variation_id'               => (int) $fl['variation_id'],
                        'enable_stock'               => (int) $fl['enable_stock'],
                        'quantity'                   => (float) $fl['quantity'],
                        'unit_price_before_discount' => (float) $fl['unit_price_before_discount'],
                        'unit_price'                 => 0.0,
                        'line_discount_type'         => 'fixed',
                        'line_discount_amount'       => 0.0,
                        'unit_price_inc_tax'         => 0.0,
                        'tax_id'                     => null,
                        'item_tax'                   => 0.0,
                        'sell_line_note'             => (string) $fl['sell_line_note'],
                    ];
                }
            }
        }

        $discType  = ($input['discount_type'] ?? 'fixed') === 'percentage' ? 'percentage' : 'fixed';
        $discInput = max(0.0, (float) ($input['discount_amount'] ?? 0));
        $manualDiscTotal = $discType === 'percentage' ? ($subTotal * min(100.0, $discInput) / 100) : $discInput;
        $effectiveManualPct = $subTotal > 0 ? (($manualDiscTotal / $subTotal) * 100.0) : ($discType === 'percentage' ? min(100.0, $discInput) : 0.0);
        BusinessRules::enforceMaxSalesDiscount($authUser, $effectiveManualPct);

        // Combine validated coupon discount with manual discount (store exact fixed amount when coupon applies)
        $discTotal = min($subTotal, $manualDiscTotal + $couponDiscount);
        $storedDiscType  = $couponDiscount > 0 ? 'fixed' : $discType;
        $storedDiscInput = $couponDiscount > 0 ? round($discTotal, 2) : $discInput;

        $orderTaxId   = !empty($input['tax_id']) ? (int) $input['tax_id'] : null;
        $orderTaxPct  = ($orderTaxId && isset($taxMap[$orderTaxId])) ? $taxMap[$orderTaxId] : 0.0;
        $taxableBase  = max(0.0, $subTotal - $discTotal);
        $orderTaxAmt  = $taxableBase * ($orderTaxPct / 100);
        $shippingChg  = $freeShippingFlag === 1 ? 0.0 : max(0.0, (float) ($input['shipping_charges'] ?? 0));
        $netBeforeInv = max(0.0, $taxableBase + $orderTaxAmt + $shippingChg);

        $isInvestor      = self::isApprovedInvestorContact($db, $contactId);
        $invDiscPct      = $isInvestor ? self::INVESTOR_DISCOUNT_PERCENT : 0.0;
        $invDiscAmt      = $isInvestor ? round($netBeforeInv * ($invDiscPct / 100.0), 2) : 0.0;
        $payableBeforeRc = max(0.0, round($netBeforeInv - $invDiscAmt, 2));

        // Customer-Only Reward Credit redemption (POS / Direct Sale)
        $rcReady        = RewardCreditService::tablesReady($db);
        $rawRcToUse     = max(0.0, (float) ($input['reward_credits_to_use'] ?? 0));
        $rcRedeemed     = 0.0;
        $rcDiscountTaka = 0.0;
        if ($rcReady && $rawRcToUse > 0 && empty($input['is_suspended']) && (!$existingTx || ($existingTx['status'] ?? '') !== 'final')) {
            RewardCreditService::expireStaleCredits($db, $businessId, $contactId);
            $rcElig = RewardCreditService::getEligibility($db, $businessId, $contactId);
            if (!$rcElig['eligible']) {
                Response::error('Reward credits are not available for this customer (excluded or disabled).', 422);
            }
            $rcCalc = RewardCreditService::computeRedemption(
                $rawRcToUse,
                (float) $rcElig['balance'],
                $payableBeforeRc,
                $rcElig['settings'],
                $appliedCoupon !== null
            );
            if ($rcCalc['error'] !== null) {
                Response::error($rcCalc['error'], 422);
            }
            $rcRedeemed     = (float) $rcCalc['credits'];
            $rcDiscountTaka = (float) $rcCalc['taka'];
        } elseif ($existingTx && $rcReady) {
            $rcRedeemed     = max(0.0, (float) ($existingTx['reward_credits_redeemed'] ?? 0));
            $rcDiscountTaka = min($payableBeforeRc, max(0.0, (float) ($existingTx['reward_credit_discount'] ?? 0)));
        }

        $finalTotal = (float) ceil(max(0.0, round($payableBeforeRc - $rcDiscountTaka, 2)));

        $shipStatus   = trim((string) ($input['shipping_status'] ?? ''));
        if ($shipStatus !== '' && !in_array($shipStatus, self::DELIVERY_STATUSES, true)) {
            $shipStatus = 'ordered';
        }
        $shipDetails  = trim((string) ($input['shipping_details'] ?? ''));
        $deliveredTo  = trim((string) ($input['delivered_to'] ?? ''));
        $commAgent    = !empty($input['commission_agent']) ? (int) $input['commission_agent'] : null;
        $spgId        = !empty($input['selling_price_group_id']) ? (int) $input['selling_price_group_id'] : null;
        $isSuspended  = !empty($input['is_suspended']) ? 1 : 0;

        $invoiceNo = trim((string) ($input['invoice_no'] ?? ($existingTx['invoice_no'] ?? '')));
        $refNo     = trim((string) ($input['ref_no'] ?? ($existingTx['ref_no'] ?? '')));
        if ($status === 'final' && ($invoiceNo === '' || ($existingTx && $existingTx['status'] !== 'final'))) {
            $invoiceNo = self::nextInvoiceNo($db, $businessId, $locationId);
        } elseif ($status !== 'final' && $refNo === '' && $invoiceNo === '') {
            $prefixKey = $status === 'quotation' ? 'quotation' : 'draft';
            $fallback  = $status === 'quotation' ? 'QT' : 'DR';
            $refNo     = StockService::nextReference($db, $businessId, $prefixKey, $fallback);
            $invoiceNo = $refNo;
        }

        // Compute total paid from incoming payments (only for final sales)
        $incomingPayments = [];
        if ($status === 'final') {
            if (!empty($input['payments']) && is_array($input['payments'])) {
                foreach ($input['payments'] as $p) {
                    $amt = max(0.0, (float) ($p['amount'] ?? 0));
                    if ($amt > 0) {
                        $incomingPayments[] = [
                            'amount'         => $amt,
                            'method'         => trim((string) ($p['method'] ?? 'cash')),
                            'payment_ref_no' => trim((string) ($p['payment_ref_no'] ?? '')),
                            'paid_on'        => trim((string) ($p['paid_on'] ?? $txDate)),
                            'note'           => trim((string) ($p['note'] ?? '')),
                            'account_id'     => !empty($p['account_id']) ? (int) $p['account_id'] : (!empty($input['account_id']) ? (int) $input['account_id'] : null),
                        ];
                    }
                }
            } elseif (!empty($input['paid_amount']) && (float) $input['paid_amount'] > 0 && ($input['save_mode'] ?? '') !== 'due') {
                $incomingPayments[] = [
                    'amount'         => (float) $input['paid_amount'],
                    'method'         => trim((string) ($input['payment_method'] ?? 'cash')),
                    'payment_ref_no' => trim((string) ($input['payment_ref_no'] ?? '')),
                    'paid_on'        => trim((string) ($input['paid_on'] ?? $txDate)),
                    'note'           => trim((string) ($input['payment_note'] ?? '')),
                    'account_id'     => !empty($input['account_id']) ? (int) $input['account_id'] : null,
                ];
            }
        }

        // Cap cash tendered excess as change return so payment record stores settled amount up to final_total
        $alreadyPaid = 0.0;
        if ($existingTx) {
            $pSumStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx');
            $pSumStmt->execute([':tx' => $existingId]);
            $alreadyPaid = (float) $pSumStmt->fetchColumn();
        }

        $newPaidSum = 0.0;
        $remainingBill = max(0.0, $finalTotal - $alreadyPaid);
        $recordedPayments = [];
        foreach ($incomingPayments as $p) {
            if ($remainingBill <= 0.0001) {
                break;
            }
            $applied = min($p['amount'], $remainingBill);
            $p['applied_amount'] = $applied;
            $recordedPayments[] = $p;
            $newPaidSum += $applied;
            $remainingBill -= $applied;
        }

        $totalPaid     = $alreadyPaid + $newPaidSum;
        $paymentStatus = $status !== 'final'
            ? 'due'
            : ($totalPaid >= ($finalTotal - 0.009) ? 'paid' : ($totalPaid > 0 ? 'partial' : 'due'));

        if ($existingTx) {
            $db->prepare(
                'UPDATE transactions SET
                    location_id = :lid, sub_type = :sub_type, status = :status, payment_status = :pstatus,
                    contact_id = :cid, invoice_no = :inv, ref_no = :ref, transaction_date = :tx_date,
                    total_before_tax = :tbt, tax_id = :tax_id, tax_amount = :tax_amt,
                    discount_type = :dtype, discount_amount = :damt,
                    investor_discount_percent = :inv_pct, investor_discount_amount = :inv_amt,
                    shipping_charges = :ship, shipping_status = :ship_st,
                    shipping_details = :ship_det, delivered_to = :del_to,
                    final_total = :final, commission_agent = :comm,
                    selling_price_group_id = :spg, is_suspended = :susp,
                    additional_notes = :notes, staff_note = :snote
                 WHERE id = :id'
            )->execute([
                ':lid'      => $locationId,
                ':sub_type' => $subType !== '' ? $subType : null,
                ':status'   => $status,
                ':pstatus'  => $paymentStatus,
                ':cid'      => $contactId,
                ':inv'      => $invoiceNo !== '' ? $invoiceNo : null,
                ':ref'      => $refNo !== '' ? $refNo : null,
                ':tx_date'  => $txDate,
                ':tbt'      => $subTotal,
                ':tax_id'   => $orderTaxId,
                ':tax_amt'  => $orderTaxAmt,
                ':dtype'    => $storedDiscType,
                ':damt'     => $storedDiscInput,
                ':inv_pct'  => $invDiscPct,
                ':inv_amt'  => $invDiscAmt,
                ':ship'     => $shippingChg,
                ':ship_st'  => $shipStatus !== '' ? $shipStatus : null,
                ':ship_det' => $shipDetails !== '' ? $shipDetails : null,
                ':del_to'   => $deliveredTo !== '' ? $deliveredTo : null,
                ':final'    => $finalTotal,
                ':comm'     => $commAgent,
                ':spg'      => $spgId,
                ':susp'     => $isSuspended,
                ':notes'    => trim((string) ($input['additional_notes'] ?? '')),
                ':snote'    => trim((string) ($input['staff_note'] ?? '')),
                ':id'       => $existingId,
            ]);
            $txId = (int) $existingId;
        } else {
            $db->prepare(
                'INSERT INTO transactions (
                    business_id, location_id, type, sub_type, status, payment_status,
                    contact_id, invoice_no, ref_no, transaction_date, total_before_tax,
                    tax_id, tax_amount, discount_type, discount_amount,
                    investor_discount_percent, investor_discount_amount,
                    shipping_charges, shipping_status, shipping_details, delivered_to,
                    final_total, commission_agent, selling_price_group_id, is_suspended,
                    import_batch, additional_notes, staff_note, is_direct_sale, created_by
                 ) VALUES (
                    :biz, :lid, "sell", :sub_type, :status, :pstatus,
                    :cid, :inv, :ref, :tx_date, :tbt,
                    :tax_id, :tax_amt, :dtype, :damt,
                    :inv_pct, :inv_amt,
                    :ship, :ship_st, :ship_det, :del_to,
                    :final, :comm, :spg, :susp,
                    :batch, :notes, :snote, :direct, :uid
                 )'
            )->execute([
                ':biz'      => $businessId,
                ':lid'      => $locationId,
                ':sub_type' => $subType !== '' ? $subType : null,
                ':status'   => $status,
                ':pstatus'  => $paymentStatus,
                ':cid'      => $contactId,
                ':inv'      => $invoiceNo !== '' ? $invoiceNo : null,
                ':ref'      => $refNo !== '' ? $refNo : null,
                ':tx_date'  => $txDate,
                ':tbt'      => $subTotal,
                ':tax_id'   => $orderTaxId,
                ':tax_amt'  => $orderTaxAmt,
                ':dtype'    => $storedDiscType,
                ':damt'     => $storedDiscInput,
                ':inv_pct'  => $invDiscPct,
                ':inv_amt'  => $invDiscAmt,
                ':ship'     => $shippingChg,
                ':ship_st'  => $shipStatus !== '' ? $shipStatus : null,
                ':ship_det' => $shipDetails !== '' ? $shipDetails : null,
                ':del_to'   => $deliveredTo !== '' ? $deliveredTo : null,
                ':final'    => $finalTotal,
                ':comm'     => $commAgent,
                ':spg'      => $spgId,
                ':susp'     => $isSuspended,
                ':batch'    => trim((string) ($input['import_batch'] ?? '')) ?: null,
                ':notes'    => trim((string) ($input['additional_notes'] ?? '')),
                ':snote'    => trim((string) ($input['staff_note'] ?? '')),
                ':direct'   => $isPos ? 0 : 1,
                ':uid'      => $authUser['id'],
            ]);
            $txId = (int) $db->lastInsertId();
        }

        if ($offersReady) {
            if ($existingTx && (!$appliedCoupon || (int) ($existingTx['coupon_id'] ?? 0) !== (int) $appliedCoupon['id'])) {
                OfferService::releaseCouponOnCancel($db, $businessId, $txId);
            }
            if ($evalForSale !== null) {
                $db->prepare(
                    'UPDATE transactions
                     SET coupon_id = :cid, coupon_code = :code, free_shipping_applied = :fs, offer_meta_json = :meta
                     WHERE id = :id'
                )->execute([
                    ':cid'  => $appliedCoupon ? (int) $appliedCoupon['id'] : null,
                    ':code' => $appliedCoupon ? (string) $appliedCoupon['code'] : null,
                    ':fs'   => $freeShippingFlag,
                    ':meta' => json_encode($evalForSale['offer_meta'], JSON_UNESCAPED_UNICODE),
                    ':id'   => $txId,
                ]);
            }
            if ($appliedCoupon && empty($input['is_suspended'])) {
                OfferService::reserveCouponRedemption(
                    $db,
                    $businessId,
                    $appliedCoupon,
                    $txId,
                    $custUserId ?? null,
                    $contactId,
                    $freeShippingFlag === 1,
                    $status === 'final' ? 'redeemed' : 'reserved'
                );
            }
        }

        if ($rcReady && empty($input['is_suspended'])) {
            if ($rcRedeemed > 0 && (!$existingTx || (float) ($existingTx['reward_credits_redeemed'] ?? 0) <= 0)) {
                $deduct = RewardCreditService::applyLedgerEntry(
                    $db,
                    $businessId,
                    $contactId,
                    'redeem',
                    -$rcRedeemed,
                    $rcDiscountTaka,
                    $txId,
                    "redeem:tx:{$txId}",
                    "Used on {$invoiceNo}",
                    (int) $authUser['id'],
                    null
                );
                if (!$deduct) {
                    throw new RuntimeException('Insufficient reward credits for this customer.');
                }
            }
            $db->prepare(
                'UPDATE transactions SET reward_credits_redeemed = :rc, reward_credit_discount = :rd WHERE id = :id'
            )->execute([':rc' => $rcRedeemed, ':rd' => $rcDiscountTaka, ':id' => $txId]);
        }

        $lineStmt = $db->prepare(
            'INSERT INTO transaction_sell_lines (
                transaction_id, product_id, variation_id, quantity,
                unit_price_before_discount, unit_price, line_discount_type, line_discount_amount,
                unit_price_inc_tax, tax_id, item_tax, sell_line_note
             ) VALUES (
                :tx, :pid, :vid, :qty,
                :upbd, :up, :ldt, :lda,
                :upit, :tid, :itax, :note
             )'
        );

        foreach ($parsedLines as $l) {
            $lineStmt->execute([
                ':tx'   => $txId,
                ':pid'  => $l['product_id'],
                ':vid'  => $l['variation_id'],
                ':qty'  => $l['quantity'],
                ':upbd' => $l['unit_price_before_discount'],
                ':up'   => $l['unit_price'],
                ':ldt'  => $l['line_discount_type'],
                ':lda'  => $l['line_discount_amount'],
                ':upit' => $l['unit_price_inc_tax'],
                ':tid'  => $l['tax_id'],
                ':itax' => $l['item_tax'],
                ':note' => $l['sell_line_note'] !== '' ? $l['sell_line_note'] : null,
            ]);

            if ($status === 'final' && $l['enable_stock'] === 1) {
                self::consumeLineStock(
                    $db,
                    $businessId,
                    $locationId,
                    (int) $l['product_id'],
                    (int) $l['variation_id'],
                    (float) $l['quantity'],
                    !$rules['allow_overselling']
                );
            }
        }

        if (!empty($recordedPayments)) {
            $payStmt = $db->prepare(
                'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
                 VALUES (:biz, :tx, :cid, :amt, :method, :aid, :ref, :paid_on, :note, :uid)'
            );
            foreach ($recordedPayments as $rp) {
                if (strtolower((string) $rp['method']) === 'advance') {
                    BusinessRules::consumeContactAdvance($db, $businessId, $contactId, (float) $rp['applied_amount']);
                }
                $paidOn = BusinessRules::normalizeDateTime((string) $rp['paid_on']);
                $payRef = $rp['payment_ref_no'] !== '' ? $rp['payment_ref_no'] : StockService::nextReference($db, $businessId, 'sell_payment', 'SP');
                $accountId = AccountService::resolveAccountId(
                    $db,
                    $businessId,
                    isset($rp['account_id']) ? (int) $rp['account_id'] : null,
                    $locationId,
                    (string) $rp['method']
                );
                $payStmt->execute([
                    ':biz'     => $businessId,
                    ':tx'      => $txId,
                    ':cid'     => $contactId,
                    ':amt'     => $rp['applied_amount'],
                    ':method'  => $rp['method'],
                    ':aid'     => $accountId,
                    ':ref'     => $payRef,
                    ':paid_on' => $paidOn,
                    ':note'    => $rp['note'],
                    ':uid'     => $authUser['id'],
                ]);
                $payId = (int) $db->lastInsertId();
                AccountService::recordPaymentEntry(
                    $db, $businessId, $accountId, $txId, $payId, (float) $rp['applied_amount'],
                    (string) $rp['method'], 'credit', $paidOn,
                    $rp['note'] !== '' ? $rp['note'] : "Sale {$invoiceNo}",
                    (int) $authUser['id']
                );
                self::recordRegisterMovement($db, $businessId, (int) $authUser['id'], $txId, $rp['applied_amount'], $rp['method'], 'sell');
            }
        }

        if ($status === 'final' && empty($input['is_suspended'])) {
            RewardCreditService::maybeAwardOrderCredits($db, $businessId, $txId, (int) $authUser['id']);
        }

        $actionLabel = $existingTx ? 'sale_updated' : ($isPos ? 'pos_sale_created' : 'sale_created');
        $db->prepare(
            'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
             VALUES (:biz, :uid, :subj, :sid, :act, :desc)'
        )->execute([
            ':biz'  => $businessId,
            ':uid'  => $authUser['id'],
            ':subj' => 'App\\Transaction',
            ':sid'  => $txId,
            ':act'  => $actionLabel,
            ':desc' => "Sale {$invoiceNo} ({$status}) total {$finalTotal}",
        ]);

        if (!$existingTx && $status === 'final') {
            try {
                $cInfo = $db->prepare(
                    'SELECT u.email, ' . UserModel::nameExpr('u') . ' AS name
                     FROM contacts c
                     INNER JOIN users u ON u.id = c.user_id
                     WHERE c.id = :cid LIMIT 1'
                );
                $cInfo->execute([':cid' => $contactId]);
                $ci = $cInfo->fetch(PDO::FETCH_ASSOC);
                if ($ci && !empty($ci['email'])) {
                    $firstMethod = $recordedPayments[0]['method'] ?? '';
                    MailService::sendSaleReceipt(
                        $db,
                        (string) $ci['email'],
                        (string) ($ci['name'] ?? 'Customer'),
                        $invoiceNo,
                        $finalTotal,
                        $totalPaid,
                        $invDiscAmt,
                        $firstMethod
                    );
                }
            } catch (Throwable) {
                // Never break sale creation if email fails
            }
        }

        return [
            'id'             => $txId,
            'invoice_no'     => $invoiceNo,
            'ref_no'         => $refNo,
            'status'         => $status,
            'payment_status' => $paymentStatus,
            'final_total'    => $finalTotal,
            'paid_amount'    => $totalPaid,
        ];
    }

    public static function fetchSalesList(PDO $db, int $businessId, array $filters): array
    {
        $sql = 'SELECT t.*,
                       bl.name AS location_name,
                       ' . UserModel::nameExpr('cu') . ' AS customer_name,
                       cu.phone AS customer_mobile,
                       u.first_name AS added_by_name,
                       ca.first_name AS commission_agent_name,
                       COALESCE((SELECT SUM(tp.amount) FROM transaction_payments tp WHERE tp.transaction_id = t.id), 0) AS paid_amount,
                       COALESCE((SELECT GROUP_CONCAT(DISTINCT tp2.method SEPARATOR ", ") FROM transaction_payments tp2 WHERE tp2.transaction_id = t.id), "") AS payment_methods,
                       COALESCE((SELECT SUM(tsl.quantity) FROM transaction_sell_lines tsl WHERE tsl.transaction_id = t.id), 0) AS total_items,
                       COALESCE((SELECT SUM(sr.final_total) FROM transactions sr WHERE sr.return_parent_id = t.id AND sr.type = "sell_return"), 0) AS total_return_amount
                FROM transactions t
                LEFT JOIN business_locations bl ON bl.id = t.location_id
                LEFT JOIN contacts c ON c.id = t.contact_id
                LEFT JOIN users cu ON cu.id = c.user_id
                LEFT JOIN users u ON u.id = t.created_by
                LEFT JOIN users ca ON ca.id = t.commission_agent
                WHERE t.business_id = :biz AND t.type = "sell"';

        $params = [':biz' => $businessId];

        if (!empty($filters['status'])) {
            $sql .= ' AND t.status = :status';
            $params[':status'] = $filters['status'];
        } elseif (!empty($filters['final_only'])) {
            $sql .= ' AND t.status = "final"';
        }
        if (isset($filters['is_suspended']) && $filters['is_suspended'] !== null) {
            $sql .= ' AND t.is_suspended = :susp';
            $params[':susp'] = (int) $filters['is_suspended'];
        } elseif (empty($filters['include_suspended'])) {
            $sql .= ' AND t.is_suspended = 0';
        }
        if (isset($filters['is_direct_sale']) && $filters['is_direct_sale'] !== null) {
            $sql .= ' AND t.is_direct_sale = :direct';
            $params[':direct'] = (int) $filters['is_direct_sale'];
        }
        if (!empty($filters['location_id'])) {
            $sql .= ' AND t.location_id = :lid';
            $params[':lid'] = (int) $filters['location_id'];
        }
        if (!empty($filters['auth_user']) && is_array($filters['auth_user'])) {
            $sql .= BusinessRules::locationFilterSql($filters['auth_user'], 't.location_id', $params, 'sloc');
        }
        if (!empty($filters['contact_id'])) {
            $sql .= ' AND t.contact_id = :cid';
            $params[':cid'] = (int) $filters['contact_id'];
        }
        if (!empty($filters['created_by'])) {
            $sql .= ' AND t.created_by = :uid';
            $params[':uid'] = (int) $filters['created_by'];
        }
        if (!empty($filters['payment_status'])) {
            $sql .= ' AND t.payment_status = :pstatus';
            $params[':pstatus'] = $filters['payment_status'];
        }
        if (!empty($filters['shipping_status'])) {
            $sql .= ' AND t.shipping_status = :sstatus';
            $params[':sstatus'] = $filters['shipping_status'];
        }
        if (!empty($filters['only_shipments'])) {
            $sql .= ' AND (t.shipping_status IS NOT NULL AND t.shipping_status <> "" OR t.shipping_charges > 0)';
        }
        if (!empty($filters['start_date'])) {
            $sql .= ' AND DATE(t.transaction_date) >= :sd';
            $params[':sd'] = $filters['start_date'];
        }
        if (!empty($filters['end_date'])) {
            $sql .= ' AND DATE(t.transaction_date) <= :ed';
            $params[':ed'] = $filters['end_date'];
        }
        if (!empty($filters['product_id'])) {
            $sql .= ' AND EXISTS (SELECT 1 FROM transaction_sell_lines tslp WHERE tslp.transaction_id = t.id AND tslp.product_id = :pid)';
            $params[':pid'] = (int) $filters['product_id'];
        }
        if (!empty($filters['search'])) {
            $sql .= ' AND (t.invoice_no LIKE :q1 OR t.ref_no LIKE :q2 OR ' . UserModel::nameExpr('cu') . ' LIKE :q3 OR cu.phone LIKE :q4)';
            $like = '%' . $filters['search'] . '%';
            $params[':q1'] = $like;
            $params[':q2'] = $like;
            $params[':q3'] = $like;
            $params[':q4'] = $like;
        }

        $sql .= ' ORDER BY t.transaction_date DESC, t.id DESC LIMIT 300';
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();

        foreach ($rows as &$r) {
            $r['sell_due'] = max(0.0, (float) $r['final_total'] - (float) $r['paid_amount']);
        }
        unset($r);

        return $rows;
    }

    public static function fetchSaleDetail(PDO $db, int $businessId, int $id): ?array
    {
        $stmt = $db->prepare(
            'SELECT t.*,
                    b.name AS business_name, b.business_code, b.currency_symbol, b.logo AS business_logo,
                    bl.name AS location_name, bl.location_id AS location_code, bl.landmark AS location_landmark,
                    bl.city AS location_city, bl.state AS location_state, bl.zip_code AS location_zip, bl.country AS location_country,
                    bl.mobile AS location_mobile, bl.email AS location_email,
                    ' . UserModel::nameExpr('cu') . ' AS customer_name, c.contact_id AS customer_code, cu.phone AS customer_mobile,
                    c.address_line_1 AS customer_address, c.tax_number AS customer_tax_number,
                    u.first_name AS added_by_name,
                    tr.name AS tax_name, tr.amount AS tax_rate
             FROM transactions t
             INNER JOIN businesses b ON b.id = t.business_id
             LEFT JOIN business_locations bl ON bl.id = t.location_id
             LEFT JOIN contacts c ON c.id = t.contact_id
             LEFT JOIN users cu ON cu.id = c.user_id
             LEFT JOIN users u ON u.id = t.created_by
             LEFT JOIN tax_rates tr ON tr.id = t.tax_id
             WHERE t.id = :id AND t.business_id = :biz AND t.type = "sell"
             LIMIT 1'
        );
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $sale = $stmt->fetch();
        if (!$sale) {
            return null;
        }

        $linesStmt = $db->prepare(
            'SELECT tsl.*, p.name AS product_name, p.sku, p.enable_stock, cat.name AS category_name,
                    v.name AS variation_name, v.sub_sku, un.short_name AS unit_short_name,
                    COALESCE((SELECT vld.qty_available FROM variation_location_details vld WHERE vld.variation_id = tsl.variation_id AND vld.location_id = :lid_vld LIMIT 1), 0) AS available_qty
             FROM transaction_sell_lines tsl
             INNER JOIN products p ON p.id = tsl.product_id
             LEFT JOIN categories cat ON cat.id = p.category_id
             INNER JOIN variations v ON v.id = tsl.variation_id
             LEFT JOIN units un ON un.id = p.unit_id
             WHERE tsl.transaction_id = :tx
             ORDER BY tsl.id ASC'
        );
        $linesStmt->execute([':tx' => $id, ':lid_vld' => (int) ($sale['location_id'] ?? 0)]);
        $lines = $linesStmt->fetchAll();

        $payStmt = $db->prepare(
            'SELECT * FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz ORDER BY paid_on ASC, id ASC'
        );
        $payStmt->execute([':tx' => $id, ':biz' => $businessId]);
        $payments = $payStmt->fetchAll();

        $paid = array_reduce($payments, fn (float $acc, array $p) => $acc + (float) $p['amount'], 0.0);
        $sale['paid_amount'] = $paid;
        $sale['sell_due']    = max(0.0, (float) $sale['final_total'] - $paid);

        $locId = (int) ($sale['location_id'] ?? 0);
        $locStmt = $db->prepare('SELECT invoice_layout_id, sale_invoice_layout_id, receipt_settings_json FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
        $locStmt->execute([':id' => $locId, ':biz' => $businessId]);
        $loc = $locStmt->fetch() ?: [];

        $layoutId = (int) (($sale['is_direct_sale'] ? ($loc['sale_invoice_layout_id'] ?? 0) : ($loc['invoice_layout_id'] ?? 0)));
        $layoutStmt = $db->prepare('SELECT * FROM invoice_layouts WHERE business_id = :biz AND (id = :lid OR is_default = 1) ORDER BY (id = :lid2) DESC LIMIT 1');
        $layoutStmt->execute([':biz' => $businessId, ':lid' => $layoutId, ':lid2' => $layoutId]);
        $layout = $layoutStmt->fetch() ?: null;
        if ($layout) {
            $layout['settings'] = is_string($layout['settings_json'] ?? null)
                ? (json_decode($layout['settings_json'], true) ?? [])
                : [];
        }

        $receiptSettings = is_string($loc['receipt_settings_json'] ?? null)
            ? (json_decode($loc['receipt_settings_json'], true) ?? [])
            : [];

        return [
            'sale'             => $sale,
            'lines'            => $lines,
            'payments'         => $payments,
            'layout'           => $layout,
            'receipt_settings' => $receiptSettings,
        ];
    }
}

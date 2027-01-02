<?php

declare(strict_types=1);

$serverDir = dirname(__DIR__, 2);

require_once $serverDir . '/core/Config.php';
require_once $serverDir . '/core/Database.php';
require_once $serverDir . '/core/Response.php';
require_once $serverDir . '/core/Models/User.php';
require_once $serverDir . '/core/Services/StockService.php';
require_once $serverDir . '/core/Services/BusinessRules.php';
require_once $serverDir . '/core/Services/SalesService.php';

Config::load();
$pdo = Database::connection();

// Guard against double-seeding November 2026
$alreadyNov = (int) $pdo->query(
    'SELECT COUNT(*) FROM transactions WHERE ref_no LIKE "PO-NOV26-%" OR invoice_no LIKE "NOV-%"'
)->fetchColumn();
if ($alreadyNov > 0) {
    fwrite(STDOUT, "November 2026 demo data already exists ({$alreadyNov} transactions). Skipping.\n");
    exit(0);
}

$authUser = UserModel::findById(1);
if (!$authUser) {
    fwrite(STDERR, "Admin user #1 not found.\n");
    exit(1);
}
$authUser['permissions'] = ['*'];

$businessId = 1;
$locationId = 1;

$summary = Database::transaction(function (PDO $db) use ($businessId, $locationId, $authUser): array {
    // 1. Set business start date to 2026-11-01
    $db->prepare('UPDATE businesses SET start_date = "2026-11-01" WHERE id = :biz')
       ->execute([':biz' => $businessId]);

    // 2. Ensure products exist (requires base catalog from seed_demo_15days.php or sunamshop_demo_15days.sql)
    $prodRows = $db->query(
        'SELECT p.id AS pid, v.id AS vid, p.sku, p.name, p.tax_id,
                v.default_purchase_price AS pp, v.default_sell_price AS sp, v.sell_price_inc_tax AS sp_inc
         FROM products p
         INNER JOIN variations v ON v.product_id = p.id
         WHERE p.business_id = 1
         ORDER BY p.id ASC'
    )->fetchAll();

    if (count($prodRows) < 20) {
        throw new RuntimeException('Base catalog missing. Run server/database/seed_demo_15days.php first or import sunamshop_demo_15days.sql.');
    }

    $prodMap = [];
    foreach ($prodRows as $r) {
        $prodMap[] = [
            'pid'    => (int) $r['pid'],
            'vid'    => (int) $r['vid'],
            'sku'    => (string) $r['sku'],
            'pp'     => (float) $r['pp'],
            'sp'     => (float) $r['sp'],
            'sp_inc' => (float) $r['sp_inc'],
            'tax_id' => $r['tax_id'] ? (int) $r['tax_id'] : null,
            'name'   => (string) $r['name'],
        ];
    }
    $nProd = count($prodMap);

    // 3. Load Suppliers, Customers & Expense Categories
    $supplierIds = array_map('intval', $db->query('SELECT id FROM contacts WHERE business_id = 1 AND type = "supplier" ORDER BY id ASC')->fetchAll(PDO::FETCH_COLUMN));
    $customerIds = array_map('intval', $db->query('SELECT id FROM contacts WHERE business_id = 1 AND type = "customer" ORDER BY id ASC')->fetchAll(PDO::FETCH_COLUMN));
    $expCatIds   = array_map('intval', $db->query('SELECT id FROM expense_categories WHERE business_id = 1 ORDER BY id ASC')->fetchAll(PDO::FETCH_COLUMN));

    if (empty($supplierIds) || empty($customerIds)) {
        throw new RuntimeException('Contacts missing. Ensure suppliers & customers exist.');
    }

    // Extra November wholesale/retail contacts (only if not yet added)
    $extraContacts = [
        ['CO0020', 'customer', 'বেগম রোকেয়া স্টোর',   '01761223344', 'জগন্নাথপুর বাজার, সুনামগঞ্জ'],
        ['CO0021', 'customer', 'আল-মদিনা ফার্মেসি ও স্টোর', '01871334455', 'পুরাতন বাসস্ট্যান্ড, সুনামগঞ্জ'],
        ['CO0022', 'customer', 'রাফি ট্রেডার্স',        '01981445566', 'দিরাই রোড, সুনামগঞ্জ'],
        ['CO0023', 'supplier', 'যমুনা গ্রোসারি সাপ্লাই', '01791556677', 'কালীঘাট, সিলেট'],
    ];
    $chkCon = $db->prepare('SELECT id FROM contacts WHERE business_id = 1 AND contact_id = :cid LIMIT 1');
    $insCon = $db->prepare(
        'INSERT INTO contacts (business_id, type, contact_id, supplier_business_name, first_name, name, mobile, address_line_1, city, credit_limit, created_by, created_at)
         VALUES (1, :type, :cid, :sbn, :fn, :name, :mob, :addr, "সুনামগঞ্জ", 30000, 1, "2026-11-01 08:45:00")'
    );
    foreach ($extraContacts as [$cidCode, $cType, $cName, $cMob, $cAddr]) {
        $chkCon->execute([':cid' => $cidCode]);
        $existingId = $chkCon->fetchColumn();
        if (!$existingId) {
            $insCon->execute([
                ':type' => $cType, ':cid' => $cidCode,
                ':sbn'  => $cType === 'supplier' ? $cName : null,
                ':fn'   => $cName, ':name' => $cName, ':mob' => $cMob, ':addr' => $cAddr,
            ]);
            $newId = (int) $db->lastInsertId();
            if ($cType === 'supplier') $supplierIds[] = $newId;
            else $customerIds[] = $newId;
        }
    }

    // 4. Pause any currently open cash register (e.g. Dec 15) so November sales don't pollute it
    $openRegIds = array_map('intval', $db->query('SELECT id FROM cash_registers WHERE business_id = 1 AND status = "open"')->fetchAll(PDO::FETCH_COLUMN));
    if (!empty($openRegIds)) {
        $db->exec('UPDATE cash_registers SET status = "close" WHERE business_id = 1 AND status = "open"');
    }

    // 5. Seed 24 November Purchases across 2026-11-01 to 2026-11-29
    // Generous stock quantities so November sales + returns + adjustments leave healthy carryover stock!
    $insPurTx = $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, contact_id, ref_no,
            transaction_date, total_before_tax, discount_type, discount_amount,
            additional_expense_amount, final_total, additional_notes, created_by
         ) VALUES (
            :biz, :lid, "purchase", "received", :pstatus, :cid, :ref,
            :tx_date, :sub, "fixed", :damt, :add_exp, :total, :notes, 1
         )'
    );
    $insPurLine = $db->prepare(
        'INSERT INTO purchase_lines (transaction_id, product_id, variation_id, quantity, purchase_price, purchase_price_inc_tax, lot_number, exp_date)
         VALUES (:tx, :pid, :vid, :qty, :pp, :pp_inc, :lot, :exp)'
    );
    $insPay = $db->prepare(
        'INSERT INTO transaction_payments (business_id, transaction_id, contact_id, amount, method, payment_ref_no, paid_on, note, created_by)
         VALUES (:biz, :tx, :cid, :amt, :method, :ref, :paid_on, :note, 1)'
    );

    $novPurchases = [
        ['2026-11-01 09:15:00', 0, [[0, 70], [1, 100], [5, 80], [23, 70]],             300, 400, 'paid',    'bank_transfer', 'নভেম্বর ওপেনিং চাল-ডাল-চিনি স্টক'],
        ['2026-11-01 11:30:00', 1, [[2, 65], [3, 32],  [4, 95], [7, 50]],              150, 220, 'paid',    'cash',          'নভেম্বর ভোজ্যতেল, লবণ ও চা স্টক'],
        ['2026-11-02 10:20:00', 2, [[6, 42], [8, 150], [9, 20]],                       100, 150, 'paid',    'cash',          'প্রাণ দুধ, জুস ও ঘি স্টক'],
        ['2026-11-02 14:45:00', 5, [[10, 110],[11, 48],[12, 60],[13, 45],[14, 55]],    250, 180, 'partial', 'bank_transfer', 'ইউনিলিভার ও স্কয়ার প্রসাধনী স্টক'],
        ['2026-11-03 11:00:00', 3, [[16, 55],[17, 30], [18, 50],[19, 24]],             150, 200, 'paid',    'bank_transfer', 'ওয়ালটন এলইডি ও এক্সেসরিজ স্টক'],
        ['2026-11-03 16:10:00', 4, [[20, 60],[21, 110],[22, 50],[15, 24]],             100, 120, 'paid',    'cash',          'স্টেশনারি, কয়েল ও ডায়াপার'],
        ['2026-11-06 10:40:00', 0, [[0, 40], [1, 50],  [5, 35]],                       100, 150, 'paid',    'cash',          'সপ্তাহ ১ রিস্টক (চাল ও ডাল)'],
        ['2026-11-08 11:50:00', 1, [[2, 40], [3, 18],  [4, 45], [23, 35]],             0,   140, 'partial', 'cash',          'সপ্তাহ ২ তেল, লবণ ও চিনি রিস্টক'],
        ['2026-11-10 14:20:00', 2, [[6, 28], [8, 90],  [7, 30]],                       0,   100, 'paid',    'custom_pay_1',  'প্রাণ পণ্য ও চা রিস্টক'],
        ['2026-11-11 10:30:00', 5, [[10, 50],[11, 25], [12, 30],[14, 30]],             120, 100, 'paid',    'bank_transfer', 'হাইজিন ও ডিটারজেন্ট রিস্টক'],
        ['2026-11-13 15:10:00', 3, [[16, 30],[17, 16], [18, 25]],                      0,   130, 'due',     'cash',          'ইলেকট্রনিক্স মিড-মান্থ স্টক'],
        ['2026-11-15 11:15:00', 4, [[20, 35],[21, 55], [22, 28]],                      50,  90,  'paid',    'cash',          'স্টেশনারি ও কয়েল রিস্টক'],
        ['2026-11-17 10:25:00', 0, [[0, 45], [1, 55],  [5, 40], [23, 40]],             150, 200, 'paid',    'bank_transfer', 'সপ্তাহ ৩ মুদি রিস্টক'],
        ['2026-11-19 13:45:00', 1, [[2, 35], [3, 16],  [9, 14], [13, 25]],             0,   120, 'partial', 'cash',          'তেল, ঘি ও হ্যান্ডওয়াশ'],
        ['2026-11-21 11:10:00', 2, [[6, 26], [8, 85],  [15, 16]],                      0,   110, 'paid',    'cash',          'দুধ, জুস ও ডায়াপার রিস্টক'],
        ['2026-11-23 14:55:00', 5, [[10, 55],[11, 22], [12, 35],[14, 28]],             100, 100, 'paid',    'bank_transfer', 'মাসের শেষ সপ্তাহের টয়লেট্রিজ'],
        ['2026-11-25 10:50:00', 3, [[16, 30],[18, 25], [19, 14]],                      0,   120, 'paid',    'custom_pay_1',  'বাল্ব, কেবল ও টর্চ রিস্টক'],
        ['2026-11-27 12:15:00', 4, [[20, 30],[21, 50], [22, 25], [7, 25]],             50,  100, 'paid',    'cash',          'কয়েল, খাতা ও চা রিস্টক'],
        ['2026-11-29 15:30:00', 0, [[0, 30], [1, 40],  [4, 40], [23, 30]],             100, 150, 'partial', 'cash',          'মাস শেষের ক্লোজিং রিস্টক'],
    ];

    $purNum = 0;
    $novReturnParent = null;
    foreach ($novPurchases as $idx => [$dt, $supIdx, $linesSpec, $disc, $exp, $payMode, $method, $note]) {
        $supId = $supplierIds[$supIdx % count($supplierIds)];
        $sub = 0.0;
        foreach ($linesSpec as [$pIdx, $q]) {
            $sub += $q * $prodMap[$pIdx % $nProd]['pp'];
        }
        $final = max(0.0, $sub - $disc + $exp);
        $paidNow = $payMode === 'paid' ? $final : ($payMode === 'partial' ? round($final * 0.55, 2) : 0.0);
        $pStatus = $payMode;
        $ref = sprintf('PO-NOV26-%04d', ++$purNum);

        $insPurTx->execute([
            ':biz' => $businessId, ':lid' => $locationId, ':pstatus' => $pStatus,
            ':cid' => $supId, ':ref' => $ref, ':tx_date' => $dt,
            ':sub' => $sub, ':damt' => $disc, ':add_exp' => $exp,
            ':total' => $final, ':notes' => $note,
        ]);
        $txId = (int) $db->lastInsertId();
        if ($idx === 4) {
            $novReturnParent = ['tx' => $txId, 'sup' => $supId];
        }

        foreach ($linesSpec as [$pIdx, $q]) {
            $pm = $prodMap[$pIdx % $nProd];
            $insPurLine->execute([
                ':tx' => $txId, ':pid' => $pm['pid'], ':vid' => $pm['vid'],
                ':qty' => $q, ':pp' => $pm['pp'], ':pp_inc' => $pm['pp'],
                ':lot' => sprintf('LOT-N%02d-%02d', $idx + 1, $pIdx + 1), ':exp' => null,
            ]);
            StockService::adjustLocationStock($db, $pm['pid'], $pm['vid'], $locationId, (float) $q, false);
        }

        if ($paidNow > 0) {
            $insPay->execute([
                ':biz' => $businessId, ':tx' => $txId, ':cid' => $supId,
                ':amt' => $paidNow, ':method' => $method,
                ':ref' => sprintf('PP-NOV26-%04d', $purNum),
                ':paid_on' => $dt, ':note' => 'নভেম্বর সাপ্লায়ার পেমেন্ট',
            ]);
        }
    }

    // 6. 1 November Purchase Return (Nov 14) + 3 November Stock Adjustments (Nov 7, Nov 18, Nov 26)
    if ($novReturnParent) {
        $retLines = [[$prodMap[16], 3], [$prodMap[18], 2]];
        $retTotal = $prodMap[16]['pp'] * 3 + $prodMap[18]['pp'] * 2;
        $db->prepare(
            'INSERT INTO transactions (
                business_id, location_id, type, status, payment_status, contact_id, ref_no,
                return_parent_id, transaction_date, total_before_tax, final_total, additional_notes, created_by
             ) VALUES (1, 1, "purchase_return", "final", "paid", :cid, "PR-NOV26-0001", :parent, "2026-11-14 16:00:00", :tbt, :total, "ডিফেক্টিভ বাল্ব ও কেবল ফেরত", 1)'
        )->execute([
            ':cid' => $novReturnParent['sup'], ':parent' => $novReturnParent['tx'],
            ':tbt' => $retTotal, ':total' => $retTotal,
        ]);
        $prId = (int) $db->lastInsertId();
        foreach ($retLines as [$pm, $q]) {
            $insPurLine->execute([
                ':tx' => $prId, ':pid' => $pm['pid'], ':vid' => $pm['vid'],
                ':qty' => $q, ':pp' => $pm['pp'], ':pp_inc' => $pm['pp'], ':lot' => null, ':exp' => null,
            ]);
            StockService::consumeFifoLines($db, $businessId, $locationId, $pm['vid'], (float) $q, 'quantity_returned');
            StockService::adjustLocationStock($db, $pm['pid'], $pm['vid'], $locationId, -(float) $q, true);
        }
    }

    $novAdjustments = [
        ['2026-11-07 18:10:00', 'normal',   'SA-NOV26-0001', 'স্টোরেজ লিকেজ ও প্যাকেট ছেঁড়া', [[2, 2], [4, 3]]],
        ['2026-11-18 17:45:00', 'abnormal', 'SA-NOV26-0002', 'জুস ও বিস্কুট/সাবান ড্যামেজ', [[8, 6], [10, 3]]],
        ['2026-11-26 19:00:00', 'normal',   'SA-NOV26-0003', 'খাতা-কলম অডিট শর্টেজ সমন্বয়',  [[21, 4], [22, 2]]],
    ];
    $insAdjLine = $db->prepare(
        'INSERT INTO stock_adjustment_lines (transaction_id, product_id, variation_id, quantity, unit_price)
         VALUES (:tx, :pid, :vid, :qty, :up)'
    );
    foreach ($novAdjustments as [$dt, $atype, $ref, $note, $items]) {
        $tot = 0.0;
        foreach ($items as [$pIdx, $q]) $tot += $prodMap[$pIdx]['pp'] * $q;
        $db->prepare(
            'INSERT INTO transactions (
                business_id, location_id, type, sub_type, status, payment_status, ref_no,
                transaction_date, total_before_tax, final_total, total_amount_recovered, adjustment_type, additional_notes, created_by
             ) VALUES (1, 1, "stock_adjustment", "decrease", "final", "paid", :ref, :dt, :tbt, :total, 0, :atype, :note, 1)'
        )->execute([':ref' => $ref, ':dt' => $dt, ':tbt' => $tot, ':total' => $tot, ':atype' => $atype, ':note' => $note]);
        $adjId = (int) $db->lastInsertId();
        foreach ($items as [$pIdx, $q]) {
            $pm = $prodMap[$pIdx];
            $insAdjLine->execute([':tx' => $adjId, ':pid' => $pm['pid'], ':vid' => $pm['vid'], ':qty' => $q, ':up' => $pm['pp']]);
            StockService::consumeFifoLines($db, $businessId, $locationId, $pm['vid'], (float) $q, 'quantity_adjusted');
            StockService::adjustLocationStock($db, $pm['pid'], $pm['vid'], $locationId, -(float) $q, true);
        }
    }

    // 7. Seed ALL 30 DAYS of November Sales (2026-11-01 to 2026-11-30) — 4 to 5 sales EVERY day = 135 Invoices!
    $basketPool = [
        [[0, 2], [2, 1], [4, 2], [10, 3]],
        [[0, 5], [1, 8], [5, 4], [23, 5]], // wholesale-friendly
        [[6, 1], [7, 2], [11, 2], [13, 1]],
        [[8, 6], [16, 2], [20, 2]],
        [[2, 3], [3, 1], [5, 5], [23, 4]],
        [[10, 4], [12, 2], [14, 2], [21, 4]],
        [[16, 3], [17, 1], [18, 2], [19, 1]],
        [[1, 5], [4, 4], [9, 1], [15, 1]],
        [[0, 3], [6, 2], [8, 5], [22, 2]],
        [[3, 2], [7, 3], [12, 3], [20, 3]],
    ];
    $payMethods = ['cash', 'cash', 'cash', 'custom_pay_1', 'card', 'bank_transfer'];
    $shipStatuses = ['delivered', 'delivered', 'shipped', 'packed'];

    $novSaleCount = 0;
    $sampleSalesForReturn = [];
    for ($day = 1; $day <= 30; $day++) {
        $dateStr = sprintf('2026-11-%02d', $day);
        // Friday/Saturday/busy market days get 5 sales, regular days 4 sales
        $dow = (int) date('N', strtotime($dateStr)); // 5=Fri, 6=Sat, 4=Thu
        $salesToday = in_array($dow, [4, 5, 6], true) || $day % 7 === 0 ? 5 : 4;

        $times = ['09:50:00', '12:20:00', '15:40:00', '18:35:00', '20:45:00'];
        for ($s = 0; $s < $salesToday; $s++) {
            $novSaleCount++;
            $basket = $basketPool[($day * 3 + $s * 2) % count($basketPool)];
            $isPos  = !($s === 1 && ($day + $s) % 2 === 1); // mix of POS & Direct wholesale sales
            $custId = $isPos
                ? (($s % 2 === 0) ? $customerIds[0] : $customerIds[($day + $s) % count($customerIds)])
                : $customerIds[1 + (($day + $s) % (count($customerIds) - 1))];

            $itemsPayload = [];
            $estTotal = 0.0;
            foreach ($basket as [$pIdx, $q]) {
                $pm = $prodMap[$pIdx % $nProd];
                $itemsPayload[] = [
                    'product_id'                 => $pm['pid'],
                    'variation_id'               => $pm['vid'],
                    'quantity'                   => $q,
                    'unit_price_before_discount' => $pm['sp'],
                    'unit_price'                 => $pm['sp'],
                    'tax_id'                     => $pm['tax_id'],
                ];
                $estTotal += $q * $pm['sp_inc'];
            }

            $discAmt = ($novSaleCount % 5 === 0) ? 15.0 : 0.0;
            $shipChg = !$isPos ? 40.0 : 0.0;
            $netEst  = max(0.0, $estTotal - $discAmt + $shipChg);

            $payMode = 'paid';
            if ($novSaleCount % 13 === 0) $payMode = 'due';
            elseif ($novSaleCount % 7 === 0) $payMode = 'partial';

            $paidAmt  = $payMode === 'paid' ? $netEst : ($payMode === 'partial' ? round($netEst * 0.6, 2) : 0.0);
            $method   = $payMethods[($day + $s) % count($payMethods)];
            $txDt     = "{$dateStr} {$times[$s]}";
            $invNo    = sprintf('NOV-%04d', $novSaleCount);

            $payload = [
                'location_id'      => $locationId,
                'contact_id'       => $custId,
                'status'           => 'final',
                'invoice_no'       => $invNo,
                'transaction_date' => $txDt,
                'items'            => $itemsPayload,
                'discount_type'    => 'fixed',
                'discount_amount'  => $discAmt,
                'shipping_charges' => $shipChg,
                'paid_amount'      => $paidAmt,
                'payment_method'   => $method,
                'paid_on'          => $txDt,
                'save_mode'        => $payMode,
            ];
            if (!$isPos) {
                $payload['shipping_status']  = $shipStatuses[$novSaleCount % count($shipStatuses)];
                $payload['delivered_to']     = 'সুনামগঞ্জ সদর ডেলিভারি';
                $payload['shipping_details'] = 'ভ্যান/কুরিয়ার ডেলিভারি';
            }

            $res = SalesService::createOrUpdateSale($db, $authUser, $payload, $isPos, null);
            if ($day === 12 || $day === 24) {
                $sampleSalesForReturn[] = ['id' => $res['id'], 'cid' => $custId, 'dt' => $txDt];
            }
        }
    }

    // 8. 2 November Quotations + 2 Drafts + 2 Sell Returns
    SalesService::createOrUpdateSale($db, $authUser, [
        'location_id' => $locationId, 'contact_id' => $customerIds[2] ?? 1, 'status' => 'quotation',
        'invoice_no' => 'QT-NOV26-0001', 'transaction_date' => '2026-11-18 12:15:00',
        'items' => [
            ['product_id' => $prodMap[0]['pid'], 'variation_id' => $prodMap[0]['vid'], 'quantity' => 10, 'unit_price' => $prodMap[0]['sp']],
            ['product_id' => $prodMap[2]['pid'], 'variation_id' => $prodMap[2]['vid'], 'quantity' => 5,  'unit_price' => $prodMap[2]['sp']],
        ],
        'additional_notes' => 'নভেম্বর কোটেশন — হোটেল সাপ্লাই',
    ], false, null);

    SalesService::createOrUpdateSale($db, $authUser, [
        'location_id' => $locationId, 'contact_id' => $customerIds[4] ?? 1, 'status' => 'draft',
        'invoice_no' => 'DR-NOV26-0001', 'transaction_date' => '2026-11-25 16:40:00',
        'items' => [
            ['product_id' => $prodMap[16]['pid'], 'variation_id' => $prodMap[16]['vid'], 'quantity' => 6, 'unit_price' => $prodMap[16]['sp'], 'tax_id' => $prodMap[16]['tax_id']],
        ],
        'additional_notes' => 'নভেম্বর ড্রাফট বিল',
    ], false, null);

    foreach (array_slice($sampleSalesForReturn, 0, 2) as $rIdx => $srParent) {
        $retPm = $prodMap[$rIdx === 0 ? 11 : 17];
        $retAmt = $retPm['sp_inc'];
        $retDt  = $rIdx === 0 ? '2026-11-13 17:10:00' : '2026-11-25 15:20:00';
        $retRef = sprintf('CN-NOV26-%04d', $rIdx + 1);
        $db->prepare(
            'INSERT INTO transactions (
                business_id, location_id, type, status, payment_status, contact_id,
                invoice_no, ref_no, return_parent_id, transaction_date,
                total_before_tax, final_total, additional_notes, created_by
             ) VALUES (1, 1, "sell_return", "final", "paid", :cid, :inv, :ref, :parent, :dt, :tbt, :total, "নভেম্বর বিক্রয় ফেরত", 1)'
        )->execute([
            ':cid' => $srParent['cid'], ':inv' => $retRef, ':ref' => $retRef,
            ':parent' => $srParent['id'], ':dt' => $retDt, ':tbt' => $retAmt, ':total' => $retAmt,
        ]);
        $srId = (int) $db->lastInsertId();
        $insPay->execute([
            ':biz' => $businessId, ':tx' => $srId, ':cid' => $srParent['cid'],
            ':amt' => $retAmt, ':method' => 'cash', ':ref' => sprintf('SR-NOV26-%04d', $rIdx + 1),
            ':paid_on' => $retDt, ':note' => 'নভেম্বর সেল রিটার্ন ক্যাশ ফেরত',
        ]);
    }

    // 9. 18 November Expenses across 2026-11-01 to 2026-11-30
    $novExpenses = [
        ['2026-11-01 10:15:00', 0, 'নভেম্বর মাসের দোকান ভাড়া',           12000.00, 12000.00, 'bank_transfer'],
        ['2026-11-03 18:10:00', 3, 'স্টাফ চা-নাশতা বিল',                 260.00,   260.00,   'cash'],
        ['2026-11-05 11:30:00', 1, 'দোকানের প্রিপেইড বিদ্যুৎ মিটার',     2200.00,  2200.00,  'custom_pay_1'],
        ['2026-11-06 16:20:00', 2, 'সিলেট ট্রাক থেকে মাল আনলোড লেবার',   950.00,   950.00,   'cash'],
        ['2026-11-08 19:00:00', 3, 'দোকান পরিষ্কার ও নাশতা খরচ',         340.00,   340.00,   'cash'],
        ['2026-11-10 12:40:00', 1, 'ইন্টারনেট ওয়াইফাই বিল (নভেম্বর)',    1000.00,  1000.00,  'custom_pay_1'],
        ['2026-11-12 15:15:00', 2, 'ভ্যান ভাড়া ও বাজার ডেলিভারি',        720.00,   720.00,   'cash'],
        ['2026-11-15 18:45:00', 3, 'মিড-মান্থ স্টাফ আপ্যায়ন',             420.00,   420.00,   'cash'],
        ['2026-11-18 14:30:00', 2, 'হোলসেল কার্টুন পরিবহন খরচ',         680.00,   680.00,   'cash'],
        ['2026-11-20 17:50:00', 3, 'পলিথিন ব্যাগ ও স্ট্যাপলার ক্রয়',      490.00,   490.00,   'cash'],
        ['2026-11-22 13:20:00', 1, 'বিদ্যুৎ অতিরিক্ত রিচার্জ',            1200.00,  1200.00,  'custom_pay_1'],
        ['2026-11-25 16:40:00', 2, 'ভ্যান ও লেবার চার্জ',                580.00,   350.00,   'cash'],
        ['2026-11-28 19:15:00', 3, 'POS রোল ও স্টাফ নাশতা',              460.00,   460.00,   'cash'],
        ['2026-11-30 20:00:00', 0, 'সেলসম্যান ও হেল্পার মাসিক বেতন',      14000.00, 14000.00, 'bank_transfer'],
    ];
    $insExpTx = $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, ref_no, transaction_date,
            total_before_tax, final_total, expense_category_id, additional_notes, created_by
         ) VALUES (1, 1, "expense", "final", :pstatus, :ref, :dt, :tbt, :final, :ecid, :note, 1)'
    );
    $insExpLine = $db->prepare('INSERT INTO expense_lines (transaction_id, expense_category_id, note, amount) VALUES (:tx, :ecid, :note, :amt)');
    foreach ($novExpenses as $eIdx => [$dt, $cIdx, $note, $amt, $paidAmt, $method]) {
        $ecid = $expCatIds[$cIdx % count($expCatIds)] ?? null;
        $pStatus = $paidAmt >= $amt ? 'paid' : ($paidAmt > 0 ? 'partial' : 'due');
        $insExpTx->execute([
            ':pstatus' => $pStatus, ':ref' => sprintf('EP-NOV26-%04d', $eIdx + 1),
            ':dt' => $dt, ':tbt' => $amt, ':final' => $amt, ':ecid' => $ecid, ':note' => $note,
        ]);
        $eTxId = (int) $db->lastInsertId();
        $insExpLine->execute([':tx' => $eTxId, ':ecid' => $ecid, ':note' => $note, ':amt' => $amt]);
        if ($paidAmt > 0) {
            $insPay->execute([
                ':biz' => $businessId, ':tx' => $eTxId, ':cid' => null,
                ':amt' => $paidAmt, ':method' => $method, ':ref' => sprintf('EPAY-N%04d', $eIdx + 1),
                ':paid_on' => $dt, ':note' => $note,
            ]);
        }
    }

    // 10. Historical November Closed Cash Registers (10 sample shift closings)
    for ($d = 2; $d <= 29; $d += 3) {
        $dStr = sprintf('2026-11-%02d', $d);
        $db->prepare(
            'INSERT INTO cash_registers (business_id, location_id, user_id, status, closing_amount, closed_at, closing_note, created_at)
             VALUES (1, 1, 1, "close", :camt, :cat, "নভেম্বর দৈনিক ক্যাশ ক্লোজিং", :crt)'
        )->execute([
            ':camt' => rand(14000, 29500),
            ':cat'  => "{$dStr} 22:15:00",
            ':crt'  => "{$dStr} 09:00:00",
        ]);
    }

    // 11. Restore previously open Dec 15 cash register
    if (!empty($openRegIds)) {
        $in = implode(',', $openRegIds);
        $db->exec("UPDATE cash_registers SET status = 'open' WHERE id IN ({$in})");
    }

    // 12. Verify stock parity across all November + December transactions
    $repair = StockService::recalculateStockForBusiness($db, $businessId);

    return [
        'nov_purchases' => $purNum,
        'nov_sales'     => $novSaleCount,
        'nov_expenses'  => count($novExpenses),
        'repaired'      => $repair['repaired'],
    ];
});

fwrite(STDOUT, "November 2026 demo seed completed successfully!\n");
fwrite(STDOUT, json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n");

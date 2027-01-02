<?php

declare(strict_types=1);

$serverDir = dirname(__DIR__);

require_once $serverDir . '/core/Config.php';
require_once $serverDir . '/core/Database.php';
require_once $serverDir . '/core/Response.php';
require_once $serverDir . '/core/Models/User.php';
require_once $serverDir . '/core/Services/StockService.php';
require_once $serverDir . '/core/Services/BusinessRules.php';
require_once $serverDir . '/core/Services/SalesService.php';

Config::load();
$pdo = Database::connection();

// Guard against duplicate seeding for Dec 16-18, 2026
$existingCount = (int) $pdo->query(
    "SELECT COUNT(*) FROM transactions WHERE ref_no LIKE 'PO-DEC1618-%' OR invoice_no LIKE 'INV-DEC1618-%'"
)->fetchColumn();

if ($existingCount > 0) {
    fwrite(STDOUT, "Dec 16-18, 2026 demo data already exists ({$existingCount} rows). Skipping.\n");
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
    // Load existing catalog & contacts
    $suppliers = $db->query("SELECT id FROM contacts WHERE business_id = {$businessId} AND type IN ('supplier','both') ORDER BY id ASC")->fetchAll(PDO::FETCH_COLUMN);
    $customers = $db->query("SELECT id FROM contacts WHERE business_id = {$businessId} AND type IN ('customer','both') ORDER BY id ASC")->fetchAll(PDO::FETCH_COLUMN);
    $expCats   = $db->query("SELECT id FROM expense_categories WHERE business_id = {$businessId} ORDER BY id ASC")->fetchAll(PDO::FETCH_COLUMN);

    $variations = $db->query(
        "SELECT v.id AS variation_id, v.product_id, v.default_purchase_price, v.sell_price_inc_tax, p.name
         FROM variations v
         INNER JOIN products p ON p.id = v.product_id
         WHERE p.business_id = {$businessId}
         ORDER BY v.id ASC"
    )->fetchAll(PDO::FETCH_ASSOC);

    if (empty($suppliers) || empty($customers) || empty($variations)) {
        throw new RuntimeException('Base catalog/contacts missing. Run seed_demo_15days.php first.');
    }

    $days = ['2026-12-16', '2026-12-17', '2026-12-18'];
    $counts = [
        'purchases'  => 0,
        'sales'      => 0,
        'expenses'   => 0,
        'drafts'     => 0,
        'quotations' => 0,
    ];

    $poStmt = $db->prepare(
        "INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, contact_id,
            ref_no, transaction_date, total_before_tax, tax_amount, final_total,
            created_by, created_at
        ) VALUES (
            :biz, :loc, 'purchase', 'received', :pstat, :cid,
            :ref, :tdate1, :tot1, 0, :tot2,
            :uid, :tdate2
        )"
    );
    $poLineStmt = $db->prepare(
        "INSERT INTO purchase_lines (
            transaction_id, product_id, variation_id, quantity, purchase_price, purchase_price_inc_tax
        ) VALUES (:tid, :pid, :vid, :qty, :price1, :price2)"
    );
    $payStmt = $db->prepare(
        "INSERT INTO transaction_payments (
            transaction_id, business_id, amount, method, paid_on, created_by, payment_ref_no
        ) VALUES (:tid, :biz, :amt, :method, :paid_on, :uid, :pref)"
    );
    $expStmt = $db->prepare(
        "INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, expense_category_id,
            ref_no, transaction_date, total_before_tax, tax_amount, final_total,
            additional_notes, created_by, created_at
        ) VALUES (
            :biz, :loc, 'expense', 'final', 'paid', :ecid,
            :ref, :tdate1, :amt1, 0, :amt2,
            :note, :uid, :tdate2
        )"
    );

    $saleStmt = $db->prepare(
        "INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, contact_id,
            invoice_no, transaction_date, total_before_tax, tax_amount, final_total,
            is_direct_sale, created_by, created_at
        ) VALUES (
            :biz, :loc, 'sell', :status, :pstat, :cid,
            :inv, :tdate1, :tot1, 0, :tot2,
            1, :uid, :tdate2
        )"
    );
    $saleLineStmt = $db->prepare(
        "INSERT INTO transaction_sell_lines (
            transaction_id, product_id, variation_id, quantity,
            unit_price_before_discount, unit_price, unit_price_inc_tax
        ) VALUES (:tid, :pid, :vid, :qty, :up1, :up2, :up3)"
    );
    $decStockStmt = $db->prepare(
        "UPDATE variation_location_details
         SET qty_available = GREATEST(0, qty_available - :qty)
         WHERE variation_id = :vid AND location_id = :loc"
    );
    $poSeq = 1;
    $saleSeq = 1;
    $expSeq = 1;

    foreach ($days as $dayIdx => $date) {
        // 1. Purchases (2 per day)
        for ($p = 0; $p < 2; $p++) {
            $supId = (int) $suppliers[($dayIdx * 2 + $p) % count($suppliers)];
            $var = $variations[($dayIdx * 3 + $p) % count($variations)];
            $qty = 15 + ($p * 5);
            $unitCost = (float) $var['default_purchase_price'];
            $total = round($qty * $unitCost, 2);
            $ref = sprintf('PO-DEC1618-%03d', $poSeq++);
            $tdate = "{$date} 10:" . str_pad((string) (15 + $p * 20), 2, '0', STR_PAD_LEFT) . ':00';

            $poStmt->execute([
                ':biz'    => $businessId,
                ':loc'    => $locationId,
                ':pstat'  => 'paid',
                ':cid'    => $supId,
                ':ref'    => $ref,
                ':tdate1' => $tdate,
                ':tot1'   => $total,
                ':tot2'   => $total,
                ':uid'    => (int) $authUser['id'],
                ':tdate2' => $tdate,
            ]);
            $poId = (int) $db->lastInsertId();

            $poLineStmt->execute([
                ':tid'    => $poId,
                ':pid'    => (int) $var['product_id'],
                ':vid'    => (int) $var['variation_id'],
                ':qty'    => $qty,
                ':price1' => $unitCost,
                ':price2' => $unitCost,
            ]);

            $db->prepare(
                "UPDATE variation_location_details
                 SET qty_available = qty_available + :qty
                 WHERE variation_id = :vid AND location_id = :loc"
            )->execute([':qty' => (float) $qty, ':vid' => (int) $var['variation_id'], ':loc' => $locationId]);

            $payStmt->execute([
                ':tid'     => $poId,
                ':biz'     => $businessId,
                ':amt'     => $total,
                ':method'  => 'cash',
                ':paid_on' => $tdate,
                ':uid'     => (int) $authUser['id'],
                ':pref'    => 'PAY-' . $ref,
            ]);
            $counts['purchases']++;
        }

        // 2. Sales (4 per day)
        for ($s = 0; $s < 4; $s++) {
            $custId = (int) $customers[($dayIdx * 4 + $s) % count($customers)];
            $var = $variations[($dayIdx * 4 + $s + 2) % count($variations)];
            $qty = 2 + ($s % 3);
            $unitPrice = (float) $var['sell_price_inc_tax'];
            $total = round($qty * $unitPrice, 2);
            $invNo = sprintf('INV-DEC1618-%03d', $saleSeq++);
            $tdate = "{$date} " . str_pad((string) (11 + $s * 2), 2, '0', STR_PAD_LEFT) . ':30:00';

            $saleStmt->execute([
                ':biz'    => $businessId,
                ':loc'    => $locationId,
                ':status' => 'final',
                ':pstat'  => 'paid',
                ':cid'    => $custId,
                ':inv'    => $invNo,
                ':tdate1' => $tdate,
                ':tot1'   => $total,
                ':tot2'   => $total,
                ':uid'    => (int) $authUser['id'],
                ':tdate2' => $tdate,
            ]);
            $saleId = (int) $db->lastInsertId();

            $saleLineStmt->execute([
                ':tid' => $saleId,
                ':pid' => (int) $var['product_id'],
                ':vid' => (int) $var['variation_id'],
                ':qty' => $qty,
                ':up1' => $unitPrice,
                ':up2' => $unitPrice,
                ':up3' => $unitPrice,
            ]);

            $decStockStmt->execute([
                ':qty' => (float) $qty,
                ':vid' => (int) $var['variation_id'],
                ':loc' => $locationId,
            ]);

            $payStmt->execute([
                ':tid'     => $saleId,
                ':biz'     => $businessId,
                ':amt'     => $total,
                ':method'  => $s % 2 === 0 ? 'cash' : 'bkash',
                ':paid_on' => $tdate,
                ':uid'     => (int) $authUser['id'],
                ':pref'    => 'PAY-' . $invNo,
            ]);

            $counts['sales']++;
        }

        // 3. Expenses (2 per day)
        if (!empty($expCats)) {
            for ($e = 0; $e < 2; $e++) {
                $ecId = (int) $expCats[($dayIdx + $e) % count($expCats)];
                $amt = 450.00 + ($dayIdx * 150) + ($e * 200);
                $ref = sprintf('EXP-DEC1618-%03d', $expSeq++);
                $tdate = "{$date} 17:" . str_pad((string) (10 + $e * 25), 2, '0', STR_PAD_LEFT) . ':00';

                $expStmt->execute([
                    ':biz'    => $businessId,
                    ':loc'    => $locationId,
                    ':ecid'   => $ecId,
                    ':ref'    => $ref,
                    ':tdate1' => $tdate,
                    ':amt1'   => $amt,
                    ':amt2'   => $amt,
                    ':note'   => "Daily shop expense ({$date})",
                    ':uid'    => (int) $authUser['id'],
                    ':tdate2' => $tdate,
                ]);
                $expId = (int) $db->lastInsertId();

                $payStmt->execute([
                    ':tid'     => $expId,
                    ':biz'     => $businessId,
                    ':amt'     => $amt,
                    ':method'  => 'cash',
                    ':paid_on' => $tdate,
                    ':uid'     => (int) $authUser['id'],
                    ':pref'    => 'PAY-' . $ref,
                ]);
                $counts['expenses']++;
            }
        }

        // 4. One Draft and One Quotation per day
        $draftVar = $variations[($dayIdx + 5) % count($variations)];
        $draftPrice = (float) $draftVar['sell_price_inc_tax'];
        $draftTotal = round(3 * $draftPrice, 2);
        $draftDate = "{$date} 15:00:00";
        $saleStmt->execute([
            ':biz'    => $businessId,
            ':loc'    => $locationId,
            ':status' => 'draft',
            ':pstat'  => 'due',
            ':cid'    => (int) $customers[$dayIdx % count($customers)],
            ':inv'    => sprintf('DRF-DEC1618-%03d', $dayIdx + 1),
            ':tdate1' => $draftDate,
            ':tot1'   => $draftTotal,
            ':tot2'   => $draftTotal,
            ':uid'    => (int) $authUser['id'],
            ':tdate2' => $draftDate,
        ]);
        $draftId = (int) $db->lastInsertId();
        $saleLineStmt->execute([
            ':tid' => $draftId,
            ':pid' => (int) $draftVar['product_id'],
            ':vid' => (int) $draftVar['variation_id'],
            ':qty' => 3,
            ':up1' => $draftPrice,
            ':up2' => $draftPrice,
            ':up3' => $draftPrice,
        ]);
        $counts['drafts']++;

        $quotVar = $variations[($dayIdx + 8) % count($variations)];
        $quotPrice = (float) $quotVar['sell_price_inc_tax'];
        $quotTotal = round(4 * $quotPrice, 2);
        $quotDate = "{$date} 16:00:00";
        $saleStmt->execute([
            ':biz'    => $businessId,
            ':loc'    => $locationId,
            ':status' => 'quotation',
            ':pstat'  => 'due',
            ':cid'    => (int) $customers[($dayIdx + 1) % count($customers)],
            ':inv'    => sprintf('QT-DEC1618-%03d', $dayIdx + 1),
            ':tdate1' => $quotDate,
            ':tot1'   => $quotTotal,
            ':tot2'   => $quotTotal,
            ':uid'    => (int) $authUser['id'],
            ':tdate2' => $quotDate,
        ]);
        $quotId = (int) $db->lastInsertId();
        $saleLineStmt->execute([
            ':tid' => $quotId,
            ':pid' => (int) $quotVar['product_id'],
            ':vid' => (int) $quotVar['variation_id'],
            ':qty' => 4,
            ':up1' => $quotPrice,
            ':up2' => $quotPrice,
            ':up3' => $quotPrice,
        ]);
        $counts['quotations']++;
    }

    return $counts;
});

fwrite(STDOUT, "Dec 16-18, 2026 demo seed completed successfully!\n");
fwrite(STDOUT, json_encode($summary, JSON_PRETTY_PRINT) . "\n");

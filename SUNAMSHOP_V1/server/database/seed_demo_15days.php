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

// Guard: avoid accidental double-seeding
$existingProducts = (int) $pdo->query('SELECT COUNT(*) FROM products')->fetchColumn();
if ($existingProducts > 0) {
    fwrite(STDOUT, "Database already has {$existingProducts} products. Skipping seed to avoid duplicates.\n");
    exit(0);
}

$authUser = UserModel::findById(1);
if (!$authUser) {
    fwrite(STDERR, "Admin user #1 not found.\n");
    exit(1);
}
$authUser['permissions'] = ['*'];

$businessId = 1;
$locationId = 1; // BL0001 সুনামশপ

$summary = Database::transaction(function (PDO $db) use ($businessId, $locationId, $authUser): array {
    // 1. Update business start date to 2026-12-01
    $db->prepare('UPDATE businesses SET start_date = "2026-12-01" WHERE id = :biz')
       ->execute([':biz' => $businessId]);

    // 2. Units (id=1 Pieces already exists)
    $units = [
        ['Kilogram', 'Kg', 1],
        ['Liter', 'L', 1],
        ['Box', 'Box', 0],
        ['Dozen', 'Dz', 0],
        ['Pack', 'Pack', 0],
    ];
    $unitIds = ['pc' => 1];
    $uStmt = $db->prepare('INSERT INTO units (business_id, actual_name, short_name, allow_decimal) VALUES (:biz, :an, :sn, :dec)');
    foreach ($units as [$an, $sn, $dec]) {
        $uStmt->execute([':biz' => $businessId, ':an' => $an, ':sn' => $sn, ':dec' => $dec]);
        $unitIds[strtolower($sn)] = (int) $db->lastInsertId();
    }

    // 3. Categories
    $catsData = [
        ['চাল, ডাল ও মুদি (Grocery)', 'GRC', 'নিত্যপ্রয়োজনীয় খাদ্য ও মুদি সামগ্রী'],
        ['তেল, দুগ্ধ ও পানীয় (Dairy & Beverage)', 'BEV', 'ভোজ্যতেল, দুধ, চা ও কোমল পানীয়'],
        ['ব্যক্তিগত যত্ন ও প্রসাধনী (Personal Care)', 'CARE', 'সাবান, শ্যাম্পু, টুথপেস্ট ও হাইজিন'],
        ['ইলেকট্রনিক্স ও এক্সেসরিজ (Electronics)', 'ELEC', 'এলইডি বাল্ব, কেবল, ব্যাটারি ও ছোট যন্ত্রাংশ'],
        ['স্টেশনারি ও গৃহস্থালী (Stationery & Home)', 'STAT', 'খাতা, কলম, কয়েল ও ঘরোয়া পণ্য'],
    ];
    $catIds = [];
    $cStmt = $db->prepare('INSERT INTO categories (business_id, name, short_code, category_type, description) VALUES (:biz, :n, :code, "product", :d)');
    foreach ($catsData as $idx => [$name, $code, $desc]) {
        $cStmt->execute([':biz' => $businessId, ':n' => $name, ':code' => $code, ':d' => $desc]);
        $catIds[$idx] = (int) $db->lastInsertId();
    }

    // 4. Brands
    $brandsData = ['Fresh', 'Pran', 'ACI', 'Square', 'Walton', 'Unilever'];
    $brandIds = [];
    $bStmt = $db->prepare('INSERT INTO brands (business_id, name, description) VALUES (:biz, :n, :d)');
    foreach ($brandsData as $bName) {
        $bStmt->execute([':biz' => $businessId, ':n' => $bName, ':d' => "{$bName} Official Products"]);
        $brandIds[$bName] = (int) $db->lastInsertId();
    }

    // 5. Tax Rates & Selling Price Groups & Warranties
    $db->prepare('INSERT INTO tax_rates (business_id, name, amount) VALUES (:biz1, "VAT 5%", 5.0000), (:biz2, "VAT 7.5%", 7.5000)')
       ->execute([':biz1' => $businessId, ':biz2' => $businessId]);
    $vat5Id = (int) $db->query('SELECT id FROM tax_rates WHERE name = "VAT 5%" LIMIT 1')->fetchColumn();

    $db->prepare('INSERT INTO selling_price_groups (business_id, name, description) VALUES (:biz, "হোলসেল মূল্য (Wholesale)", "পাইকারি ক্রেতাদের জন্য নির্ধারিত রেট")')
       ->execute([':biz' => $businessId]);
    $spgWholesaleId = (int) $db->lastInsertId();

    $db->prepare('INSERT INTO warranties (business_id, name, description, duration, duration_type) VALUES (:biz1, "6 Months Warranty", "অফিসিয়াল রিপ্লেসমেন্ট ওয়ারেন্টি", 6, "months"), (:biz2, "1 Year Official Warranty", "১ বছরের ব্র্যান্ড ওয়ারেন্টি", 1, "years")')
       ->execute([':biz1' => $businessId, ':biz2' => $businessId]);
    $warranty1YId = (int) $db->lastInsertId();

    // 6. Customer Groups
    $db->prepare('INSERT INTO customer_groups (business_id, name, amount, price_calculation_type) VALUES (:biz1, "রেগুলার ভিআইপি মেম্বার", -3.00, "percentage"), (:biz2, "হোলসেল দোকানদার", -5.00, "percentage")')
       ->execute([':biz1' => $businessId, ':biz2' => $businessId]);
    $cgVipId       = (int) $db->query('SELECT id FROM customer_groups WHERE name = "রেগুলার ভিআইপি মেম্বার" LIMIT 1')->fetchColumn();
    $cgWholesaleId = (int) $db->query('SELECT id FROM customer_groups WHERE name = "হোলসেল দোকানদার" LIMIT 1')->fetchColumn();

    // 7. Expense Categories
    $expCats = [
        ['দোকান ভাড়া ও ইউটিলিটি', 'EXP-RENT'],
        ['বিদ্যুৎ ও ইন্টারনেট বিল', 'EXP-UTIL'],
        ['পরিবহন ও লেবার খরচ', 'EXP-TRANS'],
        ['স্টাফ নাশতা ও আপ্যায়ন', 'EXP-FOOD'],
    ];
    $expCatIds = [];
    $ecStmt = $db->prepare('INSERT INTO expense_categories (business_id, name, code) VALUES (:biz, :n, :c)');
    foreach ($expCats as $i => [$n, $c]) {
        $ecStmt->execute([':biz' => $businessId, ':n' => $n, ':c' => $c]);
        $expCatIds[$i] = (int) $db->lastInsertId();
    }

    // 8. Contacts (6 Suppliers + 12 Customers; id=1 Walk-In Customer already exists)
    $conStmt = $db->prepare(
        'INSERT INTO contacts (
            business_id, type, contact_id, supplier_business_name, first_name, name,
            mobile, address_line_1, city, customer_group_id, credit_limit, created_by, created_at
         ) VALUES (
            :biz, :type, :cid, :sbn, :fn, :name,
            :mob, :addr, :city, :cgid, :climit, :uid, :cat
         )'
    );

    $suppliersInput = [
        ['CO0002', 'মেসার্স আল-আমিন ট্রেডার্স', 'আল-আমিন হোসেন', '01711223344', 'পুরাতন বাসস্ট্যান্ড, সুনামগঞ্জ'],
        ['CO0003', 'পদ্মা কনজিউমার ডিস্ট্রিবিউশন', 'কামাল উদ্দিন', '01712334455', 'কদমতলী, সিলেট'],
        ['CO0004', 'প্রাণ-আরএফএল ডিপো (সুনামগঞ্জ)', 'সোহেল রানা', '01819445566', 'ওয়েজখালী, সুনামগঞ্জ'],
        ['CO0005', 'হক ইলেকট্রনিক্স হোলসেল', 'আরিফুল হক', '01911556677', 'জিন্দাবাজার, সিলেট'],
        ['CO0006', 'সুরমা স্টেশনারি ও পেপার', 'নজরুল ইসলাম', '01611667788', 'ট্রাফিক পয়েন্ট, সুনামগঞ্জ'],
        ['CO0007', 'স্কয়ার ও ইউনিলিভার এজেন্সি', 'মোস্তফা কামাল', '01755778899', 'হাসাননগর, সুনামগঞ্জ'],
    ];
    $supplierIds = [];
    foreach ($suppliersInput as $s) {
        $conStmt->execute([
            ':biz' => $businessId, ':type' => 'supplier', ':cid' => $s[0], ':sbn' => $s[1],
            ':fn' => $s[2], ':name' => $s[2], ':mob' => $s[3], ':addr' => $s[4],
            ':city' => 'সুনামগঞ্জ', ':cgid' => null, ':climit' => null, ':uid' => 1,
            ':cat' => '2026-12-01 08:30:00',
        ]);
        $supplierIds[] = (int) $db->lastInsertId();
    }

    $customersInput = [
        ['CO0008', 'হাজী করিম স্টোর', '01720112233', 'মঙ্গলকাটা বাজার', $cgWholesaleId, 50000],
        ['CO0009', 'তানভীর আহমেদ', '01811223344', 'সদর হাসপাতাল রোড', $cgVipId, 15000],
        ['CO0010', 'মদিনা হোটেল ও রেস্টুরেন্ট', '01912334455', 'বড়পাড়া, সুনামগঞ্জ', $cgWholesaleId, 40000],
        ['CO0011', 'রিফাত হোসেন', '01733445566', 'জগন্নাথপুর রোড', null, 10000],
        ['CO0012', 'নুসরাত জাহান', '01644556677', 'শান্তিবাগ আবাসিক', $cgVipId, 12000],
        ['CO0013', 'সবুজ এন্টারপ্রাইজ', '01755667788', 'হালুয়ারঘাট', $cgWholesaleId, 60000],
        ['CO0014', 'সাকিবুল ইসলাম', '01866778899', 'নতুন পাড়া', null, 8000],
        ['CO0015', 'ফাতিমা বেগম', '01977889900', 'কলেজ রোড', $cgVipId, 10000],
        ['CO0016', 'কামরুল হাসান', '01788990011', 'তেঘরিয়া, সুনামগঞ্জ', null, 10000],
        ['CO0017', 'আরিফ ভ্যারাইটিজ স্টোর', '01799001122', 'মঙ্গলকাটা পশ্চিম বাজার', $cgWholesaleId, 35000],
        ['CO0018', 'জাকির হোসেন', '01822334455', 'হাসন নগর', null, 10000],
        ['CO0019', 'মাহমুদ হাসান', '01744556677', 'জামতলা, সুনামগঞ্জ', $cgVipId, 15000],
    ];
    $customerIds = [1]; // include Walk-In Customer
    foreach ($customersInput as $i => $c) {
        $conStmt->execute([
            ':biz' => $businessId, ':type' => 'customer', ':cid' => $c[0], ':sbn' => null,
            ':fn' => $c[1], ':name' => $c[1], ':mob' => $c[2], ':addr' => $c[3],
            ':city' => 'সুনামগঞ্জ', ':cgid' => $c[4], ':climit' => $c[5], ':uid' => 1,
            ':cat' => sprintf('2026-12-%02d 09:15:00', min(12, 1 + $i)),
        ]);
        $customerIds[] = (int) $db->lastInsertId();
    }

    // 9. 24 Realistic Retail Products + Variations + Wholesale Prices
    // [sku, name, catIdx, brandName, unitKey, alertQty, purchasePrice, sellPrice, taxId, warrantyId]
    $productsSpec = [
        ['SS-1001', 'মিনিকেট চাল (৫ কেজি বস্তা)',         0, 'Fresh',    'pack', 8,   340.00,  395.00, null, null],
        ['SS-1002', 'নাজিরশাইল চাল (১ কেজি)',            0, 'Fresh',    'kg',   15,   74.00,   88.00, null, null],
        ['SS-1003', 'ফ্রেশ সয়াবিন তেল ২ লিটার',           1, 'Fresh',    'pc',   10,  325.00,  365.00, null, null],
        ['SS-1004', 'ফ্রেশ সয়াবিন তেল ৫ লিটার',           1, 'Fresh',    'pc',   6,   815.00,  890.00, null, null],
        ['SS-1005', 'এসিআই পিওর লবণ ১ কেজি',              0, 'ACI',      'pack', 12,   32.00,   42.00, null, null],
        ['SS-1006', 'মসুর ডাল দেশি (১ কেজি)',             0, 'Fresh',    'kg',   10,  118.00,  138.00, null, null],
        ['SS-1007', 'প্রাণ গুঁড়া দুধ ৫০০ গ্রাম',           1, 'Pran',     'pack', 8,   375.00,  430.00, null, null],
        ['SS-1008', 'ইস্পাহানি মির্জাপুর চা ৪০০ গ্রাম',    1, 'Fresh',    'pack', 8,   185.00,  220.00, null, null],
        ['SS-1009', 'প্রাণ ফ্রুটো ম্যাঙ্গো জুস ২৫০ মি.লি.',1, 'Pran',     'pc',   20,   21.00,   28.00, null, null],
        ['SS-1010', 'আড়ং খাঁটি ঘি ২০০ গ্রাম',             1, 'Square',   'pc',   5,   310.00,  360.00, null, null],
        ['SS-1011', 'লাক্স বিউটি সোপ ১০০ গ্রাম',           2, 'Unilever', 'pc',   15,   42.00,   55.00, null, null],
        ['SS-1012', 'সানসিল্ক শ্যাম্পু ১৮০ মি.লি.',          2, 'Unilever', 'pc',   8,   175.00,  215.00, null, null],
        ['SS-1013', 'সার্ফ এক্সেল ডিটারজেন্ট ৫০০ গ্রাম',  2, 'Unilever', 'pack', 10,  105.00,  130.00, null, null],
        ['SS-1014', 'ডেটল লিকুইড হ্যান্ডওয়াশ ২০০ মি.লি.',  2, 'Square',   'pc',   8,   110.00,  140.00, null, null],
        ['SS-1015', 'সেন্সোডাইন / পেপসোডেন্ট পেস্ট ১৫০গ্.',2, 'Unilever', 'pc',   10,   88.00,  115.00, null, null],
        ['SS-1016', 'বেবি ডায়াপার মিডিয়াম প্যাক (২৪ পিস)', 2, 'Square',   'pack', 6,   410.00,  495.00, null, null],
        ['SS-1017', 'ওয়ালটন এলইডি বাল্ব ১২ ওয়াট',         3, 'Walton',   'pc',   10,  135.00,  185.00, $vat5Id, $warranty1YId],
        ['SS-1018', 'ওয়ালটন মাল্টিপ্লাগ ৪-সকেট (৩ মিটার)', 3, 'Walton',   'pc',   6,   360.00,  460.00, $vat5Id, $warranty1YId],
        ['SS-1019', 'ফাস্ট চার্জিং টাইপ-সি ডাটা কেবল',     3, 'Walton',   'pc',   8,   115.00,  180.00, $vat5Id, null],
        ['SS-1020', 'রিচার্জেবল ইমার্জেন্সি টর্চ লাইট',   3, 'Walton',   'pc',   5,   280.00,  375.00, $vat5Id, null],
        ['SS-1021', 'গুডনাইট মশার কয়েল (বক্স)',           4, 'ACI',      'box',  10,   72.00,   95.00, null, null],
        ['SS-1022', 'ফ্রেশ ৮০ পেজ অফসেট খাতা',           4, 'Fresh',    'pc',   15,   42.00,   60.00, null, null],
        ['SS-1023', 'ম্যাটাডোর হাই-স্কুল বলপেন (বক্স)',   4, 'ACI',      'box',  8,   105.00,  140.00, null, null],
        ['SS-1024', 'সুগন্ধি চিনি (১ কেজি প্যাক)',        0, 'Fresh',    'kg',   12,  112.00,  132.00, null, null],
    ];

    $prodStmt = $db->prepare(
        'INSERT INTO products (
            business_id, name, type, unit_id, brand_id, category_id, tax_id, tax_type,
            enable_stock, alert_quantity, sku, barcode_type, warranty_id, created_at
         ) VALUES (
            :biz, :name, "single", :uid, :bid, :cid, :tid, "exclusive",
            1, :aqty, :sku, "C128", :wid, "2026-12-01 09:00:00"
         )'
    );
    $varStmt = $db->prepare(
        'INSERT INTO variations (
            product_id, name, sub_sku, default_purchase_price, dpp_inc_tax,
            profit_percent, default_sell_price, sell_price_inc_tax
         ) VALUES (
            :pid, "DUMMY", :sku, :pp, :pp_inc, :prof, :sp, :sp_inc
         )'
    );
    $vgpStmt = $db->prepare(
        'INSERT INTO variation_group_prices (variation_id, price_group_id, price_inc_tax) VALUES (:vid, :gid, :price)'
    );

    $prodMap = []; // index => ['pid', 'vid', 'pp', 'sp', 'sp_inc', 'name']
    foreach ($productsSpec as $idx => $p) {
        [$sku, $name, $catIdx, $brandKey, $unitKey, $alertQty, $pp, $sp, $taxId, $wId] = $p;
        $profPct = round((($sp - $pp) / $pp) * 100, 2);
        $spInc = $taxId ? round($sp * 1.05, 2) : $sp;

        $prodStmt->execute([
            ':biz'  => $businessId,
            ':name' => $name,
            ':uid'  => $unitIds[$unitKey],
            ':bid'  => $brandIds[$brandKey],
            ':cid'  => $catIds[$catIdx],
            ':tid'  => $taxId,
            ':aqty' => $alertQty,
            ':sku'  => $sku,
            ':wid'  => $wId,
        ]);
        $pid = (int) $db->lastInsertId();

        $varStmt->execute([
            ':pid'    => $pid,
            ':sku'    => $sku,
            ':pp'     => $pp,
            ':pp_inc' => $pp,
            ':prof'   => $profPct,
            ':sp'     => $sp,
            ':sp_inc' => $spInc,
        ]);
        $vid = (int) $db->lastInsertId();

        $wholesalePrice = round($sp * 0.94, 2);
        $vgpStmt->execute([':vid' => $vid, ':gid' => $spgWholesaleId, ':price' => $wholesalePrice]);

        $prodMap[$idx] = [
            'pid'    => $pid,
            'vid'    => $vid,
            'pp'     => $pp,
            'sp'     => $sp,
            'sp_inc' => $spInc,
            'tax_id' => $taxId,
            'name'   => $name,
        ];
    }

    // 10. Helper to insert a Purchase cleanly + adjust stock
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

    // Purchase plan across Dec 1 – Dec 14 (16 rich purchase invoices)
    // Intentionally lower qty on indices 9 (আড়ং ঘি), 15 (বেবি ডায়াপার), 19 (টর্চ লাইট) to trigger Stock Alerts after sales!
    // Also set near-term exp_date on 3 lots (indexes 6, 9, 16) for Expiry Alert tab!
    $purchasesPlan = [
        // [date, supplierIdx, lines: [[prodIdx, qty, expDate|null]], discount, transportCharge, payMode ('paid'|'partial'|'due'|'paid_later_dec15'), method, note]
        ['2026-12-01 09:30:00', 0, [[0, 60, null], [1, 90, null], [5, 70, null], [23, 55, null]], 250, 350, 'paid', 'bank_transfer', 'মাসের শুরুতে চাল, ডাল ও চিনি স্টক'],
        ['2026-12-01 11:15:00', 1, [[2, 55, null], [3, 28, null], [4, 85, null], [7, 45, null]], 150, 200, 'paid', 'cash', 'সয়াবিন তেল, লবণ ও চা স্টক'],
        ['2026-12-01 14:40:00', 2, [[6, 36, '2026-12-27'], [8, 130, '2027-01-05']], 0, 120, 'partial', 'cash', 'প্রাণ ডেইরি ও ম্যাঙ্গো জুস স্টক'],
        ['2026-12-02 10:20:00', 5, [[10, 95, null], [11, 42, null], [12, 52, null], [13, 40, null], [14, 48, null]], 200, 150, 'paid', 'bank_transfer', 'সাবান, শ্যাম্পু, ডিটারজেন্ট ও পেস্ট'],
        ['2026-12-02 15:10:00', 3, [[16, 48, null], [17, 26, null], [18, 42, null], [19, 12, null]], 100, 150, 'paid_later_dec15', 'bank_transfer', 'ওয়ালটন এলইডি ও ইলেকট্রনিক্স'],
        ['2026-12-03 10:45:00', 4, [[20, 48, null], [21, 90, null], [22, 42, null]], 50, 80, 'paid', 'cash', 'কয়েল, খাতা ও কলম স্টক'],
        ['2026-12-04 12:10:00', 5, [[15, 16, null], [9, 14, '2026-12-29']], 0, 100, 'partial', 'cash', 'বেবি ডায়াপার ও খাঁটি ঘি'],
        ['2026-12-06 11:30:00', 0, [[0, 35, null], [1, 40, null], [5, 30, null]], 100, 200, 'paid', 'cash', 'দ্বিতীয় ধাপে চাল-ডাল রিস্টক'],
        ['2026-12-08 10:15:00', 1, [[2, 35, null], [3, 18, null], [7, 25, null]], 0, 150, 'paid', 'bank_transfer', 'তেল ও চা রিস্টক'],
        ['2026-12-09 16:00:00', 2, [[6, 22, null], [8, 80, '2027-01-09']], 0, 100, 'due', 'cash', 'প্রাণ পণ্য পুনরায় ক্রয় (বাকি)'],
        ['2026-12-11 11:45:00', 5, [[10, 40, null], [12, 30, null], [14, 24, null]], 100, 100, 'paid', 'cash', 'ইউনিলিভার ও স্কয়ার রিস্টক'],
        ['2026-12-12 13:20:00', 3, [[16, 25, null], [18, 20, null], [17, 12, null]], 0, 120, 'partial', 'custom_pay_1', 'ইলেকট্রনিক্স রিস্টক'],
        ['2026-12-13 10:30:00', 4, [[20, 24, null], [21, 45, null], [22, 20, null]], 0, 60, 'paid', 'cash', 'স্টেশনারি রিস্টক'],
        ['2026-12-14 15:10:00', 0, [[0, 25, null], [23, 30, null], [4, 40, null]], 100, 180, 'due', 'cash', 'সপ্তাহান্তের মুদি রিস্টক (বাকি)'],
    ];

    $purchaseCount = 0;
    $purchaseReturnCandidates = [];
    foreach ($purchasesPlan as $pIdx => $plan) {
        [$txDate, $supIdx, $linesSpec, $discAmt, $addExp, $payMode, $payMethod, $note] = $plan;
        $supId = $supplierIds[$supIdx];
        $subTotal = 0.0;
        foreach ($linesSpec as [$prodIdx, $qty, $expDate]) {
            $subTotal += $qty * $prodMap[$prodIdx]['pp'];
        }
        $finalTotal = max(0.0, $subTotal - $discAmt + $addExp);

        $paidNow = 0.0;
        $paidOn  = $txDate;
        $pStatus = 'due';
        if ($payMode === 'paid') {
            $paidNow = $finalTotal;
            $pStatus = 'paid';
        } elseif ($payMode === 'partial') {
            $paidNow = round($finalTotal * 0.55, 2);
            $pStatus = 'partial';
        } elseif ($payMode === 'paid_later_dec15') {
            $paidNow = $finalTotal;
            $paidOn  = '2026-12-15 10:30:00';
            $pStatus = 'paid';
        }

        $refNo = sprintf('PO-2026-%04d', ++$purchaseCount);
        $insPurTx->execute([
            ':biz' => $businessId, ':lid' => $locationId, ':pstatus' => $pStatus,
            ':cid' => $supId, ':ref' => $refNo, ':tx_date' => $txDate,
            ':sub' => $subTotal, ':damt' => $discAmt, ':add_exp' => $addExp,
            ':total' => $finalTotal, ':notes' => $note,
        ]);
        $txId = (int) $db->lastInsertId();

        foreach ($linesSpec as [$prodIdx, $qty, $expDate]) {
            $pm = $prodMap[$prodIdx];
            $lot = sprintf('LOT-%s-%02d', substr($txDate, 5, 5), $prodIdx + 1);
            $insPurLine->execute([
                ':tx'     => $txId,
                ':pid'    => $pm['pid'],
                ':vid'    => $pm['vid'],
                ':qty'    => $qty,
                ':pp'     => $pm['pp'],
                ':pp_inc' => $pm['pp'],
                ':lot'    => $lot,
                ':exp'    => $expDate,
            ]);
            StockService::adjustLocationStock($db, $pm['pid'], $pm['vid'], $locationId, (float) $qty, false);
        }

        if ($pIdx === 5) {
            $purchaseReturnCandidates = ['parent_tx' => $txId, 'sup_id' => $supId];
        }

        if ($paidNow > 0) {
            $payRef = sprintf('PP-2026-%04d', $purchaseCount);
            $insPay->execute([
                ':biz' => $businessId, ':tx' => $txId, ':cid' => $supId,
                ':amt' => $paidNow, ':method' => $payMethod, ':ref' => $payRef,
                ':paid_on' => $paidOn, ':note' => 'Supplier bill payment',
            ]);
        }
    }

    // 11. 1 Purchase Return on Dec 11 (2 boxes coil + 2 boxes pen damaged)
    if (!empty($purchaseReturnCandidates)) {
        $retItems = [
            [$prodMap[20], 2],
            [$prodMap[22], 2],
        ];
        $retTotal = 0.0;
        foreach ($retItems as [$pm, $q]) {
            $retTotal += $pm['pp'] * $q;
        }
        $db->prepare(
            'INSERT INTO transactions (
                business_id, location_id, type, status, payment_status, contact_id, ref_no,
                return_parent_id, transaction_date, total_before_tax, final_total, additional_notes, created_by
             ) VALUES (
                :biz, :lid, "purchase_return", "final", "paid", :cid, "PR-2026-0001",
                :parent, "2026-12-11 16:40:00", :tbt, :total, "ক্ষতিগ্রস্ত কার্টুন সাপ্লায়ারকে ফেরত", 1
             )'
        )->execute([
            ':biz' => $businessId, ':lid' => $locationId,
            ':cid' => $purchaseReturnCandidates['sup_id'],
            ':parent' => $purchaseReturnCandidates['parent_tx'],
            ':tbt' => $retTotal, ':total' => $retTotal,
        ]);
        $prTxId = (int) $db->lastInsertId();
        foreach ($retItems as [$pm, $q]) {
            $insPurLine->execute([
                ':tx' => $prTxId, ':pid' => $pm['pid'], ':vid' => $pm['vid'],
                ':qty' => $q, ':pp' => $pm['pp'], ':pp_inc' => $pm['pp'], ':lot' => null, ':exp' => null,
            ]);
            StockService::consumeFifoLines($db, $businessId, $locationId, $pm['vid'], (float) $q, 'quantity_returned');
            StockService::adjustLocationStock($db, $pm['pid'], $pm['vid'], $locationId, -(float) $q, true);
        }
    }

    // 12. 2 Stock Adjustments (Dec 6 & Dec 12)
    $adjustments = [
        ['2026-12-06 17:15:00', 'normal',   'SA-2026-0001', 'পরিবহনে তেলের বোতল ও জুস লিকেজ', [[2, 2], [8, 4]]],
        ['2026-12-12 18:05:00', 'abnormal', 'SA-2026-0002', 'মেয়াদ/ড্যামেজ স্টক সমন্বয়', [[10, 3], [21, 2]]],
    ];
    $insAdjLine = $db->prepare(
        'INSERT INTO stock_adjustment_lines (transaction_id, product_id, variation_id, quantity, unit_price)
         VALUES (:tx, :pid, :vid, :qty, :up)'
    );
    foreach ($adjustments as [$dt, $adjType, $ref, $note, $items]) {
        $adjTotal = 0.0;
        foreach ($items as [$prodIdx, $q]) {
            $adjTotal += $prodMap[$prodIdx]['pp'] * $q;
        }
        $db->prepare(
            'INSERT INTO transactions (
                business_id, location_id, type, sub_type, status, payment_status, ref_no,
                transaction_date, total_before_tax, final_total, total_amount_recovered, adjustment_type,
                additional_notes, created_by
             ) VALUES (
                :biz, :lid, "stock_adjustment", "decrease", "final", "paid", :ref,
                :dt, :tbt, :total, 0, :atype, :note, 1
             )'
        )->execute([
            ':biz' => $businessId, ':lid' => $locationId, ':ref' => $ref,
            ':dt' => $dt, ':tbt' => $adjTotal, ':total' => $adjTotal,
            ':atype' => $adjType, ':note' => $note,
        ]);
        $adjTxId = (int) $db->lastInsertId();
        foreach ($items as [$prodIdx, $q]) {
            $pm = $prodMap[$prodIdx];
            $insAdjLine->execute([
                ':tx' => $adjTxId, ':pid' => $pm['pid'], ':vid' => $pm['vid'],
                ':qty' => $q, ':up' => $pm['pp'],
            ]);
            StockService::consumeFifoLines($db, $businessId, $locationId, $pm['vid'], (float) $q, 'quantity_adjusted');
            StockService::adjustLocationStock($db, $pm['pid'], $pm['vid'], $locationId, -(float) $q, true);
        }
    }

    // 13. Close any currently open cash registers first so historical sales don't pollute today's register
    $db->prepare('UPDATE cash_registers SET status = "close", closed_at = COALESCE(closed_at, "2026-12-14 22:00:00") WHERE business_id = :biz AND status = "open"')
       ->execute([':biz' => $businessId]);

    // Historical closed register records for Dec 1 – Dec 14 (samples across days)
    $histRegDates = ['2026-12-01', '2026-12-05', '2026-12-10', '2026-12-14'];
    foreach ($histRegDates as $d) {
        $db->prepare(
            'INSERT INTO cash_registers (business_id, location_id, user_id, status, closing_amount, closed_at, closing_note, created_at)
             VALUES (:biz, :lid, 1, "close", :camt, :cat, "দৈনিক ক্যাশ ক্লোজিং সম্পন্ন", :crt)'
        )->execute([
            ':biz' => $businessId, ':lid' => $locationId,
            ':camt' => rand(14500, 28500),
            ':cat'  => "{$d} 22:15:00",
            ':crt'  => "{$d} 09:00:00",
        ]);
    }

    // 14. Seed 14 Days of Sales (Dec 1 – Dec 14) BEFORE opening today's Dec 15 cash register
    // Pattern: 3 to 5 realistic sales EVERY single day with varied methods & customers
    $dailySaleTemplates = [
        // Day 01..14
        '2026-12-01' => [
            ['10:15:00', 0, true,  'paid',    'cash',          [[0, 2], [2, 1], [4, 2], [10, 3]]],
            ['13:40:00', 1, false, 'paid',    'bank_transfer', [[0, 6], [1, 10], [5, 5], [23, 5]]],
            ['17:20:00', 4, true,  'paid',    'custom_pay_1',  [[6, 1], [7, 2], [11, 2], [13, 1]]],
            ['20:05:00', 0, true,  'paid',    'cash',          [[8, 6], [16, 3], [20, 2]]],
        ],
        '2026-12-02' => [
            ['09:50:00', 3, false, 'partial', 'cash',          [[2, 4], [3, 2], [5, 8], [23, 6]]],
            ['12:30:00', 0, true,  'paid',    'cash',          [[10, 4], [12, 2], [14, 2]]],
            ['16:15:00', 2, true,  'paid',    'card',          [[16, 4], [17, 2], [18, 3]]],
            ['19:45:00', 5, true,  'paid',    'cash',          [[21, 5], [22, 2], [8, 4]]],
        ],
        '2026-12-03' => [
            ['10:40:00', 6, false, 'paid',    'bank_transfer', [[0, 8], [4, 10], [7, 4], [10, 6]]],
            ['14:10:00', 0, true,  'paid',    'cash',          [[1, 4], [5, 3], [13, 2]]],
            ['18:00:00', 7, true,  'paid',    'custom_pay_1',  [[11, 2], [14, 2], [15, 2]]],
            ['20:30:00', 0, true,  'paid',    'cash',          [[3, 1], [6, 2], [20, 2]]],
        ],
        '2026-12-04' => [
            ['11:10:00', 0, true,  'paid',    'cash',          [[8, 8], [10, 5], [21, 4]]],
            ['15:25:00', 8, false, 'due',     'cash',          [[0, 4], [2, 3], [5, 4], [12, 3]]],
            ['18:45:00', 2, true,  'paid',    'card',          [[17, 2], [18, 2], [19, 2]]],
            ['21:00:00', 0, true,  'paid',    'cash',          [[1, 5], [4, 3], [23, 4]]],
        ],
        '2026-12-05' => [
            ['10:05:00', 10, false,'partial', 'cash',          [[0, 5], [2, 5], [7, 5], [10, 8]]],
            ['13:20:00', 0, true,  'paid',    'cash',          [[11, 3], [13, 2], [14, 3]]],
            ['16:50:00', 9, true,  'paid',    'custom_pay_1',  [[6, 2], [9, 2], [23, 3]]],
            ['19:15:00', 0, true,  'paid',    'cash',          [[16, 4], [20, 3], [22, 2]]],
        ],
        '2026-12-06' => [
            ['09:45:00', 0, true,  'paid',    'cash',          [[1, 6], [4, 4], [5, 4]]],
            ['12:55:00', 3, false, 'paid',    'bank_transfer', [[3, 3], [8, 12], [12, 4]]],
            ['17:10:00', 11, true, 'paid',    'cash',          [[15, 2], [10, 4], [14, 2]]],
            ['20:15:00', 0, true,  'paid',    'custom_pay_1',  [[18, 3], [19, 1], [21, 4]]],
        ],
        '2026-12-07' => [
            ['10:30:00', 1, false, 'paid',    'cash',          [[0, 5], [2, 4], [5, 5], [7, 3]]],
            ['14:00:00', 0, true,  'paid',    'cash',          [[6, 2], [8, 6], [23, 3]]],
            ['17:35:00', 12, true, 'paid',    'card',          [[11, 2], [13, 3], [16, 3]]],
            ['20:20:00', 0, true,  'paid',    'cash',          [[4, 5], [20, 2], [22, 2]]],
        ],
        '2026-12-08' => [
            ['10:15:00', 0, true,  'paid',    'cash',          [[1, 5], [10, 5], [12, 3]]],
            ['13:45:00', 6, false, 'partial', 'bank_transfer', [[0, 6], [3, 2], [16, 5], [23, 5]]],
            ['16:40:00', 4, true,  'paid',    'custom_pay_1',  [[9, 2], [14, 2], [21, 5]]],
            ['19:50:00', 0, true,  'paid',    'cash',          [[5, 4], [8, 8], [18, 2]]],
        ],
        '2026-12-09' => [
            ['10:25:00', 2, true,  'paid',    'cash',          [[2, 3], [7, 3], [11, 2]]],
            ['14:20:00', 0, true,  'paid',    'cash',          [[4, 4], [10, 4], [13, 2]]],
            ['17:50:00', 10, false,'paid',    'bank_transfer', [[0, 5], [1, 8], [6, 3], [20, 4]]],
            ['20:40:00', 0, true,  'paid',    'custom_pay_1',  [[17, 2], [19, 2], [22, 2]]],
        ],
        '2026-12-10' => [
            ['09:55:00', 0, true,  'paid',    'cash',          [[5, 4], [8, 10], [23, 4]]],
            ['13:15:00', 7, true,  'paid',    'card',          [[12, 3], [14, 2], [15, 2]]],
            ['16:30:00', 1, false, 'partial', 'cash',          [[0, 6], [2, 4], [3, 2], [4, 6]]],
            ['19:30:00', 0, true,  'paid',    'cash',          [[16, 3], [18, 2], [21, 4]]],
        ],
        '2026-12-11' => [
            ['10:40:00', 5, true,  'paid',    'cash',          [[7, 2], [10, 6], [11, 2]]],
            ['14:35:00', 0, true,  'paid',    'custom_pay_1',  [[1, 6], [6, 2], [13, 2]]],
            ['17:25:00', 3, false, 'paid',    'bank_transfer', [[0, 4], [3, 3], [5, 5], [20, 4]]],
            ['20:10:00', 0, true,  'paid',    'cash',          [[8, 6], [17, 1], [21, 3]]],
        ],
        '2026-12-12' => [
            ['10:10:00', 0, true,  'paid',    'cash',          [[2, 3], [4, 5], [23, 4]]],
            ['12:50:00', 8, true,  'paid',    'card',          [[12, 3], [14, 3], [16, 4]]],
            ['16:20:00', 6, false, 'due',     'cash',          [[0, 5], [1, 6], [7, 4], [10, 5]]],
            ['19:40:00', 11, true, 'paid',    'custom_pay_1',  [[9, 2], [15, 2], [19, 1]]],
            ['21:05:00', 0, true,  'paid',    'cash',          [[8, 8], [18, 2], [22, 2]]],
        ],
        '2026-12-13' => [
            ['10:00:00', 0, true,  'paid',    'cash',          [[5, 5], [10, 6], [20, 3]]],
            ['13:30:00', 2, true,  'paid',    'custom_pay_1',  [[6, 2], [11, 2], [13, 2]]],
            ['16:45:00', 10, false,'paid',    'bank_transfer', [[0, 6], [2, 4], [3, 2], [23, 6]]],
            ['19:20:00', 0, true,  'paid',    'cash',          [[16, 3], [17, 2], [21, 5]]],
        ],
        '2026-12-14' => [
            ['10:20:00', 0, true,  'paid',    'cash',          [[1, 6], [4, 6], [7, 3]]],
            ['13:50:00', 12, true, 'paid',    'card',          [[12, 3], [14, 2], [18, 3]]],
            ['17:15:00', 3, false, 'partial', 'cash',          [[0, 5], [2, 4], [5, 5], [10, 6]]],
            ['19:55:00', 9, true,  'paid',    'custom_pay_1',  [[8, 10], [15, 2], [19, 1]]],
            ['21:15:00', 0, true,  'paid',    'cash',          [[16, 3], [21, 4], [22, 2]]],
        ],
    ];

    $saleCounter = 0;
    $salesIdsByIndex = [];
    $dec04DueSale = null;

    $runSale = function (string $txDate, int $custIdx, bool $isPos, string $payMode, string $payMethod, array $linesSpec, array $extras = []) use (
        $db, $authUser, $locationId, $customerIds, $prodMap, &$saleCounter, &$salesIdsByIndex, &$dec04DueSale
    ): array {
        $cid = $customerIds[$custIdx] ?? 1;
        $itemsPayload = [];
        $estTotal = 0.0;
        foreach ($linesSpec as [$prodIdx, $qty]) {
            $pm = $prodMap[$prodIdx];
            $itemsPayload[] = [
                'product_id'                 => $pm['pid'],
                'variation_id'               => $pm['vid'],
                'quantity'                   => $qty,
                'unit_price_before_discount' => $pm['sp'],
                'unit_price'                 => $pm['sp'],
                'tax_id'                     => $pm['tax_id'],
            ];
            $estTotal += $qty * $pm['sp_inc'];
        }

        $discAmt = (float) ($extras['discount_amount'] ?? 0);
        $shipChg = (float) ($extras['shipping_charges'] ?? 0);
        $netEst  = max(0.0, $estTotal - $discAmt + $shipChg);

        $paidAmt = 0.0;
        $saveMode = 'due';
        if ($payMode === 'paid') {
            $paidAmt = $netEst;
            $saveMode = 'paid';
        } elseif ($payMode === 'partial') {
            $paidAmt = round($netEst * 0.6, 2);
            $saveMode = 'partial';
        }

        $payload = array_merge([
            'location_id'      => $locationId,
            'contact_id'       => $cid,
            'status'           => 'final',
            'transaction_date' => $txDate,
            'items'            => $itemsPayload,
            'discount_type'    => 'fixed',
            'discount_amount'  => $discAmt,
            'shipping_charges' => $shipChg,
            'paid_amount'      => $paidAmt,
            'payment_method'   => $payMethod,
            'paid_on'          => $txDate,
            'save_mode'        => $saveMode,
        ], $extras);

        $res = SalesService::createOrUpdateSale($db, $authUser, $payload, $isPos, null);
        $salesIdsByIndex[] = $res;
        $saleCounter++;

        if (str_starts_with($txDate, '2026-12-04') && $payMode === 'due') {
            $dec04DueSale = ['id' => $res['id'], 'cid' => $cid, 'total' => $res['final_total']];
        }

        return $res;
    };

    $shipStatuses = ['delivered', 'shipped', 'packed'];
    $shipIdx = 0;

    foreach ($dailySaleTemplates as $day => $daySales) {
        foreach ($daySales as [$time, $custIdx, $isPos, $payMode, $method, $linesSpec]) {
            $extras = [];
            if (!$isPos) {
                $extras['shipping_status']  = $shipStatuses[$shipIdx % 3];
                $extras['shipping_charges'] = ($shipIdx % 2 === 0) ? 50 : 0;
                $extras['delivered_to']     = 'সুনামগঞ্জ সদর ডেলিভারি';
                $extras['shipping_details'] = 'ভ্যান ডেলিভারি';
                $shipIdx++;
            } else {
                // small POS discount on some invoices
                if ($saleCounter % 4 === 0) {
                    $extras['discount_amount'] = 10;
                }
            }
            $runSale("{$day} {$time}", $custIdx, $isPos, $payMode, $method, $linesSpec, $extras);
        }
    }

    // 15. Open Today's Cash Register (2026-12-15 09:00:00) + Seed Today's (Dec 15) 6 Sales
    $db->prepare(
        'INSERT INTO cash_registers (business_id, location_id, user_id, status, created_at)
         VALUES (:biz, :lid, 1, "open", "2026-12-15 09:00:00")'
    )->execute([':biz' => $businessId, ':lid' => $locationId]);
    $todayRegId = (int) $db->lastInsertId();
    $db->prepare(
        'INSERT INTO cash_register_transactions (cash_register_id, amount, pay_method, type, transaction_type, created_at)
         VALUES (:rid, 5000.00, "cash", "credit", "initial", "2026-12-15 09:00:00")'
    )->execute([':rid' => $todayRegId]);

    $todaySales = [
        ['09:45:00', 0,  true,  'paid',    'cash',          [[0, 2], [2, 1], [4, 2], [10, 4]]],
        ['11:10:00', 1,  false, 'paid',    'bank_transfer', [[0, 4], [1, 5], [5, 3], [23, 4]]],
        ['12:25:00', 4,  true,  'paid',    'custom_pay_1',  [[6, 1], [7, 2], [11, 2], [14, 2]]],
        ['13:50:00', 0,  true,  'paid',    'cash',          [[8, 6], [9, 2], [13, 2]]],
        ['15:05:00', 10, false, 'partial', 'cash',          [[3, 2], [12, 3], [16, 4], [20, 3]]],
        ['16:20:00', 0,  true,  'paid',    'card',          [[17, 1], [18, 2], [21, 3], [22, 1]]],
    ];
    foreach ($todaySales as [$time, $custIdx, $isPos, $payMode, $method, $linesSpec]) {
        $extras = !$isPos
            ? ['shipping_status' => 'packed', 'shipping_charges' => 40, 'delivered_to' => 'সুনামগঞ্জ বাজার', 'shipping_details' => 'কুরিয়ার/ভ্যান']
            : [];
        $runSale("2026-12-15 {$time}", $custIdx, $isPos, $payMode, $method, $linesSpec, $extras);
    }

    // Receive partial payment TODAY (Dec 15) on the Dec 04 due invoice so prev_due_paid on Sales Card is non-zero!
    if ($dec04DueSale !== null) {
        $payAmt = round($dec04DueSale['total'] * 0.5, 2);
        $insPay->execute([
            ':biz' => $businessId, ':tx' => $dec04DueSale['id'], ':cid' => $dec04DueSale['cid'],
            ':amt' => $payAmt, ':method' => 'cash', ':ref' => 'SP-2026-PREV1',
            ':paid_on' => '2026-12-15 11:30:00', ':note' => 'আগের বাকি থেকে আজকে আদায়',
        ]);
        $db->prepare('UPDATE transactions SET payment_status = "partial" WHERE id = :id')
           ->execute([':id' => $dec04DueSale['id']]);
    }

    // 16. 2 Quotations & 2 Drafts (Dec 12 - Dec 15)
    SalesService::createOrUpdateSale($db, $authUser, [
        'location_id' => $locationId, 'contact_id' => $customerIds[3], 'status' => 'quotation',
        'transaction_date' => '2026-12-13 11:20:00',
        'items' => [
            ['product_id' => $prodMap[0]['pid'], 'variation_id' => $prodMap[0]['vid'], 'quantity' => 15, 'unit_price' => $prodMap[0]['sp']],
            ['product_id' => $prodMap[3]['pid'], 'variation_id' => $prodMap[3]['vid'], 'quantity' => 6,  'unit_price' => $prodMap[3]['sp']],
        ],
        'additional_notes' => 'মাদ্রাসার মাসিক বাজার কোটেশন',
    ], false, null);

    SalesService::createOrUpdateSale($db, $authUser, [
        'location_id' => $locationId, 'contact_id' => $customerIds[6], 'status' => 'quotation',
        'transaction_date' => '2026-12-15 10:15:00',
        'items' => [
            ['product_id' => $prodMap[16]['pid'], 'variation_id' => $prodMap[16]['vid'], 'quantity' => 20, 'unit_price' => $prodMap[16]['sp'], 'tax_id' => $prodMap[16]['tax_id']],
            ['product_id' => $prodMap[17]['pid'], 'variation_id' => $prodMap[17]['vid'], 'quantity' => 8,  'unit_price' => $prodMap[17]['sp'], 'tax_id' => $prodMap[17]['tax_id']],
        ],
        'additional_notes' => 'অফিস লাইটিং প্রজেক্ট কোটেশন',
    ], false, null);

    SalesService::createOrUpdateSale($db, $authUser, [
        'location_id' => $locationId, 'contact_id' => $customerIds[1], 'status' => 'draft',
        'transaction_date' => '2026-12-14 14:10:00',
        'items' => [
            ['product_id' => $prodMap[10]['pid'], 'variation_id' => $prodMap[10]['vid'], 'quantity' => 10, 'unit_price' => $prodMap[10]['sp']],
        ],
        'additional_notes' => 'ড্রাফট অর্ডার — কাস্টমার কনফার্ম করবে',
    ], false, null);

    // 17. 1 Sell Return (Dec 10 — customer returned 1 LED bulb + 1 shampoo)
    $parentSale = $salesIdsByIndex[10] ?? null;
    if ($parentSale) {
        $retTxDate = '2026-12-10 15:40:00';
        $retProd   = $prodMap[16];
        $retVal    = $retProd['sp_inc'];
        $db->prepare(
            'INSERT INTO transactions (
                business_id, location_id, type, status, payment_status, contact_id,
                invoice_no, ref_no, return_parent_id, transaction_date,
                total_before_tax, final_total, additional_notes, created_by
             ) VALUES (
                :biz, :lid, "sell_return", "final", "paid", :cid,
                "CN-2026-0001", "CN-2026-0001", :parent, :dt,
                :tbt, :total, "১টি বাল্ব পরিবর্তন/ফেরত", 1
             )'
        )->execute([
            ':biz' => $businessId, ':lid' => $locationId, ':cid' => $customerIds[0],
            ':parent' => $parentSale['id'], ':dt' => $retTxDate,
            ':tbt' => $retVal, ':total' => $retVal,
        ]);
        $srId = (int) $db->lastInsertId();
        $insPay->execute([
            ':biz' => $businessId, ':tx' => $srId, ':cid' => $customerIds[0],
            ':amt' => $retVal, ':method' => 'cash', ':ref' => 'SR-PAY-0001',
            ':paid_on' => $retTxDate, ':note' => 'Sell return cash refund',
        ]);
    }

    // 18. 2 Active Discounts
    $db->prepare(
        'INSERT INTO discounts (business_id, name, category_id, location_id, priority, discount_type, discount_amount, starts_at, ends_at, is_active)
         VALUES
           (:biz1, "ডিসেম্বর উইন্টার সুপার অফার (৫%)", :cat1, :lid1, 1, "percentage", 5.00, "2026-12-01 00:00:00", "2026-12-31 23:59:59", 1),
           (:biz2, "বেভারেজ ফেস্টিভ ডিসকাউন্ট (৳১০)", :cat2, :lid2, 2, "fixed", 10.00, "2026-12-05 00:00:00", "2026-12-25 23:59:59", 1)'
    )->execute([
        ':biz1' => $businessId, ':biz2' => $businessId,
        ':cat1' => $catIds[2],  ':cat2' => $catIds[1],
        ':lid1' => $locationId, ':lid2' => $locationId,
    ]);

    // 19. 10 Realistic Expenses across Dec 1 – Dec 15 (including today Dec 15)
    $expensesPlan = [
        ['2026-12-01 10:00:00', 0, 'দোকান ভাড়া (ডিসেম্বর ২০২৬)',         12000.00, 12000.00, 'bank_transfer'],
        ['2026-12-02 18:30:00', 3, 'স্টাফ নাশতা ও চা বিল',              280.00,   280.00,   'cash'],
        ['2026-12-04 16:00:00', 2, 'সিলেট থেকে মাল আনলোড লেবার',      850.00,   850.00,   'cash'],
        ['2026-12-05 11:20:00', 1, 'দোকানের বিদ্যুৎ বিল (প্রিপেইড)',   2400.00,  2400.00,  'custom_pay_1'],
        ['2026-12-07 19:00:00', 3, 'কাস্টমার ও স্টাফ আপ্যায়ন',           350.00,   350.00,   'cash'],
        ['2026-12-09 14:15:00', 2, 'ভ্যান ভাড়া ও কুরিয়ার খরচ',         620.00,   620.00,   'cash'],
        ['2026-12-11 12:40:00', 1, 'ব্রডব্যান্ড ওয়াইফাই বিল',           1000.00,  1000.00,  'custom_pay_1'],
        ['2026-12-13 17:30:00', 3, 'দোকান পরিষ্কার সামগ্রী ও নাশতা',   410.00,   410.00,   'cash'],
        ['2026-12-14 16:45:00', 2, 'হোলসেল ডেলিভারি অটো ভাড়া',         550.00,   300.00,   'cash'],
        ['2026-12-15 11:00:00', 3, 'POS প্রিন্টার থার্মাল পেপার রোল ও চা', 480.00, 480.00,  'cash'],
    ];
    $insExpTx = $db->prepare(
        'INSERT INTO transactions (
            business_id, location_id, type, status, payment_status, ref_no, transaction_date,
            total_before_tax, final_total, expense_category_id, additional_notes, created_by
         ) VALUES (
            :biz, :lid, "expense", "final", :pstatus, :ref, :dt,
            :tbt, :final, :ecid, :note, 1
         )'
    );
    $insExpLine = $db->prepare(
        'INSERT INTO expense_lines (transaction_id, expense_category_id, note, amount)
         VALUES (:tx, :ecid, :note, :amt)'
    );
    foreach ($expensesPlan as $eIdx => [$dt, $catIdx, $note, $amt, $paidAmt, $method]) {
        $pStatus = $paidAmt >= $amt ? 'paid' : ($paidAmt > 0 ? 'partial' : 'due');
        $ref = sprintf('EP-2026-%04d', $eIdx + 1);
        $insExpTx->execute([
            ':biz' => $businessId, ':lid' => $locationId, ':pstatus' => $pStatus,
            ':ref' => $ref, ':dt' => $dt, ':tbt' => $amt, ':final' => $amt,
            ':ecid' => $expCatIds[$catIdx], ':note' => $note,
        ]);
        $expTxId = (int) $db->lastInsertId();
        $insExpLine->execute([
            ':tx' => $expTxId, ':ecid' => $expCatIds[$catIdx], ':note' => $note, ':amt' => $amt,
        ]);
        if ($paidAmt > 0) {
            $insPay->execute([
                ':biz' => $businessId, ':tx' => $expTxId, ':cid' => null,
                ':amt' => $paidAmt, ':method' => $method, ':ref' => sprintf('EPAY-%04d', $eIdx + 1),
                ':paid_on' => $dt, ':note' => $note,
            ]);
        }
    }

    // 20. Verify mathematical stock parity via StockService::recalculateStockForBusiness
    $repair = StockService::recalculateStockForBusiness($db, $businessId);

    return [
        'products'   => count($prodMap),
        'suppliers'  => count($supplierIds),
        'customers'  => count($customerIds),
        'purchases'  => $purchaseCount,
        'sales'      => $saleCounter,
        'expenses'   => count($expensesPlan),
        'repaired'   => $repair['repaired'],
    ];
});

fwrite(STDOUT, "Demo seed completed successfully!\n");
fwrite(STDOUT, json_encode($summary, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE) . "\n");


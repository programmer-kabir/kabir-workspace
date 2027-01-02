<?php

declare(strict_types=1);

/**
 * Idempotent demo seeder for Order List (Draft) & Quotations.
 * Usage: C:\xampp\php\php.exe server/database/seed_drafts_quotations.php
 */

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

$authUser = UserModel::findById(1);
if (!$authUser) {
    fwrite(STDERR, "Admin user #1 not found.\n");
    exit(1);
}
$authUser['permissions'] = ['*'];
$businessId = (int) ($authUser['business_id'] ?? 1);

$locationId = (int) ($pdo->query("SELECT id FROM business_locations WHERE business_id = {$businessId} ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 1);

$products = $pdo->query(
    "SELECT p.id AS pid, v.id AS vid, v.default_sell_price AS sp, p.tax_id AS tax_id
     FROM products p
     JOIN variations v ON v.product_id = p.id
     WHERE p.business_id = {$businessId}
     ORDER BY p.id ASC"
)->fetchAll(PDO::FETCH_ASSOC);

if (count($products) < 5) {
    fwrite(STDERR, "Not enough products found in database to seed drafts/quotations.\n");
    exit(1);
}

$customers = $pdo->query(
    "SELECT id FROM contacts WHERE business_id = {$businessId} AND type IN ('customer','both') ORDER BY id ASC"
)->fetchAll(PDO::FETCH_COLUMN);

if (empty($customers)) {
    $customers = [1];
}

$pickCust = static function (int $idx) use ($customers): int {
    return (int) $customers[$idx % count($customers)];
};

$pickItems = static function (array $specs) use ($products): array {
    $out = [];
    foreach ($specs as [$pIdx, $qty, $discAmt]) {
        $p = $products[$pIdx % count($products)];
        $item = [
            'product_id'   => (int) $p['pid'],
            'variation_id' => (int) $p['vid'],
            'quantity'     => $qty,
            'unit_price'   => (float) $p['sp'],
            'tax_id'       => !empty($p['tax_id']) ? (int) $p['tax_id'] : null,
        ];
        if ($discAmt > 0) {
            $item['line_discount_type']   = 'fixed';
            $item['line_discount_amount'] = $discAmt;
        }
        $out[] = $item;
    }
    return $out;
};

$draftSeeds = [
    ['DR-NOV26-0002', '2026-11-28 11:20:00', 1, [[0, 4, 0], [3, 2, 0]], 'সাপ্তাহিক মুদি অর্ডার — ডেলিভারির জন্য প্রস্তুত'],
    ['DR-2026-0001',  '2026-12-01 10:15:00', 2, [[1, 3, 5], [4, 5, 0], [7, 2, 0]], 'কাস্টমার ফোনে অর্ডার কনফার্মের অপেক্ষায়'],
    ['DR-2026-0002',  '2026-12-02 15:40:00', 3, [[2, 6, 0], [8, 2, 10]], 'হোটেল সাপ্লাই অর্ডার ড্রাফট'],
    ['DR-2026-0003',  '2026-12-04 12:05:00', 4, [[5, 2, 0], [6, 4, 0], [10, 3, 0]], 'বিকেলের হোম ডেলিভারি লিস্ট'],
    ['DR-2026-0004',  '2026-12-05 17:30:00', 5, [[9, 10, 0], [11, 2, 0]], 'পাইকারি কাস্টমারের হোল্ড বিল'],
    ['DR-2026-0005',  '2026-12-07 11:45:00', 6, [[12, 5, 0], [13, 3, 0], [1, 2, 0]], 'অফিস প্যান্ট্রি সাপ্লাই ড্রাফট'],
    ['DR-2026-0006',  '2026-12-08 16:10:00', 7, [[14, 4, 0], [15, 6, 5]], 'ভ্যান ডেলিভারির জন্য প্যাকেজিং চলমান'],
    ['DR-2026-0007',  '2026-12-10 13:25:00', 8, [[0, 8, 0], [2, 4, 0], [6, 3, 0]], 'রেগুলার ভিআইপি কাস্টমার প্রি-অর্ডার'],
    ['DR-2026-0008',  '2026-12-11 18:50:00', 9, [[3, 5, 0], [7, 4, 0]], 'সন্ধ্যায় দোকান থেকে পিকআপ করবে'],
    ['DR-2026-0009',  '2026-12-12 10:35:00', 10, [[16, 3, 0], [17, 2, 0], [4, 6, 0]], 'মূল্য যাচাই শেষে ফাইনাল করা হবে'],
    ['DR-2026-0010',  '2026-12-13 14:20:00', 2, [[5, 6, 0], [8, 3, 0]], 'দোকানদার অর্ডার — বিকাশে পেমেন্ট দেবে'],
    ['DR-2026-0011',  '2026-12-14 19:05:00', 4, [[10, 5, 0], [12, 4, 0], [14, 2, 0]], 'আগামীকাল সকালে ডেলিভারি'],
    ['DR-2026-0012',  '2026-12-15 11:15:00', 6, [[1, 5, 0], [9, 6, 0], [11, 3, 0]], 'নতুন স্টক এলে ফাইনাল ইনভয়েস হবে'],
    ['DR-2026-0013',  '2026-12-15 16:45:00', 0, [[0, 2, 0], [3, 3, 0], [15, 4, 0]], 'ওয়াক-ইন কাস্টমার হোল্ড অর্ডার'],
    ['DR-2026-0014',  '2026-11-29 10:25:00', 3, [[2, 4, 0], [5, 5, 0]], 'মাসের শেষ সাপ্তাহিক মুদি হোল্ড'],
    ['DR-2026-0015',  '2026-11-30 15:10:00', 5, [[6, 2, 0], [7, 4, 0], [12, 3, 0]], 'দোকানদার ডেলিভারি ড্রাফট'],
    ['DR-2026-0016',  '2026-12-01 18:20:00', 7, [[1, 8, 0], [4, 10, 0]], 'সন্ধ্যা বেলার হোল্ড কাস্টমার বিল'],
    ['DR-2026-0017',  '2026-12-02 12:30:00', 9, [[8, 12, 0], [10, 4, 0]], 'কর্পোরেট অফিস রিফ্রেশমেন্ট অর্ডার'],
    ['DR-2026-0018',  '2026-12-03 16:55:00', 11, [[13, 3, 0], [14, 5, 0], [16, 2, 0]], 'হোম ডেলিভারি প্যাকিং পেন্ডিং'],
    ['DR-2026-0019',  '2026-12-04 14:40:00', 1, [[0, 3, 0], [9, 2, 0]], 'ফোন কনফার্মেশন বাকি আছে'],
    ['DR-2026-0020',  '2026-12-06 11:10:00', 3, [[2, 5, 0], [11, 4, 0], [15, 2, 0]], 'পারিবারিক গ্রোসারি অর্ডার'],
    ['DR-2026-0021',  '2026-12-06 17:45:00', 4, [[3, 3, 0], [6, 5, 0]], 'কাস্টমার সন্ধ্যায় সংগ্রহ করবে'],
    ['DR-2026-0022',  '2026-12-08 12:15:00', 6, [[7, 3, 0], [12, 6, 0]], 'স্কুল ক্যান্টিন সাপ্লাই ড্রাফট'],
    ['DR-2026-0023',  '2026-12-09 15:30:00', 8, [[1, 6, 0], [5, 4, 0], [17, 2, 0]], 'ইলেকট্রনিক্স + গ্রোসারি কম্বো'],
    ['DR-2026-0024',  '2026-12-10 19:10:00', 10, [[4, 8, 0], [8, 15, 0]], 'নাইট শিফট ডেলিভারি ড্রাফট'],
    ['DR-2026-0025',  '2026-12-11 13:05:00', 2, [[10, 6, 0], [13, 4, 0]], 'রেগুলার ক্রেতা বকেয়া সীমা যাচাই পেন্ডিং'],
    ['DR-2026-0026',  '2026-12-12 16:40:00', 5, [[0, 5, 0], [14, 3, 0]], 'ডিলার অর্ডার রিভিউ চলছে'],
    ['DR-2026-0027',  '2026-12-13 18:25:00', 7, [[2, 4, 0], [16, 4, 0]], 'বিকেলের অর্ডার — ভ্যান ছাড়ার আগে কনফার্ম'],
    ['DR-2026-0028',  '2026-12-14 14:50:00', 9, [[6, 4, 0], [11, 5, 0]], 'ম্যাচিং পেমেন্ট পেলে ফাইনাল হবে'],
    ['DR-2026-0029',  '2026-12-16 09:40:00', 1, [[0, 4, 0], [3, 2, 0], [7, 3, 0]], 'আজকের মর্নিং ড্রাফট অর্ডার'],
];

$quotationSeeds = [
    ['QT-2026-0001', '2026-12-01 11:30:00', 2, [[0, 15, 0], [2, 10, 0], [4, 12, 0]], 'মাসিক রেস্টুরেন্ট সাপ্লাই কোটেশন (বৈধতা ১৫ দিন)'],
    ['QT-2026-0002', '2026-12-03 14:15:00', 5, [[1, 10, 0], [5, 8, 0], [7, 6, 0]], 'কর্পোরেট ইভেন্ট আপ্যায়ন এস্টিমেট'],
    ['QT-2026-0003', '2026-12-05 10:50:00', 7, [[3, 20, 5], [6, 12, 0]], 'পাইকারি দোকানদার স্পেশাল রেট কোটেশন'],
    ['QT-2026-0004', '2026-12-07 16:00:00', 3, [[8, 8, 0], [9, 15, 0], [12, 10, 0]], 'কমিউনিটি সেন্টার অনুষ্ঠানের কোটেশন'],
    ['QT-2026-0005', '2026-12-09 12:40:00', 8, [[10, 12, 0], [11, 6, 0]], 'হোস্টেল ও মেস সাপ্তাহিক বাজার কোটেশন'],
    ['QT-2026-0006', '2026-12-11 15:20:00', 4, [[13, 10, 0], [14, 8, 0], [16, 4, 0]], 'অফিস স্টেশনারি ও প্যান্ট্রি প্রাইস কোটেশন'],
    ['QT-2026-0007', '2026-12-13 11:10:00', 9, [[0, 25, 0], [1, 15, 0], [17, 5, 0]], 'উপজেলা ডিলার বাল্ক কোটেশন'],
    ['QT-2026-0008', '2026-12-14 17:35:00', 1, [[2, 12, 0], [4, 10, 0], [6, 8, 0]], 'পারিবারিক অনুষ্ঠান — ডিসকাউন্টসহ কোটেশন'],
    ['QT-2026-0009', '2026-12-15 13:50:00', 6, [[5, 14, 0], [9, 10, 0], [15, 8, 0]], 'ডিসেম্বর স্পেশাল হোলসেল কোটেশন'],
    ['QT-2026-0010', '2026-11-22 11:15:00', 3, [[0, 20, 0], [3, 8, 0]], 'নভেম্বর এনজিও রিলিফ প্যাক কোটেশন'],
    ['QT-2026-0011', '2026-11-27 16:30:00', 7, [[1, 18, 0], [7, 10, 0]], 'হোটেল ও ক্যাটারিং মাসিক কোটেশন'],
    ['QT-2026-0012', '2026-12-02 10:20:00', 4, [[10, 15, 0], [12, 12, 0]], 'সুপারশপ পার্টনার প্রাইস কোটেশন'],
    ['QT-2026-0013', '2026-12-06 14:45:00', 8, [[16, 10, 0], [17, 6, 0]], 'ইলেকট্রিক্যাল ফিটিংস ও লাইটিং কোটেশন'],
    ['QT-2026-0014', '2026-12-10 12:15:00', 10, [[2, 16, 0], [6, 10, 0], [11, 8, 0]], 'ক্যাম্পাস ফেস্ট সাপ্লাই কোটেশন'],
    ['QT-2026-0015', '2026-12-16 09:50:00', 2, [[0, 12, 0], [5, 10, 0], [14, 6, 0]], 'আজকের কর্পোরেট সাপ্লাই কোটেশন'],
];

$existsStmt = $pdo->prepare('SELECT id FROM transactions WHERE business_id = :biz AND (invoice_no = :inv OR ref_no = :ref) LIMIT 1');

$insertedDrafts = 0;
$insertedQuots = 0;

Database::transaction(function (PDO $db) use (
    $authUser,
    $businessId,
    $locationId,
    $draftSeeds,
    $quotationSeeds,
    $pickCust,
    $pickItems,
    $existsStmt,
    &$insertedDrafts,
    &$insertedQuots
): void {
    foreach ($draftSeeds as [$refNo, $dt, $custIdx, $specs, $note]) {
        $existsStmt->execute([':biz' => $businessId, ':inv' => $refNo, ':ref' => $refNo]);
        if ($existsStmt->fetchColumn()) {
            continue;
        }
        SalesService::createOrUpdateSale($db, $authUser, [
            'location_id'      => $locationId,
            'contact_id'       => $pickCust($custIdx),
            'status'           => 'draft',
            'invoice_no'       => $refNo,
            'ref_no'           => $refNo,
            'transaction_date' => $dt,
            'items'            => $pickItems($specs),
            'additional_notes' => $note,
        ], false, null);
        $insertedDrafts++;
    }

    foreach ($quotationSeeds as [$refNo, $dt, $custIdx, $specs, $note]) {
        $existsStmt->execute([':biz' => $businessId, ':inv' => $refNo, ':ref' => $refNo]);
        if ($existsStmt->fetchColumn()) {
            continue;
        }
        SalesService::createOrUpdateSale($db, $authUser, [
            'location_id'      => $locationId,
            'contact_id'       => $pickCust($custIdx),
            'status'           => 'quotation',
            'invoice_no'       => $refNo,
            'ref_no'           => $refNo,
            'transaction_date' => $dt,
            'items'            => $pickItems($specs),
            'additional_notes' => $note,
        ], false, null);
        $insertedQuots++;
    }
});

$totalDrafts = (int) $pdo->query("SELECT COUNT(*) FROM transactions WHERE business_id = {$businessId} AND type = 'sell' AND status = 'draft'")->fetchColumn();
$totalQuots  = (int) $pdo->query("SELECT COUNT(*) FROM transactions WHERE business_id = {$businessId} AND type = 'sell' AND status = 'quotation'")->fetchColumn();

echo "Inserted Drafts: {$insertedDrafts} (Total in DB: {$totalDrafts})\n";
echo "Inserted Quotations: {$insertedQuots} (Total in DB: {$totalQuots})\n";

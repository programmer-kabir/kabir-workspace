<?php

declare(strict_types=1);

/**
 * Idempotent demo seeder to demonstrate Product Stock Alert (Low Stock Report).
 * Creates 2 paid wholesale invoices via SalesService so stock deductions and FIFO
 * lots remain 100% consistent with Stock Report, Stock Repair, and Profit & Loss.
 *
 * Usage: C:\xampp\php\php.exe server/database/seed_low_stock_demo.php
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

$customerId = (int) ($pdo->query("SELECT id FROM contacts WHERE business_id = {$businessId} AND type IN ('customer','both') AND is_default = 0 ORDER BY id ASC LIMIT 1")->fetchColumn() ?: 1);

$lookupStmt = $pdo->prepare(
    "SELECT p.id AS pid, v.id AS vid, v.default_sell_price AS sp, p.tax_id, p.alert_quantity,
            COALESCE(vld.qty_available, 0) AS qty_available
     FROM products p
     INNER JOIN variations v ON v.product_id = p.id
     LEFT JOIN variation_location_details vld ON vld.variation_id = v.id AND vld.location_id = :lid
     WHERE p.business_id = :biz AND p.sku = :sku
     LIMIT 1"
);

$salesPlan = [
    [
        'invoice_no' => 'INV-LS-2026-0001',
        'date'       => '2026-12-15 16:40:00',
        'note'       => 'হোলসেল বাল্ক অর্ডার (লো-স্টক ডেমো)',
        'targets'    => [
            ['sku' => 'SS-1010', 'target_remaining' => 3.0],
            ['sku' => 'SS-1020', 'target_remaining' => 4.0],
            ['sku' => 'SS-1016', 'target_remaining' => 2.0],
        ],
    ],
    [
        'invoice_no' => 'INV-LS-2026-0002',
        'date'       => '2026-12-16 09:30:00',
        'note'       => 'ডিলার স্টক ক্লিয়ারেন্স সেল (লো-স্টক ডেমো)',
        'targets'    => [
            ['sku' => 'SS-1004', 'target_remaining' => 5.0],
            ['sku' => 'SS-1018', 'target_remaining' => 0.0],
        ],
    ],
];

$existsStmt = $pdo->prepare('SELECT id FROM transactions WHERE business_id = :biz AND invoice_no = :inv LIMIT 1');

$createdCount = 0;

Database::transaction(function (PDO $db) use (
    $authUser,
    $businessId,
    $locationId,
    $customerId,
    $salesPlan,
    $existsStmt,
    $lookupStmt,
    &$createdCount
): void {
    foreach ($salesPlan as $plan) {
        $existsStmt->execute([':biz' => $businessId, ':inv' => $plan['invoice_no']]);
        if ($existsStmt->fetchColumn()) {
            continue;
        }

        $items = [];
        foreach ($plan['targets'] as $t) {
            $lookupStmt->execute([':biz' => $businessId, ':lid' => $locationId, ':sku' => $t['sku']]);
            $p = $lookupStmt->fetch(PDO::FETCH_ASSOC);
            if (!$p) {
                continue;
            }
            $currentQty = (float) $p['qty_available'];
            $sellQty = max(0.0, $currentQty - (float) $t['target_remaining']);
            if ($sellQty <= 0) {
                continue;
            }
            $items[] = [
                'product_id'   => (int) $p['pid'],
                'variation_id' => (int) $p['vid'],
                'quantity'     => $sellQty,
                'unit_price'   => (float) $p['sp'],
                'tax_id'       => !empty($p['tax_id']) ? (int) $p['tax_id'] : null,
            ];
        }

        if (empty($items)) {
            continue;
        }

        SalesService::createOrUpdateSale($db, $authUser, [
            'location_id'      => $locationId,
            'contact_id'       => $customerId,
            'status'           => 'final',
            'invoice_no'       => $plan['invoice_no'],
            'transaction_date' => $plan['date'],
            'items'            => $items,
            'paid_amount'      => 999999999,
            'payment_method'   => 'cash',
            'paid_on'          => substr($plan['date'], 0, 10),
            'additional_notes' => $plan['note'],
        ], false, null);

        $createdCount++;
    }
});

$lowStmt = $pdo->prepare(
    'SELECT p.sku, p.name, p.alert_quantity, vld.qty_available
     FROM variation_location_details vld
     JOIN variations v ON v.id = vld.variation_id
     JOIN products p ON p.id = v.product_id
     WHERE p.business_id = :biz AND p.enable_stock = 1 AND p.is_inactive = 0
       AND vld.qty_available <= p.alert_quantity
     ORDER BY vld.qty_available ASC'
);
$lowStmt->execute([':biz' => $businessId]);
$lowItems = $lowStmt->fetchAll(PDO::FETCH_ASSOC);

echo "Created invoices: {$createdCount}\n";
echo "Total low-stock alert items now: " . count($lowItems) . "\n";
echo json_encode($lowItems, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT) . "\n";

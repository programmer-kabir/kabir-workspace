<?php

declare(strict_types=1);

$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$authUser   = AuthMiddleware::requireAuth('admin');
$businessId = (int) ($authUser['business_id'] ?? 1);
$pdo        = Database::connection();

// Ensure profit distribution tables exist
$pdo->exec(
    "CREATE TABLE IF NOT EXISTS investor_profit_distributions (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        business_id INT UNSIGNED NOT NULL DEFAULT 1,
        start_date DATE NOT NULL,
        end_date DATE NOT NULL,
        net_profit DECIMAL(14,2) NOT NULL DEFAULT 0.00,
        phase TINYINT NOT NULL DEFAULT 1,
        fixed_pct DECIMAL(5,2) NOT NULL DEFAULT 50.00,
        shopper_pct DECIMAL(5,2) NOT NULL DEFAULT 30.00,
        company_pct DECIMAL(5,2) NOT NULL DEFAULT 20.00,
        investor_pool DECIMAL(14,2) NOT NULL DEFAULT 0.00,
        company_share DECIMAL(14,2) NOT NULL DEFAULT 0.00,
        note VARCHAR(255) NULL,
        created_by INT UNSIGNED NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
);

$pdo->exec(
    "CREATE TABLE IF NOT EXISTS investor_profit_payouts (
        id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
        distribution_id INT UNSIGNED NOT NULL,
        investor_id INT UNSIGNED NOT NULL,
        slot_code VARCHAR(32) NOT NULL,
        full_name VARCHAR(150) NOT NULL,
        phone VARCHAR(32) NOT NULL,
        shopping_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
        fixed_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
        shopper_bonus DECIMAL(14,2) NOT NULL DEFAULT 0.00,
        total_amount DECIMAL(14,2) NOT NULL DEFAULT 0.00,
        status ENUM('pending','paid') NOT NULL DEFAULT 'pending',
        paid_at DATETIME NULL,
        KEY idx_dist (distribution_id),
        KEY idx_inv (investor_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
);

if ($method === 'GET') {
    PermissionMiddleware::requirePermission($authUser, 'investor.view');
    $startDate = trim((string) ($_GET['start_date'] ?? date('Y-01-01')));
    $endDate   = trim((string) ($_GET['end_date'] ?? date('Y-m-d')));

    $cumStmt = $pdo->prepare(
        'SELECT COALESCE(SUM(investor_pool), 0) FROM investor_profit_distributions WHERE business_id = :biz'
    );
    $cumStmt->execute([':biz' => $businessId]);
    $cumulativeDistributed = (float) $cumStmt->fetchColumn();

    $phase      = $cumulativeDistributed < 2000000.0 ? 1 : 2;
    $fixedPct   = 50.0;
    $shopperPct = $phase === 1 ? 30.0 : 10.0;
    $companyPct = $phase === 1 ? 20.0 : 40.0;

    // Fetch active investors + their shopping in [startDate, endDate]
    $invStmt = $pdo->prepare(
        "SELECT i.id, i.slot_code, COALESCE(NULLIF(TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))), ''), i.slot_code) AS full_name, '' AS phone, i.user_id, i.contact_id,
                COALESCE((
                    SELECT SUM(t.final_total)
                    FROM transactions t
                    WHERE t.business_id = :biz1
                      AND t.type = 'sell'
                      AND t.status = 'final'
                      AND t.contact_id = i.contact_id
                      AND DATE(t.transaction_date) BETWEEN :s1 AND :e1
                ), 0) AS shopping_amount
         FROM investors i
         LEFT JOIN users u ON u.id = i.user_id
         WHERE i.status IN ('approved', 'active', 'verified')
           AND i.slot_code IS NOT NULL AND i.slot_code <> ''
         ORDER BY i.slot_code ASC, i.id ASC"
    );
    $invStmt->execute([
        ':biz1' => $businessId,
        ':s1'   => $startDate,
        ':e1'   => $endDate,
    ]);
    $investors = $invStmt->fetchAll(PDO::FETCH_ASSOC);
    foreach ($investors as &$inv) {
        $inv['id']              = (int) $inv['id'];
        $inv['user_id']         = $inv['user_id'] ? (int) $inv['user_id'] : null;
        $inv['shopping_amount'] = round((float) $inv['shopping_amount'], 2);
    }

    $distStmt = $pdo->prepare(
        "SELECT d.*,
                (SELECT COUNT(*) FROM investor_profit_payouts p WHERE p.distribution_id = d.id) AS total_payouts,
                (SELECT COUNT(*) FROM investor_profit_payouts p WHERE p.distribution_id = d.id AND p.status = 'paid') AS paid_count
         FROM investor_profit_distributions d
         WHERE d.business_id = :biz
         ORDER BY d.id DESC
         LIMIT 20"
    );
    $distStmt->execute([':biz' => $businessId]);
    $distributions = $distStmt->fetchAll(PDO::FETCH_ASSOC);

    $selectedDistId = (int) ($_GET['distribution_id'] ?? 0);
    $payouts = [];
    if ($selectedDistId > 0) {
        $pStmt = $pdo->prepare(
            'SELECT * FROM investor_profit_payouts WHERE distribution_id = :did ORDER BY slot_code ASC'
        );
        $pStmt->execute([':did' => $selectedDistId]);
        $payouts = $pStmt->fetchAll(PDO::FETCH_ASSOC);
    }

    // Auto-calculate net profit for the selected period (Sales - COGS - Expenses)
    $revStmt = $pdo->prepare(
        "SELECT
            COALESCE(SUM(tsl.quantity * tsl.unit_price_inc_tax), 0) AS sales_total,
            COALESCE(SUM(tsl.quantity * COALESCE(v.default_purchase_price, 0)), 0) AS cogs_total
         FROM transactions t
         INNER JOIN transaction_sell_lines tsl ON tsl.transaction_id = t.id
         LEFT JOIN variations v ON v.id = tsl.variation_id
         WHERE t.business_id = :biz
           AND t.type = 'sell'
           AND t.status = 'final'
           AND DATE(t.transaction_date) BETWEEN :sd AND :ed"
    );
    $revStmt->execute([':biz' => $businessId, ':sd' => $startDate, ':ed' => $endDate]);
    $revRow = $revStmt->fetch(PDO::FETCH_ASSOC) ?: ['sales_total' => 0, 'cogs_total' => 0];

    $expStmt = $pdo->prepare(
        "SELECT COALESCE(SUM(final_total), 0)
         FROM transactions
         WHERE business_id = :biz
           AND type = 'expense'
           AND status = 'final'
           AND DATE(transaction_date) BETWEEN :sd AND :ed"
    );
    $expStmt->execute([':biz' => $businessId, ':sd' => $startDate, ':ed' => $endDate]);
    $expensesTotal = (float) $expStmt->fetchColumn();

    $calculatedNetProfit = max(0.0, round((float) $revRow['sales_total'] - (float) $revRow['cogs_total'] - $expensesTotal, 2));

    Response::json([
        'start_date'             => $startDate,
        'end_date'               => $endDate,
        'calculated_net_profit'  => $calculatedNetProfit,
        'cumulative_distributed' => round($cumulativeDistributed, 2),
        'recovery_target'        => 2000000.0,
        'phase'                  => $phase,
        'fixed_pct'              => $fixedPct,
        'shopper_pct'            => $shopperPct,
        'company_pct'            => $companyPct,
        'investors'              => $investors,
        'distributions'          => $distributions,
        'payouts'                => $payouts,
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($authUser, 'investor.manage');
    $input  = Response::requestJson();
    $action = trim((string) ($input['action'] ?? 'create'));

    if ($action === 'create') {
        $startDate = trim((string) ($input['start_date'] ?? date('Y-01-01')));
        $endDate   = trim((string) ($input['end_date'] ?? date('Y-m-d')));
        $netProfit = max(0.0, (float) ($input['net_profit'] ?? 0));
        $note      = trim((string) ($input['note'] ?? ''));

        if ($netProfit <= 0) {
            Response::error('Net profit must be greater than 0.', 422);
        }

        $cumStmt = $pdo->prepare(
            'SELECT COALESCE(SUM(investor_pool), 0) FROM investor_profit_distributions WHERE business_id = :biz'
        );
        $cumStmt->execute([':biz' => $businessId]);
        $cumulative = (float) $cumStmt->fetchColumn();

        $phase      = $cumulative < 2000000.0 ? 1 : 2;
        $fixedPct   = 50.0;
        $shopperPct = $phase === 1 ? 30.0 : 10.0;
        $companyPct = $phase === 1 ? 20.0 : 40.0;

        $fixedPool    = $netProfit * ($fixedPct / 100.0);
        $shopperPool  = $netProfit * ($shopperPct / 100.0);
        $investorPool = $fixedPool + $shopperPool;
        $companyShare = $netProfit * ($companyPct / 100.0);

        $invStmt = $pdo->prepare(
            "SELECT i.id, i.slot_code, COALESCE(NULLIF(TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))), ''), i.slot_code) AS full_name, '' AS phone, i.contact_id,
                    COALESCE((
                        SELECT SUM(t.final_total)
                        FROM transactions t
                        WHERE t.business_id = :biz1
                          AND t.type = 'sell'
                          AND t.status = 'final'
                          AND t.contact_id = i.contact_id
                          AND DATE(t.transaction_date) BETWEEN :s1 AND :e1
                    ), 0) AS shopping_amount
             FROM investors i
             LEFT JOIN users u ON u.id = i.user_id
             WHERE i.status IN ('approved', 'active', 'verified')
               AND i.slot_code IS NOT NULL AND i.slot_code <> ''
             ORDER BY i.slot_code ASC"
        );
        $invStmt->execute([':biz1' => $businessId, ':s1' => $startDate, ':e1' => $endDate]);
        $investors = $invStmt->fetchAll(PDO::FETCH_ASSOC);

        if (count($investors) === 0) {
            Response::error('No active investor slots found.', 422);
        }

        $slotCount     = count($investors);
        $fixedPerSlot  = round($fixedPool / $slotCount, 2);
        $totalShopping = array_sum(array_map(static fn ($r) => (float) $r['shopping_amount'], $investors));

        $distId = Database::transaction(function (PDO $db) use (
            $businessId, $startDate, $endDate, $netProfit, $phase,
            $fixedPct, $shopperPct, $companyPct, $investorPool, $companyShare,
            $note, $authUser, $investors, $fixedPerSlot, $shopperPool, $totalShopping
        ): int {
            $db->prepare(
                'INSERT INTO investor_profit_distributions
                 (business_id, start_date, end_date, net_profit, phase, fixed_pct, shopper_pct, company_pct, investor_pool, company_share, note, created_by)
                 VALUES (:biz, :s, :e, :np, :ph, :fp, :sp, :cp, :ip, :cs, :note, :uid)'
            )->execute([
                ':biz'  => $businessId,
                ':s'    => $startDate,
                ':e'    => $endDate,
                ':np'   => $netProfit,
                ':ph'   => $phase,
                ':fp'   => $fixedPct,
                ':sp'   => $shopperPct,
                ':cp'   => $companyPct,
                ':ip'   => round($investorPool, 2),
                ':cs'   => round($companyShare, 2),
                ':note' => $note !== '' ? $note : null,
                ':uid'  => $authUser['id'],
            ]);
            $did = (int) $db->lastInsertId();

            $insP = $db->prepare(
                'INSERT INTO investor_profit_payouts
                 (distribution_id, investor_id, slot_code, full_name, phone, shopping_amount, fixed_amount, shopper_bonus, total_amount)
                 VALUES (:did, :iid, :slot, :name, :phone, :shop, :fixed, :bonus, :tot)'
            );
            foreach ($investors as $inv) {
                $shop  = (float) $inv['shopping_amount'];
                $bonus = $totalShopping > 0 ? round($shopperPool * ($shop / $totalShopping), 2) : 0.0;
                $tot   = round($fixedPerSlot + $bonus, 2);
                $insP->execute([
                    ':did'   => $did,
                    ':iid'   => (int) $inv['id'],
                    ':slot'  => (string) $inv['slot_code'],
                    ':name'  => (string) $inv['full_name'],
                    ':phone' => (string) $inv['phone'],
                    ':shop'  => round($shop, 2),
                    ':fixed' => $fixedPerSlot,
                    ':bonus' => $bonus,
                    ':tot'   => $tot,
                ]);
            }
            return $did;
        });

        Response::json(['message' => 'Profit distribution created.', 'distribution_id' => $distId], 201);
    }

    if ($action === 'mark_paid') {
        $payoutId = (int) ($input['payout_id'] ?? 0);
        $distId   = (int) ($input['distribution_id'] ?? 0);
        if ($payoutId > 0) {
            $pdo->prepare("UPDATE investor_profit_payouts SET status = 'paid', paid_at = NOW() WHERE id = :id")->execute([':id' => $payoutId]);
            $rowStmt = $pdo->prepare(
                'SELECT p.total_amount, p.slot_code, i.user_id
                 FROM investor_profit_payouts p
                 INNER JOIN investors i ON i.id = p.investor_id
                 WHERE p.id = :id LIMIT 1'
            );
            $rowStmt->execute([':id' => $payoutId]);
            $r = $rowStmt->fetch(PDO::FETCH_ASSOC);
            if ($r && !empty($r['user_id'])) {
                $amt = number_format((float) $r['total_amount'], 2);
                NotificationService::send(
                    $pdo,
                    $businessId,
                    'user',
                    (int) $r['user_id'],
                    'payment',
                    "লভ্যাংশ পরিশোধিত হয়েছে (৳{$amt})",
                    "Profit Dividend Paid (৳{$amt})",
                    "আপনার স্লট {$r['slot_code']}-এর লভ্যাংশ ৳{$amt} পরিশোধ করা হয়েছে।",
                    "Your profit dividend of ৳{$amt} for slot {$r['slot_code']} has been paid.",
                    '/investor'
                );
            }
            Response::json(['message' => 'Payout marked as paid.']);
        }
        if ($distId > 0) {
            $pdo->prepare("UPDATE investor_profit_payouts SET status = 'paid', paid_at = NOW() WHERE distribution_id = :did AND status = 'pending'")->execute([':did' => $distId]);
            Response::json(['message' => 'All pending payouts marked as paid.']);
        }
        Response::error('payout_id or distribution_id is required.', 422);
    }

    Response::error('Invalid action.', 422);
}

Response::error('Method not allowed.', 405);

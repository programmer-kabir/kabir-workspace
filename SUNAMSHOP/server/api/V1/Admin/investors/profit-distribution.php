<?php

declare(strict_types=1);

$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$authUser   = AuthMiddleware::requireAuth('admin');
$businessId = (int) ($authUser['business_id'] ?? 1);
$pdo        = Database::connection();

function pdValidateDateRange(string $startDate, string $endDate): array
{
    $isValid = static function (string $d): bool {
        if (preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $d, $m) !== 1) {
            return false;
        }
        return checkdate((int) $m[2], (int) $m[3], (int) $m[1]);
    };

    if (!$isValid($startDate) || !$isValid($endDate)) {
        Response::error('Invalid date format. Use YYYY-MM-DD.', 422);
    }
    if ($startDate > $endDate) {
        Response::error('start_date cannot be after end_date.', 422);
    }
    return [$startDate, $endDate];
}

function pdGetRecoveryTarget(PDO $pdo): float
{
    try {
        $val = $pdo->query('SELECT target_amount FROM investor_settings WHERE id = 1 LIMIT 1')->fetchColumn();
        $num = (float) ($val ?: 0);
        return $num > 0 ? $num : 2000000.0;
    } catch (Throwable) {
        return 2000000.0;
    }
}

function pdGetFyStartMonth(PDO $pdo, int $businessId): int
{
    try {
        $stmt = $pdo->prepare('SELECT fy_start_month FROM businesses WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $businessId]);
        $val = (int) ($stmt->fetchColumn() ?: 1);
        return max(1, min(12, $val));
    } catch (Throwable) {
        return 1;
    }
}

function pdComputePhaseConfig(
    float $cumulativeDistributed,
    float $recoveryTarget,
    float $netProfit = 0.0,
    float $totalShopping = 1.0
): array {
    if ($cumulativeDistributed >= $recoveryTarget) {
        return [
            'phase'          => 2,
            'is_split'       => false,
            'phase1_profit'  => 0.0,
            'phase2_profit'  => max(0.0, $netProfit),
            'fixed_pct'      => 50.0,
            'shopper_pct'    => 10.0,
            'company_pct'    => 40.0,
        ];
    }

    $remaining = round(max(0.0, $recoveryTarget - $cumulativeDistributed), 2);
    $p1Rate    = $totalShopping > 0 ? 0.80 : 0.50;
    if ($netProfit <= 0 || round($netProfit * $p1Rate, 2) <= $remaining) {
        return [
            'phase'          => 1,
            'is_split'       => false,
            'phase1_profit'  => max(0.0, $netProfit),
            'phase2_profit'  => 0.0,
            'fixed_pct'      => 50.0,
            'shopper_pct'    => 30.0,
            'company_pct'    => 20.0,
        ];
    }

    // Clause 6.2 Exact Boundary Split: Phase 1 (80:20) up to recovery target, Phase 2 (60:40) on remainder
    $p1Profit    = min($netProfit, round($remaining / $p1Rate, 2));
    $p2Profit    = max(0.0, round($netProfit - $p1Profit, 2));
    $shopperPool = round(($p1Profit * 0.30) + ($p2Profit * 0.10), 2);
    $fixedPct    = 50.0;
    $shopperPct  = round(($shopperPool / max(0.01, $netProfit)) * 100.0, 2);
    $companyPct  = round(100.0 - $fixedPct - $shopperPct, 2);

    return [
        'phase'          => 1,
        'is_split'       => true,
        'phase1_profit'  => $p1Profit,
        'phase2_profit'  => $p2Profit,
        'fixed_pct'      => $fixedPct,
        'shopper_pct'    => $shopperPct,
        'company_pct'    => $companyPct,
    ];
}

function pdCalculateNetProfitBreakdown(PDO $pdo, int $businessId, string $startDate, string $endDate): array
{
    // Net line revenue (after line discounts, excluding tax, net of linked returns) & weighted-average COGS (up to period end_date)
    $lineStmt = $pdo->prepare(
        "SELECT
            COALESCE(SUM(GREATEST(0, tsl.quantity - COALESCE(tsl.quantity_returned, 0)) * COALESCE(tsl.unit_price, 0)), 0) AS sales_net_lines,
            COALESCE(SUM(
                GREATEST(0, tsl.quantity - COALESCE(tsl.quantity_returned, 0)) * COALESCE(
                    (
                        SELECT SUM(pl.quantity * COALESCE(pl.purchase_price_inc_tax, pl.purchase_price, 0)) / NULLIF(SUM(pl.quantity), 0)
                        FROM purchase_lines pl
                        INNER JOIN transactions pt ON pt.id = pl.transaction_id
                        WHERE pt.business_id = :biz2
                          AND pt.type IN ('purchase', 'opening_stock')
                          AND pt.status = 'received'
                          AND DATE(pt.transaction_date) <= :ed2
                          AND pl.variation_id = tsl.variation_id
                          AND pl.quantity > 0
                    ),
                    v.default_purchase_price,
                    0
                )
            ), 0) AS cogs_total
         FROM transactions t
         INNER JOIN transaction_sell_lines tsl ON tsl.transaction_id = t.id
         LEFT JOIN variations v ON v.id = tsl.variation_id
         WHERE t.business_id = :biz
           AND t.type = 'sell'
           AND t.status = 'final'
           AND DATE(t.transaction_date) BETWEEN :sd AND :ed"
    );
    $lineStmt->execute([
        ':biz'  => $businessId,
        ':biz2' => $businessId,
        ':sd'   => $startDate,
        ':ed'   => $endDate,
        ':ed2'  => $endDate,
    ]);
    $lineRow = $lineStmt->fetch(PDO::FETCH_ASSOC) ?: ['sales_net_lines' => 0, 'cogs_total' => 0];

    // Order-level discounts (exact P&L parity — unprorated full invoice discount), reward credit discounts (Clause 4.2 loyalty expense), standalone sell returns, stock adjustments & expenses
    $rcColReady = false;
    try {
        $rcColReady = RewardCreditService::tablesReady($pdo);
    } catch (Throwable) {
        $rcColReady = false;
    }
    $rcDiscountExpr = $rcColReady
        ? "COALESCE(SUM(CASE WHEN t.type = 'sell' AND t.status = 'final' THEN GREATEST(0, COALESCE(t.reward_credit_discount, 0)) ELSE 0 END), 0)"
        : "0";

    $txStmt = $pdo->prepare(
        "SELECT
            COALESCE(SUM(CASE
                WHEN t.type = 'sell' AND t.status = 'final' THEN
                    (CASE WHEN t.discount_type = 'percentage'
                        THEN t.total_before_tax * LEAST(100, GREATEST(0, COALESCE(t.discount_amount, 0))) / 100
                        ELSE GREATEST(0, COALESCE(t.discount_amount, 0))
                    END)
                ELSE 0
            END), 0) AS sell_discount,
            {$rcDiscountExpr} AS reward_credit_discount,
            COALESCE(SUM(CASE
                WHEN t.type = 'sell' AND t.status = 'final' THEN GREATEST(0, COALESCE(t.shipping_charges, 0))
                ELSE 0
            END), 0) AS sell_shipping,
            COALESCE(SUM(CASE
                WHEN t.type = 'sell_return' AND t.return_parent_id IS NULL THEN
                    GREATEST(0, t.total_before_tax - (CASE WHEN t.discount_type = 'percentage'
                        THEN t.total_before_tax * LEAST(100, GREATEST(0, COALESCE(t.discount_amount, 0))) / 100
                        ELSE GREATEST(0, COALESCE(t.discount_amount, 0))
                    END))
                ELSE 0
            END), 0) AS standalone_returns,
            COALESCE(SUM(CASE
                WHEN t.type = 'stock_adjustment' AND COALESCE(t.sub_type, 'decrease') = 'decrease' THEN t.final_total
                ELSE 0
            END), 0) AS stock_adjustment_loss,
            COALESCE(SUM(CASE
                WHEN t.type = 'stock_adjustment' THEN COALESCE(t.total_amount_recovered, 0)
                ELSE 0
            END), 0) AS stock_adjustment_recovered,
            COALESCE(SUM(CASE
                WHEN t.type = 'expense' THEN t.final_total
                ELSE 0
            END), 0) AS expenses_total
         FROM transactions t
         WHERE t.business_id = :biz
           AND DATE(t.transaction_date) BETWEEN :sd AND :ed"
    );
    $txStmt->execute([':biz' => $businessId, ':sd' => $startDate, ':ed' => $endDate]);
    $txRow = $txStmt->fetch(PDO::FETCH_ASSOC) ?: [];

    $salesNetLines   = round((float) ($lineRow['sales_net_lines'] ?? 0), 2);
    $cogsTotal       = round((float) ($lineRow['cogs_total'] ?? 0), 2);
    $sellDiscount    = round((float) ($txRow['sell_discount'] ?? 0), 2);
    $rcDiscount      = round((float) ($txRow['reward_credit_discount'] ?? 0), 2);
    $sellShipping    = round((float) ($txRow['sell_shipping'] ?? 0), 2);
    $standaloneRet   = round((float) ($txRow['standalone_returns'] ?? 0), 2);
    $stockAdjNet     = round(
        max(0.0, (float) ($txRow['stock_adjustment_loss'] ?? 0) - (float) ($txRow['stock_adjustment_recovered'] ?? 0)),
        2
    );
    $expensesTotal   = round((float) ($txRow['expenses_total'] ?? 0), 2);

    $rawNetProfit = round($salesNetLines + $sellShipping - $sellDiscount - $rcDiscount - $standaloneRet - $cogsTotal - $stockAdjNet - $expensesTotal, 2);
    $netProfit    = max(0.0, $rawNetProfit);

    return [
        'sales_net_lines'        => $salesNetLines,
        'sell_shipping'          => $sellShipping,
        'sell_discount'          => $sellDiscount,
        'reward_credit_discount' => $rcDiscount,
        'standalone_returns'     => $standaloneRet,
        'cogs_total'             => $cogsTotal,
        'stock_adj_net'          => $stockAdjNet,
        'expenses_total'         => $expensesTotal,
        'raw_net_profit'         => $rawNetProfit,
        'net_profit'             => $netProfit,
    ];
}

function pdFetchActiveInvestors(PDO $pdo, int $businessId, string $startDate, string $endDate): array
{
    $stmt = $pdo->prepare(
        "SELECT
            i.id,
            i.slot_code,
            COALESCE(
                NULLIF(TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))), ''),
                i.slot_code
            ) AS full_name,
            COALESCE(u.phone, '') AS phone,
            i.user_id,
            GREATEST(0, COALESCE((
                SELECT SUM(
                    CASE
                        WHEN t.type = 'sell' AND t.status = 'final' THEN t.final_total
                        WHEN t.type = 'sell_return' AND t.status = 'final' THEN -t.final_total
                        ELSE 0
                    END
                )
                FROM transactions t
                INNER JOIN contacts c ON c.id = t.contact_id
                WHERE t.business_id = :biz1
                  AND c.business_id = :biz2
                  AND c.user_id = i.user_id
                  AND i.user_id IS NOT NULL
                  AND t.type IN ('sell', 'sell_return')
                  AND DATE(t.transaction_date) BETWEEN :s1 AND :e1
            ), 0)) AS shopping_amount
         FROM investors i
         LEFT JOIN users u ON u.id = i.user_id
         WHERE i.status = 'approved'
           AND i.slot_code IS NOT NULL
           AND i.slot_code <> ''
         ORDER BY i.slot_code ASC, i.id ASC"
    );
    $stmt->execute([
        ':biz1' => $businessId,
        ':biz2' => $businessId,
        ':s1'   => $startDate,
        ':e1'   => $endDate,
    ]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($rows as &$inv) {
        $inv['id']              = (int) $inv['id'];
        $inv['user_id']         = $inv['user_id'] !== null ? (int) $inv['user_id'] : null;
        $inv['phone']           = (string) ($inv['phone'] ?? '');
        $inv['shopping_amount'] = round((float) $inv['shopping_amount'], 2);
    }
    unset($inv);

    return $rows;
}

function pdComputeAllocations(
    array $investors,
    float $netProfit,
    float $fixedPct,
    float $shopperPct,
    ?array $phaseCfg = null
): array {
    $slotCount     = count($investors);
    $totalShopping = round(array_sum(array_map(static fn (array $r): float => (float) $r['shopping_amount'], $investors)), 2);

    if ($phaseCfg !== null && !empty($phaseCfg['is_split'])) {
        $p1Profit    = (float) ($phaseCfg['phase1_profit'] ?? 0.0);
        $p2Profit    = (float) ($phaseCfg['phase2_profit'] ?? 0.0);
        $fixedPool   = round($netProfit * 0.50, 2);
        $shopperPool = round(($p1Profit * 0.30) + ($p2Profit * 0.10), 2);
    } else {
        $fixedPool   = round($netProfit * ($fixedPct / 100.0), 2);
        $shopperPool = round($netProfit * ($shopperPct / 100.0), 2);
    }

    $activeShopperPool  = $totalShopping > 0 ? $shopperPool : 0.0;
    $unallocatedShopper = $totalShopping > 0 ? 0.0 : $shopperPool;
    $investorPool       = $slotCount > 0 ? round($fixedPool + $activeShopperPool, 2) : 0.0;
    $companyShare       = round($netProfit - $investorPool, 2);

    $allocations = [];
    if ($slotCount > 0) {
        $fixedCents        = (int) round($fixedPool * 100);
        $baseFixedCents    = intdiv($fixedCents, $slotCount);
        $fixedRemainder    = $fixedCents - ($baseFixedCents * $slotCount);

        $shopperCents      = (int) round($activeShopperPool * 100);
        $allocatedShopCents = 0;
        $topShopperIdx     = 0;
        $topShopping       = -1.0;

        foreach ($investors as $idx => $inv) {
            $shop = (float) $inv['shopping_amount'];
            if ($shop > $topShopping) {
                $topShopping   = $shop;
                $topShopperIdx = $idx;
            }
            $rowFixedCents = $baseFixedCents + ($idx === $slotCount - 1 ? $fixedRemainder : 0);
            $rowShopCents  = ($totalShopping > 0 && $shop > 0)
                ? (int) floor($shopperCents * ($shop / $totalShopping))
                : 0;
            $allocatedShopCents += $rowShopCents;

            $allocations[] = [
                'id'              => (int) $inv['id'],
                'user_id'         => $inv['user_id'],
                'slot_code'       => (string) $inv['slot_code'],
                'full_name'       => (string) $inv['full_name'],
                'phone'           => (string) $inv['phone'],
                'shopping_amount' => round($shop, 2),
                'fixed_cents'     => $rowFixedCents,
                'shop_cents'      => $rowShopCents,
            ];
        }

        if ($totalShopping > 0) {
            $shopRemainder = $shopperCents - $allocatedShopCents;
            if ($shopRemainder !== 0 && isset($allocations[$topShopperIdx])) {
                $allocations[$topShopperIdx]['shop_cents'] += $shopRemainder;
            }
        }

        foreach ($allocations as &$a) {
            $a['fixed_amount']  = round($a['fixed_cents'] / 100, 2);
            $a['shopper_bonus'] = round($a['shop_cents'] / 100, 2);
            $a['total_amount']  = round(($a['fixed_cents'] + $a['shop_cents']) / 100, 2);
            unset($a['fixed_cents'], $a['shop_cents']);
        }
        unset($a);
    }

    return [
        'slot_count'           => $slotCount,
        'total_shopping'       => $totalShopping,
        'fixed_pool'           => $fixedPool,
        'shopper_pool'         => $shopperPool,
        'active_shopper_pool'  => $activeShopperPool,
        'unallocated_shopper'  => $unallocatedShopper,
        'investor_pool'        => $investorPool,
        'company_share'        => $companyShare,
        'allocations'          => $allocations,
    ];
}

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['investor.view', 'investor.manage']);
    [$startDate, $endDate] = pdValidateDateRange(
        trim((string) ($_GET['start_date'] ?? date('Y-m-01'))),
        trim((string) ($_GET['end_date'] ?? date('Y-m-t')))
    );

    $fyStartMonth   = pdGetFyStartMonth($pdo, $businessId);
    $recoveryTarget = pdGetRecoveryTarget($pdo);
    $cumStmt = $pdo->prepare(
        'SELECT COALESCE(SUM(investor_pool), 0) FROM investor_profit_distributions WHERE business_id = :biz'
    );
    $cumStmt->execute([':biz' => $businessId]);
    $cumulativeDistributed = round((float) $cumStmt->fetchColumn(), 2);

    $breakdown     = pdCalculateNetProfitBreakdown($pdo, $businessId, $startDate, $endDate);
    $investors     = pdFetchActiveInvestors($pdo, $businessId, $startDate, $endDate);
    $totalShopPrev = round(array_sum(array_map(static fn (array $r): float => (float) $r['shopping_amount'], $investors)), 2);
    $phaseCfg      = pdComputePhaseConfig($cumulativeDistributed, $recoveryTarget, $breakdown['net_profit'], $totalShopPrev);
    $preview       = pdComputeAllocations(
        $investors,
        $breakdown['net_profit'],
        $phaseCfg['fixed_pct'],
        $phaseCfg['shopper_pct'],
        $phaseCfg
    );

    $distStmt = $pdo->prepare(
        "SELECT d.*,
                (SELECT COUNT(*) FROM investor_profit_payouts p WHERE p.distribution_id = d.id) AS total_payouts,
                (SELECT COUNT(*) FROM investor_profit_payouts p WHERE p.distribution_id = d.id AND p.status = 'paid') AS paid_count
         FROM investor_profit_distributions d
         WHERE d.business_id = :biz
         ORDER BY d.id DESC
         LIMIT 60"
    );
    $distStmt->execute([':biz' => $businessId]);
    $distributions = $distStmt->fetchAll(PDO::FETCH_ASSOC);

    $lockStmt = $pdo->prepare(
        'SELECT id FROM investor_profit_distributions WHERE business_id = :biz AND start_date <= :e AND end_date >= :s LIMIT 1'
    );
    $lockStmt->execute([':biz' => $businessId, ':s' => $startDate, ':e' => $endDate]);
    $lockedDistId = (int) ($lockStmt->fetchColumn() ?: 0);

    $selectedDistId = (int) ($_GET['distribution_id'] ?? 0);
    $payouts = [];
    if ($selectedDistId > 0) {
        $pStmt = $pdo->prepare(
            'SELECT p.*
             FROM investor_profit_payouts p
             INNER JOIN investor_profit_distributions d ON d.id = p.distribution_id
             WHERE p.distribution_id = :did
               AND d.business_id = :biz
             ORDER BY p.slot_code ASC, p.id ASC'
        );
        $pStmt->execute([':did' => $selectedDistId, ':biz' => $businessId]);
        $payouts = $pStmt->fetchAll(PDO::FETCH_ASSOC);
    }

    Response::json([
        'start_date'             => $startDate,
        'end_date'               => $endDate,
        'fy_start_month'         => $fyStartMonth,
        'calculated_net_profit'  => $breakdown['net_profit'],
        'profit_breakdown'       => $breakdown,
        'is_period_locked'       => $lockedDistId > 0,
        'locked_distribution_id' => $lockedDistId > 0 ? $lockedDistId : null,
        'cumulative_distributed' => $cumulativeDistributed,
        'recovery_target'        => $recoveryTarget,
        'phase'                  => $phaseCfg['phase'],
        'is_split_phase'         => !empty($phaseCfg['is_split']),
        'phase1_profit'          => $phaseCfg['phase1_profit'] ?? 0.0,
        'phase2_profit'          => $phaseCfg['phase2_profit'] ?? 0.0,
        'fixed_pct'              => $phaseCfg['fixed_pct'],
        'shopper_pct'            => $phaseCfg['shopper_pct'],
        'company_pct'            => $phaseCfg['company_pct'],
        'preview_summary'        => [
            'slot_count'          => $preview['slot_count'],
            'total_shopping'      => $preview['total_shopping'],
            'fixed_pool'          => $preview['fixed_pool'],
            'shopper_pool'        => $preview['shopper_pool'],
            'active_shopper_pool' => $preview['active_shopper_pool'],
            'unallocated_shopper' => $preview['unallocated_shopper'],
            'investor_pool'       => $preview['investor_pool'],
            'company_share'       => $preview['company_share'],
        ],
        'investors'              => $preview['allocations'],
        'distributions'          => $distributions,
        'payouts'                => $payouts,
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($authUser, 'investor.manage');
    $input  = Response::requestJson();
    $action = trim((string) ($input['action'] ?? 'create'));

    if ($action === 'create') {
        [$startDate, $endDate] = pdValidateDateRange(
            trim((string) ($input['start_date'] ?? date('Y-m-01'))),
            trim((string) ($input['end_date'] ?? date('Y-m-t')))
        );
        $note = mb_substr(trim((string) ($input['note'] ?? '')), 0, 255);

        $recoveryTarget = pdGetRecoveryTarget($pdo);

        try {
            $result = Database::transaction(function (PDO $db) use (
            $businessId, $startDate, $endDate, $note, $authUser, $recoveryTarget
        ): array {
            // Prevent overlapping distributions for the same business & period
            $dupStmt = $db->prepare(
                'SELECT id FROM investor_profit_distributions
                 WHERE business_id = :biz AND start_date <= :e AND end_date >= :s
                 LIMIT 1 FOR UPDATE'
            );
            $dupStmt->execute([':biz' => $businessId, ':s' => $startDate, ':e' => $endDate]);
            if ($dupStmt->fetchColumn()) {
                throw new RuntimeException('OVERLAP_LOCKED');
            }

            // Lock existing distributions for consistent phase determination
            $cumStmt = $db->prepare(
                'SELECT investor_pool FROM investor_profit_distributions WHERE business_id = :biz FOR UPDATE'
            );
            $cumStmt->execute([':biz' => $businessId]);
            $cumulative = 0.0;
            foreach ($cumStmt->fetchAll(PDO::FETCH_COLUMN) as $poolVal) {
                $cumulative += (float) $poolVal;
            }

            // Always recalculate net profit server-side (never trust client-submitted amount)
            $breakdown = pdCalculateNetProfitBreakdown($db, $businessId, $startDate, $endDate);
            $netProfit = $breakdown['net_profit'];
            if ($netProfit <= 0) {
                throw new RuntimeException('NO_PROFIT');
            }

            $investors = pdFetchActiveInvestors($db, $businessId, $startDate, $endDate);
            if (count($investors) === 0) {
                throw new RuntimeException('NO_INVESTORS');
            }

            $totalShopCalc = round(array_sum(array_map(static fn (array $r): float => (float) $r['shopping_amount'], $investors)), 2);
            $phaseCfg = pdComputePhaseConfig($cumulative, $recoveryTarget, $netProfit, $totalShopCalc);
            $calc     = pdComputeAllocations(
                $investors,
                $netProfit,
                $phaseCfg['fixed_pct'],
                $phaseCfg['shopper_pct'],
                $phaseCfg
            );

            $db->prepare(
                'INSERT INTO investor_profit_distributions
                 (business_id, start_date, end_date, net_profit, phase, fixed_pct, shopper_pct, company_pct, investor_pool, company_share, note, created_by)
                 VALUES (:biz, :s, :e, :np, :ph, :fp, :sp, :cp, :ip, :cs, :note, :uid)'
            )->execute([
                ':biz'  => $businessId,
                ':s'    => $startDate,
                ':e'    => $endDate,
                ':np'   => $netProfit,
                ':ph'   => $phaseCfg['phase'],
                ':fp'   => $phaseCfg['fixed_pct'],
                ':sp'   => $phaseCfg['shopper_pct'],
                ':cp'   => $phaseCfg['company_pct'],
                ':ip'   => $calc['investor_pool'],
                ':cs'   => $calc['company_share'],
                ':note' => $note !== '' ? $note : null,
                ':uid'  => (int) $authUser['id'],
            ]);
            $did = (int) $db->lastInsertId();

            $insP = $db->prepare(
                'INSERT INTO investor_profit_payouts
                 (distribution_id, investor_id, slot_code, full_name, phone, shopping_amount, fixed_amount, shopper_bonus, total_amount)
                 VALUES (:did, :iid, :slot, :name, :phone, :shop, :fixed, :bonus, :tot)'
            );
            foreach ($calc['allocations'] as $alloc) {
                $insP->execute([
                    ':did'   => $did,
                    ':iid'   => $alloc['id'],
                    ':slot'  => $alloc['slot_code'],
                    ':name'  => $alloc['full_name'],
                    ':phone' => $alloc['phone'],
                    ':shop'  => $alloc['shopping_amount'],
                    ':fixed' => $alloc['fixed_amount'],
                    ':bonus' => $alloc['shopper_bonus'],
                    ':tot'   => $alloc['total_amount'],
                ]);
            }

            InvestorService::writeAuditLog($db, (int) $authUser['id'], 'profit_distribution_created', null, [
                'distribution_id'     => $did,
                'start_date'          => $startDate,
                'end_date'            => $endDate,
                'net_profit'          => $netProfit,
                'phase'               => $phaseCfg['phase'],
                'investor_pool'       => $calc['investor_pool'],
                'company_share'       => $calc['company_share'],
                'unallocated_shopper' => $calc['unallocated_shopper'],
                'slot_count'          => $calc['slot_count'],
            ]);

            return [
                'distribution_id' => $did,
                'investor_pool'   => $calc['investor_pool'],
                'company_share'   => $calc['company_share'],
                'slot_count'      => $calc['slot_count'],
            ];
            });
        } catch (RuntimeException $e) {
            if ($e->getMessage() === 'OVERLAP_LOCKED') {
                Response::error('An overlapping profit distribution period is already saved and locked.', 409);
            }
            if ($e->getMessage() === 'NO_PROFIT') {
                Response::error('Calculated net profit for this period must be greater than 0.', 422);
            }
            if ($e->getMessage() === 'NO_INVESTORS') {
                Response::error('No active investor slots found.', 422);
            }
            throw $e;
        }

        Response::json([
            'message'         => 'Profit distribution created and locked.',
            'distribution_id' => $result['distribution_id'],
            'investor_pool'   => $result['investor_pool'],
            'company_share'   => $result['company_share'],
            'slot_count'      => $result['slot_count'],
        ], 201);
    }

    if ($action === 'mark_paid') {
        $payoutId  = (int) ($input['payout_id'] ?? 0);
        $distId    = (int) ($input['distribution_id'] ?? 0);
        $accountId = !empty($input['account_id']) ? (int) $input['account_id'] : 0;

        if ($accountId > 0) {
            AccountService::validateAccountId($pdo, $businessId, $accountId, false);
        }

        if ($payoutId > 0) {
            $rowStmt = $pdo->prepare(
                "SELECT p.id, p.investor_id, p.distribution_id, p.total_amount, p.slot_code, p.full_name, p.phone, p.status, i.user_id
                 FROM investor_profit_payouts p
                 INNER JOIN investor_profit_distributions d ON d.id = p.distribution_id
                 INNER JOIN investors i ON i.id = p.investor_id
                 WHERE p.id = :id AND d.business_id = :biz
                 LIMIT 1"
            );
            $rowStmt->execute([':id' => $payoutId, ':biz' => $businessId]);
            $r = $rowStmt->fetch(PDO::FETCH_ASSOC);

            if (!$r) {
                Response::error('Payout record not found.', 404);
            }
            if (($r['status'] ?? '') === 'paid') {
                Response::json(['message' => 'Payout is already marked as paid.']);
            }

            try {
                $didUpdate = Database::transaction(function (PDO $db) use ($payoutId, $businessId, $accountId, $r, $authUser): bool {
                    $upd = $db->prepare(
                        "UPDATE investor_profit_payouts p
                         INNER JOIN investor_profit_distributions d ON d.id = p.distribution_id
                         SET p.status = 'paid', p.paid_at = NOW()
                         WHERE p.id = :id AND d.business_id = :biz AND p.status = 'pending'"
                    );
                    $upd->execute([':id' => $payoutId, ':biz' => $businessId]);
                    if ($upd->rowCount() <= 0) {
                        return false;
                    }
                    if ($accountId > 0 && class_exists('CashLedgerService') && CashLedgerService::tablesReady($db) && (float) $r['total_amount'] > 0) {
                        CashLedgerService::recordEntry($db, $businessId, [
                            'direction'    => 'out',
                            'category'     => 'investor_dividend',
                            'account_id'   => $accountId,
                            'source_key'   => 'inv_div:' . $payoutId,
                            'source_ref'   => (string) $r['slot_code'],
                            'party_type'   => 'investor',
                            'party_id'     => (int) $r['investor_id'],
                            'party_name'   => (string) ($r['full_name'] ?? 'Investor'),
                            'party_phone'  => (string) ($r['phone'] ?? ''),
                            'amount'       => (float) $r['total_amount'],
                            'entry_date'   => date('Y-m-d H:i:s'),
                            'note'         => "Profit dividend payout (Dist #{$r['distribution_id']}, {$r['slot_code']})",
                            'created_by'   => (int) $authUser['id'],
                            'force_status' => 'approved',
                        ]);
                    }
                    InvestorService::writeAuditLog($db, (int) $authUser['id'], 'profit_payout_paid', (int) $r['investor_id'], [
                        'payout_id'       => $payoutId,
                        'distribution_id' => (int) $r['distribution_id'],
                        'slot_code'       => (string) $r['slot_code'],
                        'amount'          => (float) $r['total_amount'],
                        'account_id'      => $accountId > 0 ? $accountId : null,
                    ]);
                    return true;
                });
            } catch (RuntimeException $e) {
                if (str_starts_with($e->getMessage(), 'INSUFFICIENT_BALANCE:')) {
                    $bal = substr($e->getMessage(), strlen('INSUFFICIENT_BALANCE:'));
                    Response::error("Insufficient balance in selected payment account (Available: ৳{$bal}).", 422);
                }
                throw $e;
            }

            if ($didUpdate && !empty($r['user_id'])) {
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
            $dChk = $pdo->prepare(
                'SELECT id FROM investor_profit_distributions WHERE id = :did AND business_id = :biz LIMIT 1'
            );
            $dChk->execute([':did' => $distId, ':biz' => $businessId]);
            if (!$dChk->fetchColumn()) {
                Response::error('Distribution record not found.', 404);
            }

            try {
                $bulkRes = Database::transaction(function (PDO $db) use ($distId, $businessId, $accountId, $authUser): array {
                    $pendingStmt = $db->prepare(
                        "SELECT p.id, p.investor_id, p.total_amount, p.slot_code, p.full_name, p.phone, i.user_id
                         FROM investor_profit_payouts p
                         INNER JOIN investor_profit_distributions d ON d.id = p.distribution_id
                         INNER JOIN investors i ON i.id = p.investor_id
                         WHERE p.distribution_id = :did AND d.business_id = :biz AND p.status = 'pending'
                         FOR UPDATE"
                    );
                    $pendingStmt->execute([':did' => $distId, ':biz' => $businessId]);
                    $pendingRows = $pendingStmt->fetchAll(PDO::FETCH_ASSOC);
                    if (count($pendingRows) === 0) {
                        return ['rows' => [], 'count' => 0];
                    }
                    $upd = $db->prepare(
                        "UPDATE investor_profit_payouts p
                         INNER JOIN investor_profit_distributions d ON d.id = p.distribution_id
                         SET p.status = 'paid', p.paid_at = NOW()
                         WHERE p.distribution_id = :did AND d.business_id = :biz AND p.status = 'pending'"
                    );
                    $upd->execute([':did' => $distId, ':biz' => $businessId]);
                    if ($accountId > 0 && class_exists('CashLedgerService') && CashLedgerService::tablesReady($db)) {
                        foreach ($pendingRows as $pr) {
                            if ((float) ($pr['total_amount'] ?? 0) > 0) {
                                CashLedgerService::recordEntry($db, $businessId, [
                                    'direction'    => 'out',
                                    'category'     => 'investor_dividend',
                                    'account_id'   => $accountId,
                                    'source_key'   => 'inv_div:' . (int) $pr['id'],
                                    'source_ref'   => (string) $pr['slot_code'],
                                    'party_type'   => 'investor',
                                    'party_id'     => (int) $pr['investor_id'],
                                    'party_name'   => (string) ($pr['full_name'] ?? 'Investor'),
                                    'party_phone'  => (string) ($pr['phone'] ?? ''),
                                    'amount'       => (float) $pr['total_amount'],
                                    'entry_date'   => date('Y-m-d H:i:s'),
                                    'note'         => "Profit dividend payout (Dist #{$distId}, {$pr['slot_code']})",
                                    'created_by'   => (int) $authUser['id'],
                                    'force_status' => 'approved',
                                ]);
                            }
                        }
                    }
                    return ['rows' => $pendingRows, 'count' => $upd->rowCount()];
                });
            } catch (RuntimeException $e) {
                if (str_starts_with($e->getMessage(), 'INSUFFICIENT_BALANCE:')) {
                    $bal = substr($e->getMessage(), strlen('INSUFFICIENT_BALANCE:'));
                    Response::error("Insufficient balance in selected payment account (Available: ৳{$bal}).", 422);
                }
                throw $e;
            }
            $pendingRows = $bulkRes['rows'];
            $paidCount   = $bulkRes['count'];
            if ($paidCount === 0) {
                Response::json(['message' => 'No pending payouts left for this distribution.', 'paid_count' => 0]);
            }

            InvestorService::writeAuditLog($pdo, (int) $authUser['id'], 'profit_distribution_mark_all_paid', null, [
                'distribution_id' => $distId,
                'paid_count'      => $paidCount,
                'account_id'      => $accountId > 0 ? $accountId : null,
            ]);

            foreach ($pendingRows as $r) {
                if (!empty($r['user_id'])) {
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
            }

            Response::json(['message' => "{$paidCount} pending payouts marked as paid.", 'paid_count' => $paidCount]);
        }

        Response::error('payout_id or distribution_id is required.', 422);
    }

    if ($action === 'delete') {
        $distId = (int) ($input['distribution_id'] ?? 0);
        if ($distId <= 0) {
            Response::error('distribution_id is required.', 422);
        }

        try {
            $deleted = Database::transaction(function (PDO $db) use ($distId, $businessId, $authUser): array {
                $dStmt = $db->prepare(
                    'SELECT id, start_date, end_date, net_profit, investor_pool
                     FROM investor_profit_distributions
                     WHERE id = :did AND business_id = :biz
                     LIMIT 1 FOR UPDATE'
                );
                $dStmt->execute([':did' => $distId, ':biz' => $businessId]);
                $dist = $dStmt->fetch(PDO::FETCH_ASSOC);
                if (!$dist) {
                    throw new RuntimeException('NOT_FOUND');
                }

                $paidStmt = $db->prepare(
                    "SELECT COUNT(*) FROM investor_profit_payouts WHERE distribution_id = :did AND status = 'paid' FOR UPDATE"
                );
                $paidStmt->execute([':did' => $distId]);
                if ((int) $paidStmt->fetchColumn() > 0) {
                    throw new RuntimeException('HAS_PAID');
                }

                $db->prepare('DELETE FROM investor_profit_payouts WHERE distribution_id = :did')
                    ->execute([':did' => $distId]);
                $db->prepare('DELETE FROM investor_profit_distributions WHERE id = :did AND business_id = :biz')
                    ->execute([':did' => $distId, ':biz' => $businessId]);

                InvestorService::writeAuditLog($db, (int) $authUser['id'], 'profit_distribution_deleted', null, [
                    'distribution_id' => $distId,
                    'start_date'      => (string) $dist['start_date'],
                    'end_date'        => (string) $dist['end_date'],
                    'net_profit'      => (float) $dist['net_profit'],
                    'investor_pool'   => (float) $dist['investor_pool'],
                ]);

                return $dist;
            });
        } catch (RuntimeException $e) {
            if ($e->getMessage() === 'NOT_FOUND') {
                Response::error('Distribution record not found.', 404);
            }
            if ($e->getMessage() === 'HAS_PAID') {
                Response::error('Cannot delete a distribution that already has paid payouts.', 409);
            }
            throw $e;
        }

        Response::json([
            'message'         => "Distribution #{$deleted['id']} ({$deleted['start_date']} to {$deleted['end_date']}) deleted.",
            'distribution_id' => (int) $deleted['id'],
        ]);
    }

    Response::error('Invalid action.', 422);
}

Response::error('Method not allowed.', 405);

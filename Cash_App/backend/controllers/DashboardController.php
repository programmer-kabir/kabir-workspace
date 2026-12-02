<?php
/**
 * My Cash — Enterprise Full Monitoring Board Controller
 */

require_once dirname(__DIR__) . '/services/LedgerService.php';

class DashboardController
{
    public static function monitor(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $month = trim((string) ($_GET['month'] ?? date('Y-m')));
        if (!preg_match('/^\d{4}-\d{2}$/', $month)) {
            $month = date('Y-m');
        }

        $monthStart = "{$month}-01 00:00:00";
        $monthEnd = date('Y-m-t 23:59:59', strtotime("{$month}-01"));
        $daysInMonth = (int) date('t', strtotime("{$month}-01"));
        $isCurrentMonth = ($month === date('Y-m'));
        $elapsedDays = $isCurrentMonth ? max(1, (int) date('j')) : $daysInMonth;

        // 1. Wallets Breakdown
        $wStmt = $pdo->prepare(
            'SELECT id, name, wallet_type, balance, credit_limit, billing_day, due_day, cashout_fee_percent, account_last4
             FROM wallets
             WHERE user_id = :uid AND deleted_at IS NULL AND is_active = 1
             ORDER BY FIELD(wallet_type, "cash", "mfs", "bank", "credit_card"), id ASC'
        );
        $wStmt->execute([':uid' => $userId]);
        $wallets = $wStmt->fetchAll();

        $liquidCash = 0.0;
        $cardDue = 0.0;
        $alerts = [];
        $todayDay = (int) date('j');

        foreach ($wallets as $w) {
            $bal = (float) $w['balance'];
            if ($w['wallet_type'] === 'credit_card') {
                $cardDue += $bal;
                if ($bal > 0 && !empty($w['due_day'])) {
                    $diff = (int) $w['due_day'] - $todayDay;
                    if ($diff >= 0 && $diff <= 7) {
                        $alerts[] = [
                            'type' => 'credit_card_due',
                            'severity' => $diff <= 2 ? 'danger' : 'warning',
                            'title' => "{$w['name']} কার্ড বিল বকেয়া ৳" . number_format($bal, 0),
                            'detail' => "পরিশোধের তারিখ: মাসের {$w['due_day']} তারিখ",
                            'target_tab' => 'transactions',
                        ];
                    }
                }
            } else {
                $liquidCash += $bal;
            }
        }

        // 2. Loans & Shop Baki Summary
        $khata = LedgerService::getSummaryTotals($pdo, $userId);

        // 3. Savings & Deposits/Assets
        $savStmt = $pdo->prepare(
            "SELECT COALESCE(SUM(current_amount), 0) FROM savings_goals WHERE user_id = :uid AND deleted_at IS NULL AND status != 'broken'"
        );
        $savStmt->execute([':uid' => $userId]);
        $totalSavings = round((float) $savStmt->fetchColumn(), 2);

        $astStmt = $pdo->prepare(
            "SELECT
                COALESCE(SUM(CASE WHEN asset_type = 'security_deposit' AND status = 'active' THEN current_value ELSE 0 END), 0) AS deposits,
                COALESCE(SUM(CASE WHEN asset_type != 'security_deposit' AND status = 'active' THEN current_value ELSE 0 END), 0) AS assets
             FROM deposits_assets
             WHERE user_id = :uid AND deleted_at IS NULL"
        );
        $astStmt->execute([':uid' => $userId]);
        $astRow = $astStmt->fetch() ?: ['deposits' => 0, 'assets' => 0];
        $activeDeposits = round((float) $astRow['deposits'], 2);
        $activeAssets = round((float) $astRow['assets'], 2);

        // 4. EMI Remaining Payable
        $emiStmt = $pdo->prepare(
            "SELECT id, title, lender_name, installment_amount, total_payable, paid_amount, next_due_date
             FROM emi_loans
             WHERE user_id = :uid AND deleted_at IS NULL AND status = 'active'"
        );
        $emiStmt->execute([':uid' => $userId]);
        $remainingEmi = 0.0;
        $sevenDaysLater = date('Y-m-d', strtotime('+7 days'));
        foreach ($emiStmt->fetchAll() as $emi) {
            $rem = max(0, round((float) $emi['total_payable'] - (float) $emi['paid_amount'], 2));
            $remainingEmi += $rem;
            if ($emi['next_due_date'] <= $sevenDaysLater) {
                $isOverdue = $emi['next_due_date'] < date('Y-m-d');
                $alerts[] = [
                    'type' => 'emi_due',
                    'severity' => $isOverdue ? 'danger' : 'warning',
                    'title' => "EMI কিস্তি: {$emi['title']} (৳" . number_format((float) $emi['installment_amount'], 0) . ")",
                    'detail' => $isOverdue ? "তারিখ পার হয়েছে ({$emi['next_due_date']})" : "পরবর্তী তারিখ: {$emi['next_due_date']}",
                    'target_tab' => 'more',
                ];
            }
        }

        // Totals & Net Worth
        $totalReceivables = round($khata['loan_receivable'] + $khata['shop_advance'] + $khata['customer_due'] + $activeDeposits, 2);
        $totalLiabilities = round($khata['loan_payable'] + $khata['shop_baki'] + $cardDue + $remainingEmi, 2);
        $netWorth = round(($liquidCash + $totalSavings + $activeAssets + $totalReceivables) - $totalLiabilities, 2);

        // 5. Current Month Cashflow & Burn Rate
        $flowStmt = $pdo->prepare(
            "SELECT
                COALESCE(SUM(CASE WHEN tx_type = 'income' THEN amount ELSE 0 END), 0) AS income,
                COALESCE(SUM(CASE WHEN tx_type IN ('expense', 'fee', 'baki_payment', 'deposit_deduction') THEN amount ELSE 0 END), 0) AS op_expense,
                COALESCE(SUM(CASE WHEN tx_type = 'emi_payment' THEN amount ELSE 0 END), 0) AS debt_outflow
             FROM transactions
             WHERE user_id = :uid AND deleted_at IS NULL AND tx_date BETWEEN :mstart AND :mend"
        );
        $flowStmt->execute([':uid' => $userId, ':mstart' => $monthStart, ':mend' => $monthEnd]);
        $flow = $flowStmt->fetch() ?: ['income' => 0, 'op_expense' => 0, 'debt_outflow' => 0];

        $advStmt = $pdo->prepare(
            'SELECT COALESCE(SUM(advance_used_amount), 0)
             FROM ledger_entries
             WHERE user_id = :uid AND deleted_at IS NULL AND entry_date BETWEEN :mstart AND :mend'
        );
        $advStmt->execute([':uid' => $userId, ':mstart' => $monthStart, ':mend' => $monthEnd]);
        $advUsed = (float) $advStmt->fetchColumn();

        $monthlyIncome = round((float) $flow['income'], 2);
        $operatingExpense = round((float) $flow['op_expense'] + $advUsed, 2);
        $debtOutflow = round((float) $flow['debt_outflow'], 2);
        $savingsRate = $monthlyIncome > 0
            ? round((($monthlyIncome - $operatingExpense) / $monthlyIncome) * 100, 1)
            : 0.0;
        $dailyBurnRate = round($operatingExpense / $elapsedDays, 2);
        $runwayDays = $dailyBurnRate > 0 ? (int) floor($liquidCash / $dailyBurnRate) : null;

        // 6. Overdue Loans Alert Check
        $overdueStmt = $pdo->prepare(
            "SELECT p.id, p.name, p.party_type, MAX(l.due_date) AS max_due_date,
                COALESCE(SUM(CASE WHEN l.entry_type IN ('loan_given','repay_paid','payable_waived') THEN l.amount ELSE 0 END), 0)
                - COALESCE(SUM(CASE WHEN l.entry_type IN ('loan_taken','repay_received','bad_debt_writeoff','discount_waived') THEN l.amount ELSE 0 END), 0) AS net_bal
             FROM parties p
             JOIN ledger_entries l ON l.party_id = p.id AND l.deleted_at IS NULL
             WHERE p.user_id = :uid AND p.deleted_at IS NULL AND p.party_type = 'person'
             GROUP BY p.id, p.name, p.party_type
             HAVING net_bal != 0 AND max_due_date IS NOT NULL AND max_due_date < CURDATE()"
        );
        $overdueStmt->execute([':uid' => $userId]);
        foreach ($overdueStmt->fetchAll() as $ov) {
            $bal = abs((float) $ov['net_bal']);
            $dir = (float) $ov['net_bal'] > 0 ? 'পাওনা' : 'দেনা';
            $alerts[] = [
                'type' => 'overdue_loan',
                'severity' => 'danger',
                'title' => "{$ov['name']}-এর সাথে ৳" . number_format($bal, 0) . " {$dir} Overdue!",
                'detail' => "নির্ধারিত তারিখ ছিল: {$ov['max_due_date']}",
                'target_tab' => 'loans',
                'party_id' => (int) $ov['id'],
            ];
        }

        // 7. Upcoming Recurring Bills Alert Check
        $billStmt = $pdo->prepare(
            'SELECT id, title, flow_type, frequency, amount, day_of_month, last_paid_month, last_paid_date
             FROM recurring_bills
             WHERE user_id = :uid AND deleted_at IS NULL AND is_active = 1'
        );
        $billStmt->execute([':uid' => $userId]);
        $curMonthKey = date('Y-m');
        foreach ($billStmt->fetchAll() as $b) {
            $isPaid = ($b['frequency'] === 'monthly' && $b['last_paid_month'] === $curMonthKey);
            if (!$isPaid && $b['flow_type'] === 'expense' && $b['frequency'] === 'monthly') {
                $diff = (int) $b['day_of_month'] - $todayDay;
                if ($diff <= 5) {
                    $alerts[] = [
                        'type' => 'bill_due',
                        'severity' => $diff < 0 ? 'danger' : 'warning',
                        'title' => "বিল বাকি: {$b['title']} (৳" . number_format((float) $b['amount'], 0) . ")",
                        'detail' => "প্রতি মাসের {$b['day_of_month']} তারিখ",
                        'target_tab' => 'more',
                    ];
                }
            }
        }

        // 8. Budget Progress & Alerts
        $budStmt = $pdo->prepare(
            'SELECT b.id, b.category_id, b.limit_amount, c.name_bn, c.name_en
             FROM budgets b
             LEFT JOIN categories c ON b.category_id = c.id
             WHERE b.user_id = :uid AND b.month_key = :mkey'
        );
        $budStmt->execute([':uid' => $userId, ':mkey' => $month]);
        $overallBudget = null;

        $catSpendStmt = $pdo->prepare(
            "SELECT category_id, COALESCE(SUM(amount), 0) AS spent
             FROM transactions
             WHERE user_id = :uid AND deleted_at IS NULL
               AND tx_type IN ('expense', 'fee', 'baki_payment', 'deposit_deduction')
               AND tx_date BETWEEN :mstart AND :mend
             GROUP BY category_id"
        );
        $catSpendStmt->execute([':uid' => $userId, ':mstart' => $monthStart, ':mend' => $monthEnd]);
        $catSpendMap = [];
        foreach ($catSpendStmt->fetchAll() as $cs) {
            if ($cs['category_id'] !== null) {
                $catSpendMap[(int) $cs['category_id']] = (float) $cs['spent'];
            }
        }

        foreach ($budStmt->fetchAll() as $b) {
            $cid = $b['category_id'] !== null ? (int) $b['category_id'] : null;
            $limit = (float) $b['limit_amount'];
            $spent = $cid === null ? $operatingExpense : ($catSpendMap[$cid] ?? 0.0);
            $pct = $limit > 0 ? round(($spent / $limit) * 100, 1) : 0;
            $alertLevel = $pct >= 100 ? 'exceeded' : ($pct >= 80 ? 'warning' : 'ok');

            $bItem = [
                'id' => (int) $b['id'],
                'category_id' => $cid,
                'name' => $cid === null ? 'সর্বমোট মাসিক বাজেট' : $b['name_bn'],
                'limit_amount' => $limit,
                'spent_amount' => round($spent, 2),
                'percent_used' => $pct,
                'alert_level' => $alertLevel,
            ];
            if ($cid === null) {
                $overallBudget = $bItem;
            }
            if ($alertLevel !== 'ok') {
                $alerts[] = [
                    'type' => 'budget',
                    'severity' => $alertLevel === 'exceeded' ? 'danger' : 'warning',
                    'title' => "{$bItem['name']}: {$pct}% ব্যবহৃত",
                    'detail' => "খরচ ৳" . number_format($spent, 0) . " / সীমা ৳" . number_format($limit, 0),
                    'target_tab' => 'more',
                ];
            }
        }

        // 9. Chart 1: Last 6 Months Trend
        $monthlyTrend = [];
        for ($i = 5; $i >= 0; $i--) {
            $mKey = date('Y-m', strtotime("{$month}-01 -{$i} months"));
            $mStart = "{$mKey}-01 00:00:00";
            $mEnd = date('Y-m-t 23:59:59', strtotime("{$mKey}-01"));

            $tStmt = $pdo->prepare(
                "SELECT
                    COALESCE(SUM(CASE WHEN tx_type = 'income' THEN amount ELSE 0 END), 0) AS inc,
                    COALESCE(SUM(CASE WHEN tx_type IN ('expense', 'fee', 'baki_payment', 'deposit_deduction') THEN amount ELSE 0 END), 0) AS exp,
                    COALESCE(SUM(CASE WHEN tx_type = 'emi_payment' THEN amount ELSE 0 END), 0) AS debt
                 FROM transactions
                 WHERE user_id = :uid AND deleted_at IS NULL AND tx_date BETWEEN :ms AND :me"
            );
            $tStmt->execute([':uid' => $userId, ':ms' => $mStart, ':me' => $mEnd]);
            $tr = $tStmt->fetch() ?: ['inc' => 0, 'exp' => 0, 'debt' => 0];

            $aStmt = $pdo->prepare(
                'SELECT COALESCE(SUM(advance_used_amount), 0) FROM ledger_entries WHERE user_id = :uid AND deleted_at IS NULL AND entry_date BETWEEN :ms AND :me'
            );
            $aStmt->execute([':uid' => $userId, ':ms' => $mStart, ':me' => $mEnd]);

            $monthlyTrend[] = [
                'month' => $mKey,
                'label' => date('M y', strtotime("{$mKey}-01")),
                'income' => round((float) $tr['inc'], 2),
                'expense' => round((float) $tr['exp'] + (float) $aStmt->fetchColumn(), 2),
                'debt_outflow' => round((float) $tr['debt'], 2),
            ];
        }

        // 10. Chart 2: Top 6 Expense Categories for Selected Month
        $topCatStmt = $pdo->prepare(
            "SELECT COALESCE(c.name_bn, 'অন্যান্য') AS name_bn,
                    COALESCE(c.name_en, 'Other') AS name_en,
                    COALESCE(c.color, '#64748b') AS color,
                    SUM(t.amount) AS total
             FROM transactions t
             LEFT JOIN categories c ON t.category_id = c.id
             WHERE t.user_id = :uid AND t.deleted_at IS NULL
               AND t.tx_type IN ('expense', 'fee', 'baki_payment', 'deposit_deduction')
               AND t.tx_date BETWEEN :mstart AND :mend
             GROUP BY t.category_id, c.name_bn, c.name_en, c.color
             ORDER BY total DESC
             LIMIT 6"
        );
        $topCatStmt->execute([':uid' => $userId, ':mstart' => $monthStart, ':mend' => $monthEnd]);
        $topCatsRaw = $topCatStmt->fetchAll();
        $catTotalSum = array_sum(array_map(static fn($r) => (float) $r['total'], $topCatsRaw));
        $topCategories = array_map(static function (array $r) use ($catTotalSum): array {
            $amt = round((float) $r['total'], 2);
            return [
                'name_bn' => $r['name_bn'],
                'name_en' => $r['name_en'],
                'color' => $r['color'],
                'amount' => $amt,
                'percent' => $catTotalSum > 0 ? round(($amt / $catTotalSum) * 100, 1) : 0,
            ];
        }, $topCatsRaw);

        // 11. Recent 5 Transactions
        $recStmt = $pdo->prepare(
            'SELECT t.id, t.tx_type, t.amount, t.note, t.tx_date, w.name AS wallet_name,
                    c.name_bn AS category_name_bn, c.name_en AS category_name_en
             FROM transactions t
             LEFT JOIN wallets w ON t.wallet_id = w.id
             LEFT JOIN categories c ON t.category_id = c.id
             WHERE t.user_id = :uid AND t.deleted_at IS NULL
             ORDER BY t.tx_date DESC, t.id DESC
             LIMIT 5'
        );
        $recStmt->execute([':uid' => $userId]);
        $recentTx = array_map(static fn($r) => [
            'id' => (int) $r['id'],
            'tx_type' => $r['tx_type'],
            'amount' => (float) $r['amount'],
            'note' => $r['note'],
            'tx_date' => $r['tx_date'],
            'wallet_name' => $r['wallet_name'],
            'category_name_bn' => $r['category_name_bn'],
            'category_name_en' => $r['category_name_en'],
        ], $recStmt->fetchAll());

        Response::success('Monitoring Board তথ্য', [
            'month' => $month,
            'kpis' => [
                'liquid_cash' => round($liquidCash, 2),
                'total_receivables' => $totalReceivables,
                'total_liabilities' => $totalLiabilities,
                'total_savings' => $totalSavings,
                'active_deposits' => $activeDeposits,
                'active_assets' => $activeAssets,
                'net_worth' => $netWorth,
                'loan_receivable' => $khata['loan_receivable'],
                'loan_payable' => $khata['loan_payable'],
                'shop_baki' => $khata['shop_baki'],
                'shop_advance' => $khata['shop_advance'],
                'credit_card_due' => round($cardDue, 2),
                'remaining_emi' => round($remainingEmi, 2),
            ],
            'health' => [
                'monthly_income' => $monthlyIncome,
                'operating_expense' => $operatingExpense,
                'debt_outflow' => $debtOutflow,
                'savings_rate_percent' => $savingsRate,
                'daily_burn_rate' => $dailyBurnRate,
                'runway_days' => $runwayDays,
                'overall_budget' => $overallBudget,
            ],
            'alerts' => $alerts,
            'charts' => [
                'monthly_trend' => $monthlyTrend,
                'top_categories' => $topCategories,
            ],
            'recent_transactions' => $recentTx,
        ]);
    }
}

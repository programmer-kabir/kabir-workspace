<?php
/**
 * My Cash — Monthly Overall & Category Budgets Controller
 */

class BudgetController
{
    public static function index(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $month = trim((string) ($_GET['month'] ?? date('Y-m')));
        if (!preg_match('/^\d{4}-\d{2}$/', $month)) {
            $month = date('Y-m');
        }

        $from = "{$month}-01 00:00:00";
        $to = date('Y-m-t 23:59:59', strtotime("{$month}-01"));

        $stmt = $pdo->prepare(
            'SELECT b.*, c.name_bn AS category_name_bn, c.name_en AS category_name_en, c.color AS category_color
             FROM budgets b
             LEFT JOIN categories c ON b.category_id = c.id
             WHERE b.user_id = :uid AND b.month_key = :mkey
             ORDER BY (b.category_id IS NOT NULL) ASC, b.id ASC'
        );
        $stmt->execute([':uid' => $userId, ':mkey' => $month]);
        $rows = $stmt->fetchAll();

        // Spent per category
        $catSpentStmt = $pdo->prepare(
            "SELECT category_id, COALESCE(SUM(amount), 0) AS spent
             FROM transactions
             WHERE user_id = :uid AND deleted_at IS NULL
               AND tx_type IN ('expense', 'fee', 'baki_payment', 'deposit_deduction')
               AND tx_date BETWEEN :from_d AND :to_d
             GROUP BY category_id"
        );
        $catSpentStmt->execute([':uid' => $userId, ':from_d' => $from, ':to_d' => $to]);
        $catMap = [];
        $totalTxExpense = 0.0;
        foreach ($catSpentStmt->fetchAll() as $cs) {
            $amt = (float) $cs['spent'];
            $totalTxExpense += $amt;
            if ($cs['category_id'] !== null) {
                $catMap[(int) $cs['category_id']] = $amt;
            }
        }

        $advStmt = $pdo->prepare(
            'SELECT COALESCE(SUM(advance_used_amount), 0)
             FROM ledger_entries
             WHERE user_id = :uid AND deleted_at IS NULL AND entry_date BETWEEN :from_d AND :to_d'
        );
        $advStmt->execute([':uid' => $userId, ':from_d' => $from, ':to_d' => $to]);
        $overallSpent = round($totalTxExpense + (float) $advStmt->fetchColumn(), 2);

        $budgets = [];
        foreach ($rows as $r) {
            $cid = $r['category_id'] !== null ? (int) $r['category_id'] : null;
            $limit = (float) $r['limit_amount'];
            $spent = $cid === null ? $overallSpent : round($catMap[$cid] ?? 0.0, 2);
            $pct = $limit > 0 ? round(($spent / $limit) * 100, 1) : 0;
            $alert = $pct >= 100 ? 'exceeded' : ($pct >= 80 ? 'warning' : 'ok');

            $budgets[] = [
                'id' => (int) $r['id'],
                'category_id' => $cid,
                'category_name_bn' => $cid === null ? 'সর্বমোট মাসিক বাজেট' : $r['category_name_bn'],
                'category_name_en' => $cid === null ? 'Overall Monthly Budget' : $r['category_name_en'],
                'category_color' => $r['category_color'] ?: '#6366f1',
                'month_key' => $r['month_key'],
                'limit_amount' => $limit,
                'spent_amount' => $spent,
                'remaining_amount' => round($limit - $spent, 2),
                'percent_used' => $pct,
                'alert_level' => $alert,
            ];
        }

        Response::success('মাসিক বাজেট তালিকা', [
            'month' => $month,
            'overall_spent' => $overallSpent,
            'budgets' => $budgets,
        ]);
    }

    public static function store(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];

        $categoryId = !empty($body['category_id']) ? (int) $body['category_id'] : null;
        $month = trim((string) ($body['month_key'] ?? date('Y-m')));
        $limit = round((float) ($body['limit_amount'] ?? 0), 2);

        if (!preg_match('/^\d{4}-\d{2}$/', $month) || $limit <= 0) {
            Response::error('সঠিক মাস (YYYY-MM) এবং ০-এর বেশি বাজেট সীমা দিন', null, 422);
        }

        // MySQL UNIQUE KEY treats NULLs as distinct, so handle category_id IS NULL upsert explicitly
        if ($categoryId === null) {
            $find = $pdo->prepare('SELECT id FROM budgets WHERE user_id = :uid AND category_id IS NULL AND month_key = :mkey LIMIT 1');
            $find->execute([':uid' => $userId, ':mkey' => $month]);
            $existingId = $find->fetchColumn();
            if ($existingId) {
                $upd = $pdo->prepare('UPDATE budgets SET limit_amount = :lim WHERE id = :id');
                $upd->execute([':lim' => number_format($limit, 2, '.', ''), ':id' => (int) $existingId]);
                Response::success('সর্বমোট মাসিক বাজেট আপডেট হয়েছে', ['id' => (int) $existingId]);
            }
        }

        $stmt = $pdo->prepare(
            'INSERT INTO budgets (user_id, category_id, month_key, limit_amount)
             VALUES (:uid, :cid, :mkey, :lim)
             ON DUPLICATE KEY UPDATE limit_amount = VALUES(limit_amount)'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':cid' => $categoryId,
            ':mkey' => $month,
            ':lim' => number_format($limit, 2, '.', ''),
        ]);

        Response::success('বাজেট সংরক্ষিত হয়েছে', ['id' => (int) $pdo->lastInsertId()], 201);
    }

    public static function destroy(PDO $pdo, array $user, int $budgetId): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare('DELETE FROM budgets WHERE id = :id AND user_id = :uid');
        $stmt->execute([':id' => $budgetId, ':uid' => $userId]);
        if ($stmt->rowCount() === 0) {
            Response::error('বাজেট পাওয়া যায়নি', null, 404);
        }
        Response::success('বাজেট মুছে ফেলা হয়েছে');
    }
}

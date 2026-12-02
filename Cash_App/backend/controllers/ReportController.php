<?php
/**
 * My Cash — Reports Export (CSV/JSON), Full User Backup & Audit Logs Controller
 */

require_once dirname(__DIR__) . '/services/LedgerService.php';
require_once dirname(__DIR__) . '/middleware/AuthMiddleware.php';

class ReportController
{
    public static function exportReport(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $format = strtolower((string) ($_GET['format'] ?? 'json'));
        $from = trim((string) ($_GET['from'] ?? date('Y-m-01')));
        $to = trim((string) ($_GET['to'] ?? date('Y-m-t')));

        $stmt = $pdo->prepare(
            'SELECT t.id, t.tx_date, t.tx_type, t.amount, t.fee_amount,
                    w.name AS wallet_name, tw.name AS to_wallet_name,
                    c.name_bn AS category_bn, p.name AS party_name, t.note
             FROM transactions t
             LEFT JOIN wallets w ON t.wallet_id = w.id
             LEFT JOIN wallets tw ON t.to_wallet_id = tw.id
             LEFT JOIN categories c ON t.category_id = c.id
             LEFT JOIN parties p ON t.party_id = p.id
             WHERE t.user_id = :uid AND t.deleted_at IS NULL
               AND t.tx_date BETWEEN :from_d AND :to_d
             ORDER BY t.tx_date DESC, t.id DESC'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':from_d' => "{$from} 00:00:00",
            ':to_d' => "{$to} 23:59:59",
        ]);
        $rows = $stmt->fetchAll();

        if ($format === 'csv') {
            $filename = "my_cash_report_{$from}_to_{$to}.csv";
            header('Content-Type: text/csv; charset=utf-8');
            header("Content-Disposition: attachment; filename=\"{$filename}\"");

            $out = fopen('php://output', 'w');
            // UTF-8 BOM for proper Bengali rendering in Microsoft Excel
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['ID', 'Date', 'Type', 'Amount (BDT)', 'Fee', 'Wallet', 'To Wallet', 'Category', 'Party', 'Note']);
            foreach ($rows as $r) {
                fputcsv($out, [
                    $r['id'],
                    $r['tx_date'],
                    $r['tx_type'],
                    $r['amount'],
                    $r['fee_amount'],
                    $r['wallet_name'],
                    $r['to_wallet_name'] ?: '',
                    $r['category_bn'] ?: '',
                    $r['party_name'] ?: '',
                    $r['note'] ?: '',
                ]);
            }
            fclose($out);
            exit;
        }

        Response::success('রিপোর্ট ডেটা', [
            'from' => $from,
            'to' => $to,
            'transactions' => $rows,
            'khata_summary' => LedgerService::getSummaryTotals($pdo, $userId),
        ]);
    }

    public static function backup(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];

        $fetch = static function (string $sql) use ($pdo, $userId): array {
            $s = $pdo->prepare($sql);
            $s->execute([':uid' => $userId]);
            return $s->fetchAll();
        };

        $payload = [
            'exported_at' => date('c'),
            'app' => 'My Cash',
            'profile' => AuthMiddleware::formatSafeUser($user),
            'wallets' => $fetch('SELECT * FROM wallets WHERE user_id = :uid'),
            'categories' => $fetch('SELECT * FROM categories WHERE user_id = :uid'),
            'parties' => $fetch('SELECT * FROM parties WHERE user_id = :uid'),
            'transactions' => $fetch('SELECT * FROM transactions WHERE user_id = :uid'),
            'ledger_entries' => $fetch('SELECT * FROM ledger_entries WHERE user_id = :uid'),
            'emi_loans' => $fetch('SELECT * FROM emi_loans WHERE user_id = :uid'),
            'recurring_bills' => $fetch('SELECT * FROM recurring_bills WHERE user_id = :uid'),
            'savings_goals' => $fetch('SELECT * FROM savings_goals WHERE user_id = :uid'),
            'deposits_assets' => $fetch('SELECT * FROM deposits_assets WHERE user_id = :uid'),
            'budgets' => $fetch('SELECT * FROM budgets WHERE user_id = :uid'),
            'reconciliations' => $fetch('SELECT * FROM reconciliations WHERE user_id = :uid'),
        ];

        $filename = 'my_cash_backup_' . date('Y-m-d') . '.json';
        header('Content-Type: application/json; charset=utf-8');
        header("Content-Disposition: attachment; filename=\"{$filename}\"");
        echo json_encode($payload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function auditLogs(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $limit = max(1, min(100, (int) ($_GET['limit'] ?? 40)));

        $stmt = $pdo->prepare(
            "SELECT id, entity_type, entity_id, action, old_data, new_data, ip_address, created_at
             FROM audit_logs
             WHERE user_id = :uid
             ORDER BY id DESC
             LIMIT {$limit}"
        );
        $stmt->execute([':uid' => $userId]);

        $logs = array_map(static function (array $r): array {
            return [
                'id' => (int) $r['id'],
                'entity_type' => $r['entity_type'],
                'entity_id' => (int) $r['entity_id'],
                'action' => $r['action'],
                'old_data' => !empty($r['old_data']) ? json_decode($r['old_data'], true) : null,
                'new_data' => !empty($r['new_data']) ? json_decode($r['new_data'], true) : null,
                'ip_address' => $r['ip_address'],
                'created_at' => $r['created_at'],
            ];
        }, $stmt->fetchAll());

        Response::success('অডিট লগ তালিকা', ['audit_logs' => $logs]);
    }
}

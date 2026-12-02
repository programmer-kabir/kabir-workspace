<?php
/**
 * My Cash — Wallets & Onboarding Controller
 */

require_once dirname(__DIR__) . '/services/AuditService.php';

class WalletController
{
    private const ALLOWED_TYPES = ['cash', 'mfs', 'bank', 'credit_card'];

    public static function index(PDO $pdo, array $user): never
    {
        $stmt = $pdo->prepare(
            'SELECT id, name, wallet_type, balance, credit_limit, billing_day, due_day,
                    cashout_fee_percent, account_last4, is_active, created_at, updated_at
             FROM wallets
             WHERE user_id = :user_id AND deleted_at IS NULL
             ORDER BY FIELD(wallet_type, "cash", "mfs", "bank", "credit_card"), id ASC'
        );
        $stmt->execute([':user_id' => (int) $user['id']]);
        $rows = $stmt->fetchAll();

        $wallets = [];
        $liquidCash = 0.0;
        $cardDue = 0.0;

        foreach ($rows as $row) {
            $formatted = self::formatWallet($row);
            $wallets[] = $formatted;
            if ($formatted['is_active']) {
                if ($formatted['wallet_type'] === 'credit_card') {
                    $cardDue += $formatted['balance'];
                } else {
                    $liquidCash += $formatted['balance'];
                }
            }
        }

        Response::success('ওয়ালেট তালিকা', [
            'wallets' => $wallets,
            'summary' => [
                'liquid_cash' => round($liquidCash, 2),
                'credit_card_due' => round($cardDue, 2),
            ],
        ]);
    }

    public static function store(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];

        $name = trim((string) ($body['name'] ?? ''));
        $type = (string) ($body['wallet_type'] ?? 'cash');
        $balance = round((float) ($body['balance'] ?? 0), 2);
        $creditLimit = isset($body['credit_limit']) && $body['credit_limit'] !== ''
            ? round((float) $body['credit_limit'], 2)
            : null;
        $billingDay = isset($body['billing_day']) && $body['billing_day'] !== ''
            ? (int) $body['billing_day']
            : null;
        $dueDay = isset($body['due_day']) && $body['due_day'] !== ''
            ? (int) $body['due_day']
            : null;
        $feePercent = round(max(0, min(100, (float) ($body['cashout_fee_percent'] ?? 0))), 2);
        $last4 = isset($body['account_last4']) ? substr(trim((string) $body['account_last4']), 0, 10) : null;

        if (mb_strlen($name) < 2) {
            Response::error('ওয়ালেটের নাম কমপক্ষে ২ অক্ষরের হতে হবে', null, 422);
        }
        if (!in_array($type, self::ALLOWED_TYPES, true)) {
            Response::error('অবৈধ ওয়ালেট ধরন', null, 422);
        }
        if ($balance < 0) {
            Response::error('প্রাথমিক ব্যালেন্স ঋণাত্মক হতে পারবে না', null, 422);
        }
        if ($type === 'credit_card' && ($creditLimit === null || $creditLimit <= 0)) {
            Response::error('ক্রেডিট কার্ডের জন্য সঠিক ক্রেডিট লিমিট দিন', null, 422);
        }
        if ($billingDay !== null && ($billingDay < 1 || $billingDay > 31)) {
            Response::error('বিলিং তারিখ ১ থেকে ৩১-এর মধ্যে হতে হবে', null, 422);
        }
        if ($dueDay !== null && ($dueDay < 1 || $dueDay > 31)) {
            Response::error('ডিউ তারিখ ১ থেকে ৩১-এর মধ্যে হতে হবে', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO wallets (user_id, name, wallet_type, balance, credit_limit, billing_day, due_day, cashout_fee_percent, account_last4)
                 VALUES (:user_id, :name, :wallet_type, :balance, :credit_limit, :billing_day, :due_day, :fee_percent, :last4)'
            );
            $stmt->execute([
                ':user_id' => $userId,
                ':name' => $name,
                ':wallet_type' => $type,
                ':balance' => number_format($balance, 2, '.', ''),
                ':credit_limit' => $creditLimit !== null ? number_format($creditLimit, 2, '.', '') : null,
                ':billing_day' => $billingDay,
                ':due_day' => $dueDay,
                ':fee_percent' => number_format($feePercent, 2, '.', ''),
                ':last4' => $last4 !== '' ? $last4 : null,
            ]);

            $walletId = (int) $pdo->lastInsertId();
            $fresh = self::findOwnedWallet($pdo, $walletId, $userId);
            AuditService::log($pdo, $userId, 'wallets', $walletId, 'create', null, $fresh);

            $pdo->commit();
            Response::success('নতুন ওয়ালেট যুক্ত হয়েছে', self::formatWallet($fresh), 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    public static function update(PDO $pdo, array $user, int $walletId): never
    {
        $userId = (int) $user['id'];
        $existing = self::findOwnedWallet($pdo, $walletId, $userId);
        if (!$existing) {
            Response::error('ওয়ালেট পাওয়া যায়নি', null, 404);
        }

        $body = Response::getJsonBody();
        $name = isset($body['name']) ? trim((string) $body['name']) : $existing['name'];
        $isActive = isset($body['is_active']) ? ((bool) $body['is_active'] ? 1 : 0) : (int) $existing['is_active'];
        $feePercent = isset($body['cashout_fee_percent'])
            ? round(max(0, min(100, (float) $body['cashout_fee_percent'])), 2)
            : (float) $existing['cashout_fee_percent'];
        $creditLimit = array_key_exists('credit_limit', $body)
            ? ($body['credit_limit'] !== null && $body['credit_limit'] !== '' ? round((float) $body['credit_limit'], 2) : null)
            : ($existing['credit_limit'] !== null ? (float) $existing['credit_limit'] : null);
        $billingDay = array_key_exists('billing_day', $body)
            ? ($body['billing_day'] !== null && $body['billing_day'] !== '' ? (int) $body['billing_day'] : null)
            : $existing['billing_day'];
        $dueDay = array_key_exists('due_day', $body)
            ? ($body['due_day'] !== null && $body['due_day'] !== '' ? (int) $body['due_day'] : null)
            : $existing['due_day'];
        $last4 = array_key_exists('account_last4', $body)
            ? substr(trim((string) $body['account_last4']), 0, 10)
            : $existing['account_last4'];

        if (mb_strlen($name) < 2) {
            Response::error('ওয়ালেটের নাম কমপক্ষে ২ অক্ষরের হতে হবে', null, 422);
        }
        if ($existing['wallet_type'] === 'credit_card' && ($creditLimit === null || $creditLimit <= 0)) {
            Response::error('ক্রেডিট কার্ডের জন্য সঠিক ক্রেডিট লিমিট দিন', null, 422);
        }

        $balanceToSave = (float) $existing['balance'];
        if (array_key_exists('balance', $body)) {
            $requestedBalance = round((float) $body['balance'], 2);
            if ($requestedBalance !== $balanceToSave) {
                $txCountStmt = $pdo->prepare(
                    'SELECT COUNT(*) FROM transactions WHERE user_id = :uid AND (wallet_id = :wid1 OR to_wallet_id = :wid2) AND deleted_at IS NULL'
                );
                $txCountStmt->execute([':uid' => $userId, ':wid1' => $walletId, ':wid2' => $walletId]);
                if ((int) $txCountStmt->fetchColumn() > 0) {
                    Response::error('লেনদেন থাকার কারণে সরাসরি ব্যালেন্স পরিবর্তন করা যাবে না; Balance Reconcile ব্যবহার করুন', null, 422);
                }
                if ($requestedBalance < 0) {
                    Response::error('ব্যালেন্স ঋণাত্মক হতে পারবে না', null, 422);
                }
                $balanceToSave = $requestedBalance;
            }
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'UPDATE wallets
                 SET name = :name, balance = :balance, credit_limit = :credit_limit,
                     billing_day = :billing_day, due_day = :due_day,
                     cashout_fee_percent = :fee_percent, account_last4 = :last4, is_active = :is_active
                 WHERE id = :id AND user_id = :user_id'
            );
            $stmt->execute([
                ':name' => $name,
                ':balance' => number_format($balanceToSave, 2, '.', ''),
                ':credit_limit' => $creditLimit !== null ? number_format($creditLimit, 2, '.', '') : null,
                ':billing_day' => $billingDay,
                ':due_day' => $dueDay,
                ':fee_percent' => number_format($feePercent, 2, '.', ''),
                ':last4' => $last4 !== '' ? $last4 : null,
                ':is_active' => $isActive,
                ':id' => $walletId,
                ':user_id' => $userId,
            ]);

            $updated = self::findOwnedWallet($pdo, $walletId, $userId);
            AuditService::log($pdo, $userId, 'wallets', $walletId, 'update', $existing, $updated);

            $pdo->commit();
            Response::success('ওয়ালেট আপডেট হয়েছে', self::formatWallet($updated));
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    public static function destroy(PDO $pdo, array $user, int $walletId): never
    {
        $userId = (int) $user['id'];
        $existing = self::findOwnedWallet($pdo, $walletId, $userId);
        if (!$existing) {
            Response::error('ওয়ালেট পাওয়া যায়নি', null, 404);
        }

        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM wallets WHERE user_id = :uid AND deleted_at IS NULL');
        $countStmt->execute([':uid' => $userId]);
        if ((int) $countStmt->fetchColumn() <= 1) {
            Response::error('কমপক্ষে একটি সক্রিয় ওয়ালেট রাখতে হবে', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'UPDATE wallets SET deleted_at = NOW(), is_active = 0 WHERE id = :id AND user_id = :user_id'
            );
            $stmt->execute([':id' => $walletId, ':user_id' => $userId]);
            AuditService::log($pdo, $userId, 'wallets', $walletId, 'soft_delete', $existing, null);

            $pdo->commit();
            Response::success('ওয়ালেট আর্কাইভ করা হয়েছে');
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    public static function onboarding(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $items = $body['wallets'] ?? [];

        if (!is_array($items) || count($items) === 0) {
            Response::error('কমপক্ষে একটি ওয়ালেট তথ্য দিন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $cashStmt = $pdo->prepare(
                'SELECT * FROM wallets WHERE user_id = :uid AND wallet_type = "cash" AND deleted_at IS NULL ORDER BY id ASC LIMIT 1'
            );
            $cashStmt->execute([':uid' => $userId]);
            $defaultCash = $cashStmt->fetch();

            $createdOrUpdated = [];
            foreach ($items as $index => $item) {
                $name = trim((string) ($item['name'] ?? ''));
                $type = (string) ($item['wallet_type'] ?? 'cash');
                $balance = round(max(0, (float) ($item['balance'] ?? 0)), 2);
                $fee = round(max(0, (float) ($item['cashout_fee_percent'] ?? 0)), 2);
                if ($name === '' || !in_array($type, self::ALLOWED_TYPES, true)) {
                    continue;
                }

                if ($index === 0 && $type === 'cash' && $defaultCash) {
                    $upd = $pdo->prepare('UPDATE wallets SET name = :name, balance = :balance WHERE id = :id');
                    $upd->execute([
                        ':name' => $name,
                        ':balance' => number_format($balance, 2, '.', ''),
                        ':id' => (int) $defaultCash['id'],
                    ]);
                    $fresh = self::findOwnedWallet($pdo, (int) $defaultCash['id'], $userId);
                    AuditService::log($pdo, $userId, 'wallets', (int) $defaultCash['id'], 'update', $defaultCash, $fresh);
                    $createdOrUpdated[] = self::formatWallet($fresh);
                } else {
                    $ins = $pdo->prepare(
                        'INSERT INTO wallets (user_id, name, wallet_type, balance, cashout_fee_percent)
                         VALUES (:uid, :name, :type, :balance, :fee)'
                    );
                    $ins->execute([
                        ':uid' => $userId,
                        ':name' => $name,
                        ':type' => $type,
                        ':balance' => number_format($balance, 2, '.', ''),
                        ':fee' => number_format($fee, 2, '.', ''),
                    ]);
                    $wid = (int) $pdo->lastInsertId();
                    $fresh = self::findOwnedWallet($pdo, $wid, $userId);
                    AuditService::log($pdo, $userId, 'wallets', $wid, 'create', null, $fresh);
                    $createdOrUpdated[] = self::formatWallet($fresh);
                }
            }

            $pdo->commit();
            Response::success('প্রাথমিক ওয়ালেট সেটআপ সম্পন্ন হয়েছে', ['wallets' => $createdOrUpdated]);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    public static function reconcile(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $walletId = (int) ($body['wallet_id'] ?? 0);
        $actual = isset($body['actual_counted']) ? round((float) $body['actual_counted'], 2) : null;
        $note = trim((string) ($body['note'] ?? 'হাতের আসল টাকার সাথে মিলানো'));

        if ($walletId <= 0 || $actual === null || $actual < 0) {
            Response::error('সঠিক ওয়ালেট এবং বর্তমান আসল টাকার পরিমাণ দিন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $lockStmt = $pdo->prepare(
                'SELECT * FROM wallets WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $lockStmt->execute([':id' => $walletId, ':uid' => $userId]);
            $wallet = $lockStmt->fetch();
            if (!$wallet) {
                $pdo->rollBack();
                Response::error('ওয়ালেট পাওয়া যায়নি', null, 404);
            }

            $expected = (float) $wallet['balance'];
            $difference = round($actual - $expected, 2);
            $txId = null;

            if ($difference != 0.0) {
                $upd = $pdo->prepare('UPDATE wallets SET balance = :bal WHERE id = :id');
                $upd->execute([
                    ':bal' => number_format($actual, 2, '.', ''),
                    ':id' => $walletId,
                ]);

                $txStmt = $pdo->prepare(
                    'INSERT INTO transactions (user_id, tx_type, amount, wallet_id, note, tx_date)
                     VALUES (:uid, "reconcile_adjust", :amt, :wid, :note, :tx_date)'
                );
                $txStmt->execute([
                    ':uid' => $userId,
                    ':amt' => number_format($difference, 2, '.', ''),
                    ':wid' => $walletId,
                    ':note' => "ব্যালেন্স রিকনসিল ({$wallet['name']}): {$note}",
                    ':tx_date' => date('Y-m-d H:i:s'),
                ]);
                $txId = (int) $pdo->lastInsertId();
            }

            $recStmt = $pdo->prepare(
                'INSERT INTO reconciliations (user_id, wallet_id, expected_balance, actual_counted, difference, transaction_id, note)
                 VALUES (:uid, :wid, :exp, :act, :diff, :tx_id, :note)'
            );
            $recStmt->execute([
                ':uid' => $userId,
                ':wid' => $walletId,
                ':exp' => number_format($expected, 2, '.', ''),
                ':act' => number_format($actual, 2, '.', ''),
                ':diff' => number_format($difference, 2, '.', ''),
                ':tx_id' => $txId,
                ':note' => $note ?: null,
            ]);

            $recId = (int) $pdo->lastInsertId();
            $fresh = self::findOwnedWallet($pdo, $walletId, $userId);
            AuditService::log($pdo, $userId, 'wallets', $walletId, 'reconcile', ['balance' => $expected], [
                'balance' => $actual,
                'difference' => $difference,
                'reconciliation_id' => $recId,
            ]);

            $pdo->commit();
            Response::success(
                $difference == 0.0 ? 'ওয়ালেট ব্যালেন্স ১০০% মিলে গেছে!' : 'ব্যালেন্স সমন্বয় সম্পন্ন হয়েছে',
                [
                    'wallet' => self::formatWallet($fresh),
                    'expected_balance' => $expected,
                    'actual_counted' => $actual,
                    'difference' => $difference,
                    'transaction_id' => $txId,
                ]
            );
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    private static function findOwnedWallet(PDO $pdo, int $walletId, int $userId): ?array
    {
        $stmt = $pdo->prepare(
            'SELECT * FROM wallets WHERE id = :id AND user_id = :user_id AND deleted_at IS NULL LIMIT 1'
        );
        $stmt->execute([':id' => $walletId, ':user_id' => $userId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    private static function formatWallet(array $row): array
    {
        $balance = (float) $row['balance'];
        $creditLimit = $row['credit_limit'] !== null ? (float) $row['credit_limit'] : null;

        return [
            'id' => (int) $row['id'],
            'name' => $row['name'],
            'wallet_type' => $row['wallet_type'],
            'balance' => $balance,
            'credit_limit' => $creditLimit,
            'available_credit' => ($row['wallet_type'] === 'credit_card' && $creditLimit !== null)
                ? round($creditLimit - $balance, 2)
                : null,
            'billing_day' => $row['billing_day'] !== null ? (int) $row['billing_day'] : null,
            'due_day' => $row['due_day'] !== null ? (int) $row['due_day'] : null,
            'cashout_fee_percent' => (float) $row['cashout_fee_percent'],
            'account_last4' => $row['account_last4'],
            'is_active' => (int) $row['is_active'] === 1,
            'created_at' => $row['created_at'],
        ];
    }
}

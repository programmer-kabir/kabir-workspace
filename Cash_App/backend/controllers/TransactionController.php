<?php
/**
 * My Cash — Transactions, Transfers, Split Expenses & Reversals Controller
 */

require_once dirname(__DIR__) . '/services/AccountingService.php';
require_once dirname(__DIR__) . '/services/AuditService.php';

class TransactionController
{
    public static function index(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $where = ['t.user_id = :user_id', 't.deleted_at IS NULL'];
        $params = [':user_id' => $userId];

        $type = trim((string) ($_GET['type'] ?? ''));
        if ($type !== '' && $type !== 'all') {
            if ($type === 'expense_all') {
                $where[] = "t.tx_type IN ('expense', 'fee', 'baki_payment', 'deposit_deduction')";
            } else {
                $where[] = 't.tx_type = :tx_type';
                $params[':tx_type'] = $type;
            }
        }

        if (!empty($_GET['wallet_id'])) {
            $wid = (int) $_GET['wallet_id'];
            $where[] = '(t.wallet_id = :wid1 OR t.to_wallet_id = :wid2)';
            $params[':wid1'] = $wid;
            $params[':wid2'] = $wid;
        }

        if (!empty($_GET['category_id'])) {
            $where[] = 't.category_id = :cat_id';
            $params[':cat_id'] = (int) $_GET['category_id'];
        }

        if (!empty($_GET['from'])) {
            $where[] = 't.tx_date >= :from_date';
            $params[':from_date'] = $_GET['from'] . ' 00:00:00';
        }

        if (!empty($_GET['to'])) {
            $where[] = 't.tx_date <= :to_date';
            $params[':to_date'] = $_GET['to'] . ' 23:59:59';
        }

        if (!empty($_GET['search'])) {
            $q = '%' . trim((string) $_GET['search']) . '%';
            $where[] = '(t.note LIKE :q1 OR c.name_bn LIKE :q2 OR c.name_en LIKE :q3 OR w.name LIKE :q4 OR p.name LIKE :q5)';
            $params[':q1'] = $q;
            $params[':q2'] = $q;
            $params[':q3'] = $q;
            $params[':q4'] = $q;
            $params[':q5'] = $q;
        }

        $whereSql = implode(' AND ', $where);
        $page = max(1, (int) ($_GET['page'] ?? 1));
        $limit = max(1, min(100, (int) ($_GET['limit'] ?? 30)));
        $offset = ($page - 1) * $limit;

        $summarySql = "SELECT
                COALESCE(SUM(CASE WHEN t.tx_type = 'income' THEN t.amount ELSE 0 END), 0) AS total_income,
                COALESCE(SUM(CASE WHEN t.tx_type IN ('expense', 'fee', 'baki_payment', 'deposit_deduction') THEN t.amount ELSE 0 END), 0) AS total_expense,
                COALESCE(SUM(CASE WHEN t.tx_type = 'emi_payment' THEN t.amount ELSE 0 END), 0) AS debt_outflow,
                COALESCE(SUM(CASE WHEN t.tx_type = 'transfer' THEN t.amount ELSE 0 END), 0) AS total_transfers,
                COUNT(*) AS total_count
            FROM transactions t
            LEFT JOIN categories c ON t.category_id = c.id
            LEFT JOIN wallets w ON t.wallet_id = w.id
            LEFT JOIN parties p ON t.party_id = p.id
            WHERE {$whereSql}";
        $sumStmt = $pdo->prepare($summarySql);
        $sumStmt->execute($params);
        $sumRow = $sumStmt->fetch();

        // Add advance_used_amount from shop baki entries consumed out of shop_advance
        $advWhere = ['l.user_id = :uid', 'l.deleted_at IS NULL', 'l.advance_used_amount > 0'];
        $advParams = [':uid' => $userId];
        if (!empty($_GET['from'])) {
            $advWhere[] = 'l.entry_date >= :from_d';
            $advParams[':from_d'] = $_GET['from'] . ' 00:00:00';
        }
        if (!empty($_GET['to'])) {
            $advWhere[] = 'l.entry_date <= :to_d';
            $advParams[':to_d'] = $_GET['to'] . ' 23:59:59';
        }
        $advSql = 'SELECT COALESCE(SUM(l.advance_used_amount), 0) FROM ledger_entries l WHERE ' . implode(' AND ', $advWhere);
        $advStmt = $pdo->prepare($advSql);
        $advStmt->execute($advParams);
        $advanceUsedExpense = (float) $advStmt->fetchColumn();

        $listSql = "SELECT t.*,
                w.name AS wallet_name, w.wallet_type AS wallet_type,
                tw.name AS to_wallet_name, tw.wallet_type AS to_wallet_type,
                c.name_bn AS category_name_bn, c.name_en AS category_name_en, c.color AS category_color,
                p.name AS party_name, p.party_type AS party_type
            FROM transactions t
            LEFT JOIN wallets w ON t.wallet_id = w.id
            LEFT JOIN wallets tw ON t.to_wallet_id = tw.id
            LEFT JOIN categories c ON t.category_id = c.id
            LEFT JOIN parties p ON t.party_id = p.id
            WHERE {$whereSql}
            ORDER BY t.tx_date DESC, t.id DESC
            LIMIT {$limit} OFFSET {$offset}";
        $listStmt = $pdo->prepare($listSql);
        $listStmt->execute($params);
        $items = array_map([self::class, 'formatTransaction'], $listStmt->fetchAll());

        $totalIncome = (float) ($sumRow['total_income'] ?? 0);
        $totalExpense = (float) ($sumRow['total_expense'] ?? 0) + $advanceUsedExpense;

        Response::success('লেনদেন তালিকা', [
            'transactions' => $items,
            'summary' => [
                'total_income' => round($totalIncome, 2),
                'total_expense' => round($totalExpense, 2),
                'debt_outflow' => round((float) ($sumRow['debt_outflow'] ?? 0), 2),
                'total_transfers' => round((float) ($sumRow['total_transfers'] ?? 0), 2),
                'net_cashflow' => round($totalIncome - $totalExpense, 2),
                'total_count' => (int) ($sumRow['total_count'] ?? 0),
                'page' => $page,
                'limit' => $limit,
            ],
        ]);
    }

    public static function store(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('লেনদেন আগেই সংরক্ষিত হয়েছে', self::fetchFormattedById($pdo, (int) $existingDup['id'], $userId));
        }

        $txType = (string) ($body['tx_type'] ?? 'expense');
        if (!in_array($txType, ['income', 'expense', 'card_bill_pay'], true)) {
            Response::error('অবৈধ লেনদেনের ধরন', null, 422);
        }

        $amount = round((float) ($body['amount'] ?? 0), 2);
        $walletId = (int) ($body['wallet_id'] ?? 0);
        $toWalletId = !empty($body['to_wallet_id']) ? (int) $body['to_wallet_id'] : null;
        $categoryId = !empty($body['category_id']) ? (int) $body['category_id'] : null;
        $note = isset($body['note']) ? trim((string) $body['note']) : null;
        $receiptFilename = !empty($body['receipt_filename']) ? basename((string) $body['receipt_filename']) : null;
        $txDate = self::normalizeDateTime($body['tx_date'] ?? null);

        $foreignAmount = isset($body['foreign_amount']) && $body['foreign_amount'] !== ''
            ? round((float) $body['foreign_amount'], 2)
            : null;
        $foreignCurrency = !empty($body['foreign_currency']) ? strtoupper(substr(trim((string) $body['foreign_currency']), 0, 10)) : null;
        $exchangeRate = isset($body['exchange_rate']) && $body['exchange_rate'] !== ''
            ? round((float) $body['exchange_rate'], 4)
            : null;

        if ($amount <= 0) {
            Response::error('টাকার পরিমাণ অবশ্যই ০-এর বেশি হতে হবে', null, 422);
        }
        if ($walletId <= 0) {
            Response::error('সঠিক ওয়ালেট নির্বাচন করুন', null, 422);
        }
        if ($receiptFilename !== null && !str_starts_with($receiptFilename, $userId . '_')) {
            Response::error('অবৈধ রসিদ ফাইল', null, 403);
        }
        if ($categoryId !== null && !self::isValidCategory($pdo, $categoryId, $userId, $txType === 'income' ? 'income' : 'expense')) {
            Response::error('নির্বাচিত ক্যাটাগরি সঠিক নয়', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
            if (!$wallet) {
                throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
            }

            if ($txType === 'income') {
                if ($wallet['wallet_type'] === 'credit_card') {
                    throw new RuntimeException('আয়ের টাকা সরাসরি ক্রেডিট কার্ডে যোগ করা যাবে না; কার্ড বিল পে ব্যবহার করুন');
                }
                AccountingService::applyWalletCashFlow($pdo, $wallet, +$amount, true);
            } elseif ($txType === 'expense') {
                AccountingService::applyWalletCashFlow($pdo, $wallet, -$amount, true);
            } elseif ($txType === 'card_bill_pay') {
                if ($wallet['wallet_type'] === 'credit_card') {
                    throw new RuntimeException('কার্ড বিল পরিশোধের উৎস হিসেবে ক্যাশ বা ব্যাংক ওয়ালেট দিন');
                }
                if (!$toWalletId) {
                    throw new RuntimeException('কোন ক্রেডিট কার্ডের বিল দেবেন তা নির্বাচন করুন');
                }
                $card = AccountingService::lockWallet($pdo, $toWalletId, $userId);
                if (!$card || $card['wallet_type'] !== 'credit_card') {
                    throw new RuntimeException('গন্তব্য হিসেবে একটি ক্রেডিট কার্ড নির্বাচন করুন');
                }
                AccountingService::applyWalletCashFlow($pdo, $wallet, -$amount, true);
                AccountingService::applyWalletCashFlow($pdo, $card, +$amount, false);
            }

            $stmt = $pdo->prepare(
                'INSERT INTO transactions
                 (user_id, idempotency_key, tx_type, amount, wallet_id, to_wallet_id, category_id,
                  foreign_amount, foreign_currency, exchange_rate, note, receipt_filename, tx_date)
                 VALUES
                 (:user_id, :idem, :tx_type, :amount, :wallet_id, :to_wallet_id, :category_id,
                  :foreign_amount, :foreign_currency, :exchange_rate, :note, :receipt_filename, :tx_date)'
            );
            $stmt->execute([
                ':user_id' => $userId,
                ':idem' => $idempotencyKey,
                ':tx_type' => $txType,
                ':amount' => number_format($amount, 2, '.', ''),
                ':wallet_id' => $walletId,
                ':to_wallet_id' => $toWalletId,
                ':category_id' => $categoryId,
                ':foreign_amount' => $foreignAmount !== null ? number_format($foreignAmount, 2, '.', '') : null,
                ':foreign_currency' => $foreignCurrency,
                ':exchange_rate' => $exchangeRate !== null ? number_format($exchangeRate, 4, '.', '') : null,
                ':note' => $note !== '' ? $note : null,
                ':receipt_filename' => $receiptFilename,
                ':tx_date' => $txDate,
            ]);

            $txId = (int) $pdo->lastInsertId();
            $fresh = self::fetchFormattedById($pdo, $txId, $userId);
            AuditService::log($pdo, $userId, 'transactions', $txId, 'create', null, $fresh);

            $pdo->commit();
            Response::success('লেনদেন সফলভাবে সংরক্ষিত হয়েছে', $fresh, 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function transfer(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('ট্রান্সফার আগেই সংরক্ষিত হয়েছে', self::fetchFormattedById($pdo, (int) $existingDup['id'], $userId));
        }

        $fromId = (int) ($body['from_wallet_id'] ?? $body['wallet_id'] ?? 0);
        $toId = (int) ($body['to_wallet_id'] ?? 0);
        $amount = round((float) ($body['amount'] ?? 0), 2);
        $feeAmount = round(max(0, (float) ($body['fee_amount'] ?? 0)), 2);
        $note = isset($body['note']) ? trim((string) $body['note']) : 'ওয়ালেট ট্রান্সফার';
        $txDate = self::normalizeDateTime($body['tx_date'] ?? null);

        if ($fromId <= 0 || $toId <= 0 || $fromId === $toId) {
            Response::error('সঠিক উৎস ও গন্তব্য ওয়ালেট নির্বাচন করুন', null, 422);
        }
        if ($amount <= 0) {
            Response::error('ট্রান্সফার পরিমাণ ০-এর বেশি হতে হবে', null, 422);
        }

        $pdo->beginTransaction();
        try {
            // Lock wallets in deterministic ID order to avoid deadlocks
            $firstId = min($fromId, $toId);
            $secondId = max($fromId, $toId);
            $w1 = AccountingService::lockWallet($pdo, $firstId, $userId);
            $w2 = AccountingService::lockWallet($pdo, $secondId, $userId);

            $fromWallet = ($w1 && (int) $w1['id'] === $fromId) ? $w1 : $w2;
            $toWallet = ($w1 && (int) $w1['id'] === $toId) ? $w1 : $w2;

            if (!$fromWallet || !$toWallet) {
                throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
            }
            if ($fromWallet['wallet_type'] === 'credit_card' || $toWallet['wallet_type'] === 'credit_card') {
                throw new RuntimeException('ক্রেডিট কার্ড বিল পরিশোধের জন্য কার্ড বিল পে অপশন ব্যবহার করুন');
            }

            $totalDeduct = round($amount + $feeAmount, 2);
            AccountingService::applyWalletCashFlow($pdo, $fromWallet, -$totalDeduct, true);
            AccountingService::applyWalletCashFlow($pdo, $toWallet, +$amount, true);

            $groupId = 'tr_' . bin2hex(random_bytes(8));

            $stmt = $pdo->prepare(
                'INSERT INTO transactions
                 (user_id, idempotency_key, tx_type, amount, fee_amount, wallet_id, to_wallet_id, note, tx_date, split_group_id)
                 VALUES
                 (:uid, :idem, "transfer", :amount, :fee, :from_id, :to_id, :note, :tx_date, :gid)'
            );
            $stmt->execute([
                ':uid' => $userId,
                ':idem' => $idempotencyKey,
                ':amount' => number_format($amount, 2, '.', ''),
                ':fee' => number_format($feeAmount, 2, '.', ''),
                ':from_id' => $fromId,
                ':to_id' => $toId,
                ':note' => $note !== '' ? $note : 'ওয়ালেট ট্রান্সফার',
                ':tx_date' => $txDate,
                ':gid' => $groupId,
            ]);
            $transferId = (int) $pdo->lastInsertId();

            if ($feeAmount > 0) {
                $feeCatStmt = $pdo->query("SELECT id FROM categories WHERE id = 19 AND type = 'expense' LIMIT 1");
                $feeCatId = $feeCatStmt->fetchColumn() ?: null;

                $feeStmt = $pdo->prepare(
                    'INSERT INTO transactions
                     (user_id, tx_type, amount, wallet_id, category_id, note, tx_date, split_group_id)
                     VALUES
                     (:uid, "fee", :amount, :wid, :cat_id, :note, :tx_date, :gid)'
                );
                $feeStmt->execute([
                    ':uid' => $userId,
                    ':amount' => number_format($feeAmount, 2, '.', ''),
                    ':wid' => $fromId,
                    ':cat_id' => $feeCatId,
                    ':note' => "ট্রান্সফার চার্জ ({$fromWallet['name']} -> {$toWallet['name']})",
                    ':tx_date' => $txDate,
                    ':gid' => $groupId,
                ]);
            }

            $fresh = self::fetchFormattedById($pdo, $transferId, $userId);
            AuditService::log($pdo, $userId, 'transactions', $transferId, 'create', null, $fresh);

            $pdo->commit();
            Response::success('ওয়ালেট ট্রান্সফার সফল হয়েছে', $fresh, 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function split(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('স্প্লিট বিল আগেই সংরক্ষিত হয়েছে', self::fetchFormattedById($pdo, (int) $existingDup['id'], $userId));
        }

        $walletId = (int) ($body['wallet_id'] ?? 0);
        $categoryId = !empty($body['category_id']) ? (int) $body['category_id'] : null;
        $totalAmount = round((float) ($body['total_amount'] ?? 0), 2);
        $myShare = round((float) ($body['my_share'] ?? 0), 2);
        $splits = $body['splits'] ?? [];
        $note = trim((string) ($body['note'] ?? 'শেয়ার্ড / স্প্লিট খরচ'));
        $receiptFilename = !empty($body['receipt_filename']) ? basename((string) $body['receipt_filename']) : null;
        $txDate = self::normalizeDateTime($body['tx_date'] ?? null);

        if ($walletId <= 0 || $totalAmount <= 0 || $myShare < 0 || !is_array($splits) || count($splits) === 0) {
            Response::error('ওয়ালেট, মোট টাকা, নিজের অংশ ও কমপক্ষে একজন বন্ধুর তথ্য দিন', null, 422);
        }
        if ($receiptFilename !== null && !str_starts_with($receiptFilename, $userId . '_')) {
            Response::error('অবৈধ রসিদ ফাইল', null, 403);
        }

        $friendsTotal = 0.0;
        $cleanSplits = [];
        foreach ($splits as $sp) {
            $amt = round((float) ($sp['amount'] ?? 0), 2);
            $partyId = !empty($sp['party_id']) ? (int) $sp['party_id'] : null;
            $friendName = trim((string) ($sp['name'] ?? ''));
            $friendPhone = isset($sp['phone']) ? trim((string) $sp['phone']) : null;
            if ($amt <= 0 || ($partyId === null && mb_strlen($friendName) < 2)) {
                Response::error('প্রতিটি বন্ধুর নাম এবং ০-এর বেশি টাকার পরিমাণ দিন', null, 422);
            }
            $friendsTotal = round($friendsTotal + $amt, 2);
            $cleanSplits[] = [
                'party_id' => $partyId,
                'name' => $friendName,
                'phone' => $friendPhone ?: null,
                'amount' => $amt,
            ];
        }

        if (abs(round($myShare + $friendsTotal, 2) - $totalAmount) > 0.01) {
            Response::error('আপনার অংশ এবং বন্ধুদের অংশের যোগফল মোট বিলের সমান হতে হবে', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
            if (!$wallet) {
                throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
            }

            // Deduct full bill from paying wallet
            AccountingService::applyWalletCashFlow($pdo, $wallet, -$totalAmount, true);

            $groupId = 'sp_' . bin2hex(random_bytes(8));
            $primaryTxId = null;

            if ($myShare > 0) {
                $expStmt = $pdo->prepare(
                    'INSERT INTO transactions
                     (user_id, idempotency_key, tx_type, amount, wallet_id, category_id, note, receipt_filename, tx_date, split_group_id)
                     VALUES
                     (:uid, :idem, "expense", :amount, :wid, :cat_id, :note, :receipt, :tx_date, :gid)'
                );
                $expStmt->execute([
                    ':uid' => $userId,
                    ':idem' => $idempotencyKey,
                    ':amount' => number_format($myShare, 2, '.', ''),
                    ':wid' => $walletId,
                    ':cat_id' => $categoryId,
                    ':note' => "{$note} (নিজের অংশ — মোট {$totalAmount} ৳)",
                    ':receipt' => $receiptFilename,
                    ':tx_date' => $txDate,
                    ':gid' => $groupId,
                ]);
                $primaryTxId = (int) $pdo->lastInsertId();
            }

            foreach ($cleanSplits as $idx => $sp) {
                $pid = $sp['party_id'];
                if ($pid === null) {
                    $findParty = $pdo->prepare(
                        "SELECT id FROM parties WHERE user_id = :uid AND party_type = 'person' AND name = :name AND deleted_at IS NULL LIMIT 1"
                    );
                    $findParty->execute([':uid' => $userId, ':name' => $sp['name']]);
                    $foundPid = $findParty->fetchColumn();

                    if ($foundPid) {
                        $pid = (int) $foundPid;
                    } else {
                        $insParty = $pdo->prepare(
                            "INSERT INTO parties (user_id, party_type, name, phone) VALUES (:uid, 'person', :name, :phone)"
                        );
                        $insParty->execute([':uid' => $userId, ':name' => $sp['name'], ':phone' => $sp['phone']]);
                        $pid = (int) $pdo->lastInsertId();
                    }
                } else {
                    $ownCheck = $pdo->prepare("SELECT id FROM parties WHERE id = :pid AND user_id = :uid AND deleted_at IS NULL LIMIT 1");
                    $ownCheck->execute([':pid' => $pid, ':uid' => $userId]);
                    if (!$ownCheck->fetch()) {
                        throw new RuntimeException('নির্বাচিত ব্যক্তি পাওয়া যায়নি');
                    }
                }

                // Store idempotency key on first inserted row if myShare == 0
                $rowIdem = ($primaryTxId === null && $idx === 0) ? $idempotencyKey : null;

                $loanTxStmt = $pdo->prepare(
                    'INSERT INTO transactions
                     (user_id, idempotency_key, tx_type, amount, wallet_id, party_id, note, receipt_filename, tx_date, split_group_id)
                     VALUES
                     (:uid, :idem, "loan_given", :amount, :wid, :pid, :note, :receipt, :tx_date, :gid)'
                );
                $loanTxStmt->execute([
                    ':uid' => $userId,
                    ':idem' => $rowIdem,
                    ':amount' => number_format($sp['amount'], 2, '.', ''),
                    ':wid' => $walletId,
                    ':pid' => $pid,
                    ':note' => "স্প্লিট বিল পাওনা: {$note}",
                    ':receipt' => $receiptFilename,
                    ':tx_date' => $txDate,
                    ':gid' => $groupId,
                ]);
                $loanTxId = (int) $pdo->lastInsertId();
                if ($primaryTxId === null) {
                    $primaryTxId = $loanTxId;
                }

                $ledStmt = $pdo->prepare(
                    'INSERT INTO ledger_entries
                     (user_id, party_id, entry_type, amount, wallet_id, transaction_id, note, entry_date)
                     VALUES
                     (:uid, :pid, "loan_given", :amount, :wid, :tx_id, :note, :edate)'
                );
                $ledStmt->execute([
                    ':uid' => $userId,
                    ':pid' => $pid,
                    ':amount' => number_format($sp['amount'], 2, '.', ''),
                    ':wid' => $walletId,
                    ':tx_id' => $loanTxId,
                    ':note' => "স্প্লিট বিল ({$note})",
                    ':edate' => $txDate,
                ]);
            }

            $fresh = self::fetchFormattedById($pdo, $primaryTxId, $userId);
            AuditService::log($pdo, $userId, 'transactions', $primaryTxId, 'create', null, [
                'split_group_id' => $groupId,
                'total_amount' => $totalAmount,
                'my_share' => $myShare,
                'friends_total' => $friendsTotal,
            ]);

            $pdo->commit();
            Response::success('স্প্লিট বিল ও পাওনা সফলভাবে যুক্ত হয়েছে', $fresh, 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function update(PDO $pdo, array $user, int $txId): never
    {
        $userId = (int) $user['id'];
        $body = Response::getJsonBody();

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT * FROM transactions WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $stmt->execute([':id' => $txId, ':uid' => $userId]);
            $oldTx = $stmt->fetch();

            if (!$oldTx) {
                $pdo->rollBack();
                Response::error('লেনদেন পাওয়া যায়নি', null, 404);
            }
            if (!in_array($oldTx['tx_type'], ['income', 'expense', 'card_bill_pay'], true)) {
                throw new RuntimeException('এই ধরনের লেনদেন সরাসরি এডিট করা যাবে না; মুছে নতুন করে এন্ট্রি করুন');
            }

            $newAmount = isset($body['amount']) ? round((float) $body['amount'], 2) : (float) $oldTx['amount'];
            $newWalletId = isset($body['wallet_id']) ? (int) $body['wallet_id'] : (int) $oldTx['wallet_id'];
            $newToWalletId = array_key_exists('to_wallet_id', $body)
                ? (!empty($body['to_wallet_id']) ? (int) $body['to_wallet_id'] : null)
                : ($oldTx['to_wallet_id'] !== null ? (int) $oldTx['to_wallet_id'] : null);
            $newCatId = array_key_exists('category_id', $body)
                ? (!empty($body['category_id']) ? (int) $body['category_id'] : null)
                : ($oldTx['category_id'] !== null ? (int) $oldTx['category_id'] : null);
            $newNote = array_key_exists('note', $body) ? trim((string) $body['note']) : $oldTx['note'];
            $newDate = isset($body['tx_date']) ? self::normalizeDateTime($body['tx_date']) : $oldTx['tx_date'];
            $newReceipt = array_key_exists('receipt_filename', $body)
                ? (!empty($body['receipt_filename']) ? basename((string) $body['receipt_filename']) : null)
                : $oldTx['receipt_filename'];

            if ($newAmount <= 0) {
                throw new RuntimeException('টাকার পরিমাণ ০-এর বেশি হতে হবে');
            }
            if ($newReceipt !== null && !str_starts_with($newReceipt, $userId . '_')) {
                throw new RuntimeException('অবৈধ রসিদ ফাইল');
            }

            // Reverse old wallet impact first, then apply new wallet impact
            AccountingService::reverseTransactionEffect($pdo, $userId, $oldTx);

            $wallet = AccountingService::lockWallet($pdo, $newWalletId, $userId);
            if (!$wallet) {
                throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
            }

            if ($oldTx['tx_type'] === 'income') {
                if ($wallet['wallet_type'] === 'credit_card') {
                    throw new RuntimeException('আয়ের টাকা ক্রেডিট কার্ডে রাখা যাবে না');
                }
                AccountingService::applyWalletCashFlow($pdo, $wallet, +$newAmount, true);
            } elseif ($oldTx['tx_type'] === 'expense') {
                AccountingService::applyWalletCashFlow($pdo, $wallet, -$newAmount, true);
            } elseif ($oldTx['tx_type'] === 'card_bill_pay') {
                if (!$newToWalletId) {
                    throw new RuntimeException('ক্রেডিট কার্ড নির্বাচন করুন');
                }
                $card = AccountingService::lockWallet($pdo, $newToWalletId, $userId);
                if (!$card || $card['wallet_type'] !== 'credit_card') {
                    throw new RuntimeException('সঠিক ক্রেডিট কার্ড নির্বাচন করুন');
                }
                AccountingService::applyWalletCashFlow($pdo, $wallet, -$newAmount, true);
                AccountingService::applyWalletCashFlow($pdo, $card, +$newAmount, false);
            }

            $upd = $pdo->prepare(
                'UPDATE transactions
                 SET amount = :amount, wallet_id = :wid, to_wallet_id = :twid,
                     category_id = :cat_id, note = :note, receipt_filename = :receipt, tx_date = :tx_date
                 WHERE id = :id AND user_id = :uid'
            );
            $upd->execute([
                ':amount' => number_format($newAmount, 2, '.', ''),
                ':wid' => $newWalletId,
                ':twid' => $newToWalletId,
                ':cat_id' => $newCatId,
                ':note' => $newNote !== '' ? $newNote : null,
                ':receipt' => $newReceipt,
                ':tx_date' => $newDate,
                ':id' => $txId,
                ':uid' => $userId,
            ]);

            $fresh = self::fetchFormattedById($pdo, $txId, $userId);
            AuditService::log($pdo, $userId, 'transactions', $txId, 'update', $oldTx, $fresh);

            $pdo->commit();
            Response::success('লেনদেন আপডেট হয়েছে', $fresh);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function destroy(PDO $pdo, array $user, int $txId): never
    {
        $userId = (int) $user['id'];

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT * FROM transactions WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $stmt->execute([':id' => $txId, ':uid' => $userId]);
            $target = $stmt->fetch();

            if (!$target) {
                $pdo->rollBack();
                Response::error('লেনদেন পাওয়া যায়নি', null, 404);
            }

            $rowsToDelete = [$target];
            if (!empty($target['split_group_id'])) {
                $grpStmt = $pdo->prepare(
                    'SELECT * FROM transactions WHERE user_id = :uid AND split_group_id = :gid AND deleted_at IS NULL FOR UPDATE'
                );
                $grpStmt->execute([':uid' => $userId, ':gid' => $target['split_group_id']]);
                $rowsToDelete = $grpStmt->fetchAll();
            }

            $delTxStmt = $pdo->prepare('UPDATE transactions SET deleted_at = NOW() WHERE id = :id AND user_id = :uid');
            $delLedStmt = $pdo->prepare('UPDATE ledger_entries SET deleted_at = NOW() WHERE transaction_id = :tx_id AND user_id = :uid');

            foreach ($rowsToDelete as $row) {
                AccountingService::reverseTransactionEffect($pdo, $userId, $row);
                if ($row['reference_type'] === 'emi_loan' && !empty($row['reference_id'])) {
                    $emiUpd = $pdo->prepare(
                        'UPDATE emi_loans
                         SET paid_amount = GREATEST(0, paid_amount - :amt),
                             paid_installments = GREATEST(0, paid_installments - 1),
                             status = "active"
                         WHERE id = :eid AND user_id = :uid'
                    );
                    $emiUpd->execute([
                        ':amt' => number_format((float) $row['amount'], 2, '.', ''),
                        ':eid' => (int) $row['reference_id'],
                        ':uid' => $userId,
                    ]);
                } elseif ($row['reference_type'] === 'savings_goal' && !empty($row['reference_id'])) {
                    $delta = ($row['tx_type'] === 'savings_withdraw') ? +(float) $row['amount'] : -(float) $row['amount'];
                    $savUpd = $pdo->prepare(
                        'UPDATE savings_goals
                         SET current_amount = GREATEST(0, current_amount + :delta),
                             status = "active"
                         WHERE id = :sid AND user_id = :uid'
                    );
                    $savUpd->execute([
                        ':delta' => number_format($delta, 2, '.', ''),
                        ':sid' => (int) $row['reference_id'],
                        ':uid' => $userId,
                    ]);
                } elseif ($row['reference_type'] === 'deposit_asset' && !empty($row['reference_id'])) {
                    if ($row['tx_type'] === 'deposit_refund') {
                        $astUpd = $pdo->prepare(
                            'UPDATE deposits_assets
                             SET refunded_amount = GREATEST(0, refunded_amount - :amt),
                                 current_value = current_value + :amt2,
                                 status = "active"
                             WHERE id = :aid AND user_id = :uid'
                        );
                        $astUpd->execute([
                            ':amt' => number_format((float) $row['amount'], 2, '.', ''),
                            ':amt2' => number_format((float) $row['amount'], 2, '.', ''),
                            ':aid' => (int) $row['reference_id'],
                            ':uid' => $userId,
                        ]);
                    } elseif ($row['tx_type'] === 'deposit_deduction') {
                        $astUpd = $pdo->prepare(
                            'UPDATE deposits_assets
                             SET deducted_amount = GREATEST(0, deducted_amount - :amt),
                                 current_value = current_value + :amt2,
                                 status = "active"
                             WHERE id = :aid AND user_id = :uid'
                        );
                        $astUpd->execute([
                            ':amt' => number_format((float) $row['amount'], 2, '.', ''),
                            ':amt2' => number_format((float) $row['amount'], 2, '.', ''),
                            ':aid' => (int) $row['reference_id'],
                            ':uid' => $userId,
                        ]);
                    }
                }
                $delTxStmt->execute([':id' => (int) $row['id'], ':uid' => $userId]);
                $delLedStmt->execute([':tx_id' => (int) $row['id'], ':uid' => $userId]);
                AuditService::log($pdo, $userId, 'transactions', (int) $row['id'], 'soft_delete', $row, null);
            }

            $pdo->commit();
            Response::success('লেনদেন মুছে ফেলা হয়েছে এবং ওয়ালেট ব্যালেন্স সমন্বয় করা হয়েছে');
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    private static function fetchFormattedById(PDO $pdo, int $txId, int $userId): array
    {
        $stmt = $pdo->prepare(
            'SELECT t.*,
                w.name AS wallet_name, w.wallet_type AS wallet_type,
                tw.name AS to_wallet_name, tw.wallet_type AS to_wallet_type,
                c.name_bn AS category_name_bn, c.name_en AS category_name_en, c.color AS category_color,
                p.name AS party_name, p.party_type AS party_type
             FROM transactions t
             LEFT JOIN wallets w ON t.wallet_id = w.id
             LEFT JOIN wallets tw ON t.to_wallet_id = tw.id
             LEFT JOIN categories c ON t.category_id = c.id
             LEFT JOIN parties p ON t.party_id = p.id
             WHERE t.id = :id AND t.user_id = :uid LIMIT 1'
        );
        $stmt->execute([':id' => $txId, ':uid' => $userId]);
        $row = $stmt->fetch();
        return $row ? self::formatTransaction($row) : [];
    }

    private static function formatTransaction(array $row): array
    {
        return [
            'id' => (int) $row['id'],
            'tx_type' => $row['tx_type'],
            'amount' => (float) $row['amount'],
            'fee_amount' => (float) $row['fee_amount'],
            'wallet_id' => (int) $row['wallet_id'],
            'wallet_name' => $row['wallet_name'] ?? null,
            'wallet_type' => $row['wallet_type'] ?? null,
            'to_wallet_id' => $row['to_wallet_id'] !== null ? (int) $row['to_wallet_id'] : null,
            'to_wallet_name' => $row['to_wallet_name'] ?? null,
            'category_id' => $row['category_id'] !== null ? (int) $row['category_id'] : null,
            'category_name_bn' => $row['category_name_bn'] ?? null,
            'category_name_en' => $row['category_name_en'] ?? null,
            'category_color' => $row['category_color'] ?? '#64748b',
            'party_id' => $row['party_id'] !== null ? (int) $row['party_id'] : null,
            'party_name' => $row['party_name'] ?? null,
            'foreign_amount' => $row['foreign_amount'] !== null ? (float) $row['foreign_amount'] : null,
            'foreign_currency' => $row['foreign_currency'],
            'exchange_rate' => $row['exchange_rate'] !== null ? (float) $row['exchange_rate'] : null,
            'note' => $row['note'],
            'receipt_filename' => $row['receipt_filename'],
            'tx_date' => $row['tx_date'],
            'split_group_id' => $row['split_group_id'],
            'created_at' => $row['created_at'],
        ];
    }

    private static function isValidCategory(PDO $pdo, int $categoryId, int $userId, string $expectedType): bool
    {
        $stmt = $pdo->prepare(
            'SELECT id FROM categories WHERE id = :cid AND (user_id IS NULL OR user_id = :uid) AND type = :type AND is_active = 1 LIMIT 1'
        );
        $stmt->execute([':cid' => $categoryId, ':uid' => $userId, ':type' => $expectedType]);
        return (bool) $stmt->fetch();
    }

    private static function normalizeDateTime(?string $input): string
    {
        if ($input === null || trim($input) === '') {
            return date('Y-m-d H:i:s');
        }
        $ts = strtotime(str_replace('T', ' ', trim($input)));
        return $ts !== false ? date('Y-m-d H:i:s', $ts) : date('Y-m-d H:i:s');
    }
}

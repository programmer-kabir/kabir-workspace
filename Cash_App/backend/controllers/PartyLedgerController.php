<?php
/**
 * My Cash — Parties (Person, Shop, Customer) & Loan/Baki Khata Controller
 */

require_once dirname(__DIR__) . '/services/AccountingService.php';
require_once dirname(__DIR__) . '/services/AuditService.php';
require_once dirname(__DIR__) . '/services/LedgerService.php';

class PartyLedgerController
{
    public static function indexParties(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $typeFilter = (string) ($_GET['type'] ?? 'all');
        $statusFilter = (string) ($_GET['status'] ?? 'all');
        $search = trim((string) ($_GET['search'] ?? ''));

        $where = ['p.user_id = :uid', 'p.deleted_at IS NULL'];
        $params = [':uid' => $userId];

        if (in_array($typeFilter, ['person', 'shop', 'customer'], true)) {
            $where[] = 'p.party_type = :ptype';
            $params[':ptype'] = $typeFilter;
        }
        if ($search !== '') {
            $where[] = '(p.name LIKE :q1 OR p.phone LIKE :q2 OR p.shop_category LIKE :q3)';
            $params[':q1'] = "%{$search}%";
            $params[':q2'] = "%{$search}%";
            $params[':q3'] = "%{$search}%";
        }

        $sql = 'SELECT p.*,
                COALESCE(SUM(CASE WHEN l.entry_type = "loan_given" THEN l.amount ELSE 0 END), 0) AS loan_given,
                COALESCE(SUM(CASE WHEN l.entry_type = "loan_taken" THEN l.amount ELSE 0 END), 0) AS loan_taken,
                COALESCE(SUM(CASE WHEN l.entry_type = "repay_received" THEN l.amount ELSE 0 END), 0) AS repay_received,
                COALESCE(SUM(CASE WHEN l.entry_type = "repay_paid" THEN l.amount ELSE 0 END), 0) AS repay_paid,
                COALESCE(SUM(CASE WHEN l.entry_type = "baki_added" THEN l.amount ELSE 0 END), 0) AS baki_added,
                COALESCE(SUM(CASE WHEN l.entry_type = "baki_paid" THEN l.amount ELSE 0 END), 0) AS baki_paid,
                COALESCE(SUM(CASE WHEN l.entry_type = "shop_advance" THEN l.amount ELSE 0 END), 0) AS shop_advance,
                COALESCE(SUM(CASE WHEN l.entry_type = "customer_baki_added" THEN l.amount ELSE 0 END), 0) AS cust_added,
                COALESCE(SUM(CASE WHEN l.entry_type = "customer_baki_paid" THEN l.amount ELSE 0 END), 0) AS cust_paid,
                COALESCE(SUM(CASE WHEN l.entry_type = "discount_waived" THEN l.amount ELSE 0 END), 0) AS disc_waived,
                COALESCE(SUM(CASE WHEN l.entry_type = "payable_waived" THEN l.amount ELSE 0 END), 0) AS pay_waived,
                COALESCE(SUM(CASE WHEN l.entry_type = "bad_debt_writeoff" THEN l.amount ELSE 0 END), 0) AS writeoff,
                MAX(l.entry_date) AS last_entry_date,
                MIN(CASE WHEN l.due_date IS NOT NULL AND l.due_date >= "2000-01-01" THEN l.due_date ELSE NULL END) AS first_due_date,
                MAX(l.due_date) AS latest_due_date,
                COUNT(l.id) AS entry_count
            FROM parties p
            LEFT JOIN ledger_entries l ON l.party_id = p.id AND l.deleted_at IS NULL
            WHERE ' . implode(' AND ', $where) . '
            GROUP BY p.id
            ORDER BY p.is_archived ASC, COALESCE(MAX(l.entry_date), p.created_at) DESC';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $today = date('Y-m-d');

        $parties = [];
        foreach ($stmt->fetchAll() as $r) {
            if ($r['party_type'] === 'shop') {
                $bal = round((float) $r['baki_added'] - ((float) $r['baki_paid'] + (float) $r['shop_advance'] + (float) $r['disc_waived']), 2);
                $status = $bal > 0 ? 'due' : ($bal < 0 ? 'advance' : 'cleared');
            } elseif ($r['party_type'] === 'customer') {
                $bal = round((float) $r['cust_added'] - ((float) $r['cust_paid'] + (float) $r['disc_waived'] + (float) $r['writeoff']), 2);
                $status = $bal > 0 ? 'receivable' : ($bal < 0 ? 'advance' : 'cleared');
            } else {
                $bal = round(
                    ((float) $r['loan_given'] + (float) $r['repay_paid'] + (float) $r['pay_waived'])
                    - ((float) $r['loan_taken'] + (float) $r['repay_received'] + (float) $r['writeoff'] + (float) $r['disc_waived']),
                    2
                );
                $status = $bal > 0 ? 'receivable' : ($bal < 0 ? 'payable' : 'cleared');
            }

            $isOverdue = ($bal != 0.0 && !empty($r['latest_due_date']) && $r['latest_due_date'] < $today);

            if ($statusFilter === 'active' && $bal == 0.0) continue;
            if ($statusFilter === 'cleared' && $bal != 0.0) continue;
            if ($statusFilter === 'receivable' && $bal <= 0) continue;
            if ($statusFilter === 'payable' && $bal >= 0) continue;
            if ($statusFilter === 'overdue' && !$isOverdue) continue;

            $parties[] = [
                'id' => (int) $r['id'],
                'party_type' => $r['party_type'],
                'name' => $r['name'],
                'phone' => $r['phone'],
                'shop_category' => $r['shop_category'],
                'address_note' => $r['address_note'],
                'is_archived' => (int) $r['is_archived'] === 1,
                'net_balance' => $bal,
                'status' => $status,
                'is_overdue' => $isOverdue,
                'latest_due_date' => $r['latest_due_date'],
                'last_entry_date' => $r['last_entry_date'],
                'entry_count' => (int) $r['entry_count'],
            ];
        }

        Response::success('ব্যক্তি ও দোকানের তালিকা', [
            'parties' => $parties,
            'summary' => LedgerService::getSummaryTotals($pdo, $userId),
        ]);
    }

    public static function storeParty(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $partyType = (string) ($body['party_type'] ?? 'person');
        $name = trim((string) ($body['name'] ?? ''));
        $phone = isset($body['phone']) ? trim((string) $body['phone']) : null;
        $shopCategory = isset($body['shop_category']) ? trim((string) $body['shop_category']) : null;
        $addressNote = isset($body['address_note']) ? trim((string) $body['address_note']) : null;

        if (!in_array($partyType, ['person', 'shop', 'customer'], true)) {
            Response::error('অবৈধ ধরন', null, 422);
        }
        if (mb_strlen($name) < 2) {
            Response::error('নাম কমপক্ষে ২ অক্ষরের হতে হবে', null, 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO parties (user_id, party_type, name, phone, shop_category, address_note)
             VALUES (:uid, :ptype, :name, :phone, :scat, :addr)'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':ptype' => $partyType,
            ':name' => $name,
            ':phone' => $phone !== '' ? $phone : null,
            ':scat' => $shopCategory !== '' ? $shopCategory : null,
            ':addr' => $addressNote !== '' ? $addressNote : null,
        ]);

        $id = (int) $pdo->lastInsertId();
        Response::success('নতুন খাতা তৈরি হয়েছে', [
            'id' => $id,
            'party_type' => $partyType,
            'name' => $name,
            'phone' => $phone ?: null,
            'shop_category' => $shopCategory ?: null,
            'address_note' => $addressNote ?: null,
            'net_balance' => 0.0,
            'status' => 'cleared',
            'is_overdue' => false,
            'entry_count' => 0,
        ], 201);
    }

    public static function updateParty(PDO $pdo, array $user, int $partyId): never
    {
        $userId = (int) $user['id'];
        $party = self::findOwnedParty($pdo, $partyId, $userId);
        if (!$party) {
            Response::error('খাতা পাওয়া যায়নি', null, 404);
        }

        $body = Response::getJsonBody();
        $name = isset($body['name']) ? trim((string) $body['name']) : $party['name'];
        $phone = array_key_exists('phone', $body) ? trim((string) $body['phone']) : $party['phone'];
        $shopCategory = array_key_exists('shop_category', $body) ? trim((string) $body['shop_category']) : $party['shop_category'];
        $addressNote = array_key_exists('address_note', $body) ? trim((string) $body['address_note']) : $party['address_note'];
        $isArchived = isset($body['is_archived']) ? ((bool) $body['is_archived'] ? 1 : 0) : (int) $party['is_archived'];

        if (mb_strlen($name) < 2) {
            Response::error('নাম কমপক্ষে ২ অক্ষরের হতে হবে', null, 422);
        }

        $upd = $pdo->prepare(
            'UPDATE parties SET name = :name, phone = :phone, shop_category = :scat, address_note = :addr, is_archived = :arch
             WHERE id = :id AND user_id = :uid'
        );
        $upd->execute([
            ':name' => $name,
            ':phone' => $phone !== '' ? $phone : null,
            ':scat' => $shopCategory !== '' ? $shopCategory : null,
            ':addr' => $addressNote !== '' ? $addressNote : null,
            ':arch' => $isArchived,
            ':id' => $partyId,
            ':uid' => $userId,
        ]);

        Response::success('তথ্য আপডেট হয়েছে');
    }

    public static function partyLedger(PDO $pdo, array $user, int $partyId): never
    {
        $userId = (int) $user['id'];
        $party = self::findOwnedParty($pdo, $partyId, $userId);
        if (!$party) {
            Response::error('খাতা পাওয়া যায়নি', null, 404);
        }

        $stmt = $pdo->prepare(
            'SELECT l.*, w.name AS wallet_name
             FROM ledger_entries l
             LEFT JOIN wallets w ON l.wallet_id = w.id
             WHERE l.user_id = :uid AND l.party_id = :pid AND l.deleted_at IS NULL
             ORDER BY l.entry_date ASC, l.id ASC'
        );
        $stmt->execute([':uid' => $userId, ':pid' => $partyId]);
        $rows = $stmt->fetchAll();

        $running = 0.0;
        $entries = [];
        foreach ($rows as $row) {
            $amt = (float) $row['amount'];
            $et = $row['entry_type'];
            if ($party['party_type'] === 'shop') {
                if ($et === 'baki_added') $running += $amt;
                else $running -= $amt;
            } elseif ($party['party_type'] === 'customer') {
                if ($et === 'customer_baki_added') $running += $amt;
                else $running -= $amt;
            } else {
                if (in_array($et, ['loan_given', 'repay_paid', 'payable_waived'], true)) $running += $amt;
                else $running -= $amt;
            }
            $running = round($running, 2);

            $entries[] = [
                'id' => (int) $row['id'],
                'entry_type' => $et,
                'amount' => $amt,
                'advance_used_amount' => (float) $row['advance_used_amount'],
                'items' => !empty($row['items_json']) ? json_decode($row['items_json'], true) : null,
                'wallet_id' => $row['wallet_id'] !== null ? (int) $row['wallet_id'] : null,
                'wallet_name' => $row['wallet_name'],
                'transaction_id' => $row['transaction_id'] !== null ? (int) $row['transaction_id'] : null,
                'due_date' => $row['due_date'],
                'promise_note' => $row['promise_note'],
                'note' => $row['note'],
                'entry_date' => $row['entry_date'],
                'running_balance' => $running,
            ];
        }

        $entries = array_reverse($entries);
        $netBal = LedgerService::getPartyBalance($pdo, $userId, $partyId, $party['party_type']);

        Response::success('বিস্তারিত খাতা', [
            'party' => [
                'id' => (int) $party['id'],
                'party_type' => $party['party_type'],
                'name' => $party['name'],
                'phone' => $party['phone'],
                'shop_category' => $party['shop_category'],
                'address_note' => $party['address_note'],
                'net_balance' => $netBal,
            ],
            'entries' => $entries,
        ]);
    }

    public static function recordLoan(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = LedgerService::findLedgerByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('লোন এন্ট্রি আগেই সংরক্ষিত হয়েছে', ['id' => (int) $existingDup['id']]);
        }

        $partyId = (int) ($body['party_id'] ?? 0);
        $entryType = (string) ($body['entry_type'] ?? '');
        $amount = round((float) ($body['amount'] ?? 0), 2);
        $walletId = !empty($body['wallet_id']) ? (int) $body['wallet_id'] : null;
        $dueDate = !empty($body['due_date']) ? trim((string) $body['due_date']) : null;
        $promiseNote = isset($body['promise_note']) ? trim((string) $body['promise_note']) : null;
        $note = isset($body['note']) ? trim((string) $body['note']) : null;
        $entryDate = self::normalizeDateTime($body['entry_date'] ?? null);

        $allowed = ['loan_given', 'loan_taken', 'repay_received', 'repay_paid', 'discount_waived', 'payable_waived', 'bad_debt_writeoff'];
        if ($partyId <= 0 || !in_array($entryType, $allowed, true) || $amount <= 0) {
            Response::error('ব্যক্তি, ধরন এবং ০-এর বেশি টাকার পরিমাণ দিন', null, 422);
        }

        $needsCash = in_array($entryType, ['loan_given', 'loan_taken', 'repay_received', 'repay_paid'], true);
        if ($needsCash && !$walletId) {
            Response::error('ওয়ালেট নির্বাচন করুন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $party = self::findOwnedParty($pdo, $partyId, $userId);
            if (!$party || $party['party_type'] !== 'person') {
                throw new RuntimeException('ব্যক্তি পাওয়া যায়নি');
            }

            $txId = null;
            if ($needsCash) {
                $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
                if (!$wallet) {
                    throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
                }
                if ($wallet['wallet_type'] === 'credit_card' && in_array($entryType, ['loan_taken', 'repay_received'], true)) {
                    throw new RuntimeException('লোন নেওয়া বা ফেরত পাওয়া টাকা ক্রেডিট কার্ডে রাখা যাবে না');
                }

                $isCashIn = in_array($entryType, ['loan_taken', 'repay_received'], true);
                AccountingService::applyWalletCashFlow($pdo, $wallet, $isCashIn ? +$amount : -$amount, true);

                $txTypeMap = [
                    'loan_given' => 'loan_given',
                    'loan_taken' => 'loan_taken',
                    'repay_received' => 'loan_repay_in',
                    'repay_paid' => 'loan_repay_out',
                ];
                $txStmt = $pdo->prepare(
                    'INSERT INTO transactions (user_id, tx_type, amount, wallet_id, party_id, note, tx_date)
                     VALUES (:uid, :tx_type, :amount, :wid, :pid, :note, :tx_date)'
                );
                $txStmt->execute([
                    ':uid' => $userId,
                    ':tx_type' => $txTypeMap[$entryType],
                    ':amount' => number_format($amount, 2, '.', ''),
                    ':wid' => $walletId,
                    ':pid' => $partyId,
                    ':note' => ($note ?: $entryType) . " — {$party['name']}",
                    ':tx_date' => $entryDate,
                ]);
                $txId = (int) $pdo->lastInsertId();
            }

            $ledStmt = $pdo->prepare(
                'INSERT INTO ledger_entries
                 (user_id, party_id, idempotency_key, entry_type, amount, wallet_id, transaction_id, due_date, promise_note, note, entry_date)
                 VALUES
                 (:uid, :pid, :idem, :etype, :amount, :wid, :tx_id, :due, :pnote, :note, :edate)'
            );
            $ledStmt->execute([
                ':uid' => $userId,
                ':pid' => $partyId,
                ':idem' => $idempotencyKey,
                ':etype' => $entryType,
                ':amount' => number_format($amount, 2, '.', ''),
                ':wid' => $needsCash ? $walletId : null,
                ':tx_id' => $txId,
                ':due' => $dueDate ?: null,
                ':pnote' => $promiseNote ?: null,
                ':note' => $note ?: null,
                ':edate' => $entryDate,
            ]);

            $ledId = (int) $pdo->lastInsertId();
            $newBalance = LedgerService::getPartyBalance($pdo, $userId, $partyId, 'person');
            AuditService::log($pdo, $userId, 'ledger_entries', $ledId, 'create', null, [
                'party_id' => $partyId,
                'entry_type' => $entryType,
                'amount' => $amount,
                'new_balance' => $newBalance,
            ]);

            $pdo->commit();
            Response::success('লোন হিসাব সফলভাবে যুক্ত হয়েছে', [
                'id' => $ledId,
                'net_balance' => $newBalance,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function recordBaki(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = LedgerService::findLedgerByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('বাকি এন্ট্রি আগেই সংরক্ষিত হয়েছে', ['id' => (int) $existingDup['id']]);
        }

        $partyId = (int) ($body['party_id'] ?? 0);
        $entryType = (string) ($body['entry_type'] ?? '');
        $items = isset($body['items']) && is_array($body['items']) ? $body['items'] : null;

        $amount = round((float) ($body['amount'] ?? 0), 2);
        if ($amount <= 0 && $items) {
            $sum = 0.0;
            foreach ($items as $it) {
                $qty = max(1, (float) ($it['qty'] ?? 1));
                $price = (float) ($it['price'] ?? 0);
                $sum += $qty * $price;
            }
            $amount = round($sum, 2);
        }

        $walletId = !empty($body['wallet_id']) ? (int) $body['wallet_id'] : null;
        $note = isset($body['note']) ? trim((string) $body['note']) : null;
        $entryDate = self::normalizeDateTime($body['entry_date'] ?? null);

        $allowed = ['baki_added', 'baki_paid', 'shop_advance', 'customer_baki_added', 'customer_baki_paid', 'discount_waived', 'bad_debt_writeoff'];
        if ($partyId <= 0 || !in_array($entryType, $allowed, true) || $amount <= 0) {
            Response::error('দোকান/কাস্টমার, ধরন এবং ০-এর বেশি টাকার পরিমাণ দিন', null, 422);
        }

        $needsCash = in_array($entryType, ['baki_paid', 'shop_advance', 'customer_baki_paid'], true);
        if ($needsCash && !$walletId) {
            Response::error('ওয়ালেট নির্বাচন করুন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $party = self::findOwnedParty($pdo, $partyId, $userId);
            if (!$party) {
                throw new RuntimeException('দোকান বা কাস্টমার পাওয়া যায়নি');
            }

            if ($party['party_type'] === 'shop' && !in_array($entryType, ['baki_added', 'baki_paid', 'shop_advance', 'discount_waived'], true)) {
                throw new RuntimeException('দোকানের খাতার জন্য অবৈধ এন্ট্রি ধরন');
            }
            if ($party['party_type'] === 'customer' && !in_array($entryType, ['customer_baki_added', 'customer_baki_paid', 'discount_waived', 'bad_debt_writeoff'], true)) {
                throw new RuntimeException('কাস্টমার খাতার জন্য অবৈধ এন্ট্রি ধরন');
            }

            $advanceUsed = 0.00;
            if ($entryType === 'baki_added') {
                $currentBal = LedgerService::getPartyBalance($pdo, $userId, $partyId, 'shop');
                if ($currentBal < 0) {
                    $availableAdvance = abs($currentBal);
                    $advanceUsed = round(min($amount, $availableAdvance), 2);
                }
            }

            $txId = null;
            if ($needsCash) {
                $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
                if (!$wallet) {
                    throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
                }
                if ($entryType === 'customer_baki_paid') {
                    if ($wallet['wallet_type'] === 'credit_card') {
                        throw new RuntimeException('কাস্টমারের টাকা ক্রেডিট কার্ডে রাখা যাবে না');
                    }
                    AccountingService::applyWalletCashFlow($pdo, $wallet, +$amount, true);
                    $txType = 'customer_baki_in';
                    $catId = null;
                } else {
                    AccountingService::applyWalletCashFlow($pdo, $wallet, -$amount, true);
                    $txType = ($entryType === 'shop_advance') ? 'shop_advance' : 'baki_payment';
                    $catId = ($entryType === 'baki_paid') ? 20 : null; // Category 20: Shop Baki Payment
                }

                $txStmt = $pdo->prepare(
                    'INSERT INTO transactions (user_id, tx_type, amount, wallet_id, category_id, party_id, note, tx_date)
                     VALUES (:uid, :tx_type, :amount, :wid, :cat_id, :pid, :note, :tx_date)'
                );
                $txStmt->execute([
                    ':uid' => $userId,
                    ':tx_type' => $txType,
                    ':amount' => number_format($amount, 2, '.', ''),
                    ':wid' => $walletId,
                    ':cat_id' => $catId,
                    ':pid' => $partyId,
                    ':note' => ($note ?: $entryType) . " — {$party['name']}",
                    ':tx_date' => $entryDate,
                ]);
                $txId = (int) $pdo->lastInsertId();
            }

            $ledStmt = $pdo->prepare(
                'INSERT INTO ledger_entries
                 (user_id, party_id, idempotency_key, entry_type, amount, advance_used_amount, items_json, wallet_id, transaction_id, note, entry_date)
                 VALUES
                 (:uid, :pid, :idem, :etype, :amount, :adv_used, :items, :wid, :tx_id, :note, :edate)'
            );
            $ledStmt->execute([
                ':uid' => $userId,
                ':pid' => $partyId,
                ':idem' => $idempotencyKey,
                ':etype' => $entryType,
                ':amount' => number_format($amount, 2, '.', ''),
                ':adv_used' => number_format($advanceUsed, 2, '.', ''),
                ':items' => $items !== null ? json_encode($items, JSON_UNESCAPED_UNICODE) : null,
                ':wid' => $needsCash ? $walletId : null,
                ':tx_id' => $txId,
                ':note' => $note ?: null,
                ':edate' => $entryDate,
            ]);

            $ledId = (int) $pdo->lastInsertId();
            $newBalance = LedgerService::getPartyBalance($pdo, $userId, $partyId, $party['party_type']);
            AuditService::log($pdo, $userId, 'ledger_entries', $ledId, 'create', null, [
                'party_id' => $partyId,
                'entry_type' => $entryType,
                'amount' => $amount,
                'advance_used_amount' => $advanceUsed,
                'new_balance' => $newBalance,
            ]);

            $pdo->commit();
            Response::success('বাকি খাতা সফলভাবে আপডেট হয়েছে', [
                'id' => $ledId,
                'advance_used_amount' => $advanceUsed,
                'net_balance' => $newBalance,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function deleteLedgerEntry(PDO $pdo, array $user, int $entryId): never
    {
        $userId = (int) $user['id'];

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT * FROM ledger_entries WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $stmt->execute([':id' => $entryId, ':uid' => $userId]);
            $entry = $stmt->fetch();
            if (!$entry) {
                $pdo->rollBack();
                Response::error('এন্ট্রি পাওয়া যায়নি', null, 404);
            }

            if (!empty($entry['transaction_id'])) {
                $txStmt = $pdo->prepare(
                    'SELECT * FROM transactions WHERE id = :tx_id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
                );
                $txStmt->execute([':tx_id' => (int) $entry['transaction_id'], ':uid' => $userId]);
                $tx = $txStmt->fetch();
                if ($tx) {
                    AccountingService::reverseTransactionEffect($pdo, $userId, $tx);
                    $delTx = $pdo->prepare('UPDATE transactions SET deleted_at = NOW() WHERE id = :id');
                    $delTx->execute([':id' => (int) $tx['id']]);
                    AuditService::log($pdo, $userId, 'transactions', (int) $tx['id'], 'soft_delete', $tx, null);
                }
            }

            $delLed = $pdo->prepare('UPDATE ledger_entries SET deleted_at = NOW() WHERE id = :id AND user_id = :uid');
            $delLed->execute([':id' => $entryId, ':uid' => $userId]);
            AuditService::log($pdo, $userId, 'ledger_entries', $entryId, 'soft_delete', $entry, null);

            $pdo->commit();
            Response::success('খাতার এন্ট্রি মুছে ফেলা হয়েছে এবং ব্যালেন্স সমন্বয় হয়েছে');
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    private static function findOwnedParty(PDO $pdo, int $partyId, int $userId): ?array
    {
        $stmt = $pdo->prepare('SELECT * FROM parties WHERE id = :id AND user_id = :uid AND deleted_at IS NULL LIMIT 1');
        $stmt->execute([':id' => $partyId, ':uid' => $userId]);
        $row = $stmt->fetch();
        return $row ?: null;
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

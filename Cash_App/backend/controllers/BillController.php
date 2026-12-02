<?php
/**
 * My Cash — Fixed Recurring Bills & Subscriptions Tracker
 */

require_once dirname(__DIR__) . '/services/AccountingService.php';
require_once dirname(__DIR__) . '/services/AuditService.php';

class BillController
{
    public static function index(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare(
            'SELECT b.*, c.name_bn AS category_name_bn, c.name_en AS category_name_en, w.name AS wallet_name
             FROM recurring_bills b
             LEFT JOIN categories c ON b.category_id = c.id
             LEFT JOIN wallets w ON b.wallet_id = w.id
             WHERE b.user_id = :uid AND b.deleted_at IS NULL AND b.is_active = 1
             ORDER BY b.day_of_month ASC, b.id ASC'
        );
        $stmt->execute([':uid' => $userId]);

        $curMonth = date('Y-m');
        $curYear = date('Y');
        $todayDay = (int) date('j');

        $bills = [];
        foreach ($stmt->fetchAll() as $r) {
            $isPaid = false;
            if ($r['frequency'] === 'monthly') {
                $isPaid = ($r['last_paid_month'] === $curMonth);
            } elseif ($r['frequency'] === 'yearly' && !empty($r['last_paid_date'])) {
                $isPaid = (substr($r['last_paid_date'], 0, 4) === $curYear);
            } elseif ($r['frequency'] === 'weekly' && !empty($r['last_paid_date'])) {
                $daysDiff = (time() - strtotime($r['last_paid_date'])) / 86400;
                $isPaid = ($daysDiff < 7);
            }

            $isDueSoon = (!$isPaid && $r['frequency'] === 'monthly' && ((int) $r['day_of_month'] - $todayDay) <= 5);

            $bills[] = [
                'id' => (int) $r['id'],
                'title' => $r['title'],
                'flow_type' => $r['flow_type'],
                'frequency' => $r['frequency'],
                'amount' => (float) $r['amount'],
                'category_id' => $r['category_id'] !== null ? (int) $r['category_id'] : null,
                'category_name_bn' => $r['category_name_bn'],
                'category_name_en' => $r['category_name_en'],
                'wallet_id' => $r['wallet_id'] !== null ? (int) $r['wallet_id'] : null,
                'wallet_name' => $r['wallet_name'],
                'day_of_month' => (int) $r['day_of_month'],
                'last_paid_date' => $r['last_paid_date'],
                'last_paid_month' => $r['last_paid_month'],
                'is_paid_current_period' => $isPaid,
                'is_due_soon' => $isDueSoon,
            ];
        }

        Response::success('ফিক্সড বিল ও সাবস্ক্রিপশন তালিকা', ['bills' => $bills]);
    }

    public static function store(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];

        $title = trim((string) ($body['title'] ?? ''));
        $flowType = ($body['flow_type'] ?? 'expense') === 'income' ? 'income' : 'expense';
        $frequency = in_array($body['frequency'] ?? 'monthly', ['weekly', 'monthly', 'yearly'], true)
            ? (string) $body['frequency']
            : 'monthly';
        $amount = round((float) ($body['amount'] ?? 0), 2);
        $categoryId = !empty($body['category_id']) ? (int) $body['category_id'] : null;
        $walletId = !empty($body['wallet_id']) ? (int) $body['wallet_id'] : null;
        $dayOfMonth = max(1, min(31, (int) ($body['day_of_month'] ?? 1)));

        if (mb_strlen($title) < 2 || $amount <= 0) {
            Response::error('বিলের নাম এবং ০-এর বেশি টাকার পরিমাণ দিন', null, 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO recurring_bills (user_id, title, flow_type, frequency, amount, category_id, wallet_id, day_of_month)
             VALUES (:uid, :title, :ftype, :freq, :amt, :cat, :wid, :dom)'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':title' => $title,
            ':ftype' => $flowType,
            ':freq' => $frequency,
            ':amt' => number_format($amount, 2, '.', ''),
            ':cat' => $categoryId,
            ':wid' => $walletId,
            ':dom' => $dayOfMonth,
        ]);

        Response::success('ফিক্সড বিল/আয় যুক্ত হয়েছে', ['id' => (int) $pdo->lastInsertId()], 201);
    }

    public static function pay(PDO $pdo, array $user, int $billId): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('বিল আগেই পরিশোধ হয়েছে', ['transaction_id' => (int) $existingDup['id']]);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT * FROM recurring_bills WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $stmt->execute([':id' => $billId, ':uid' => $userId]);
            $bill = $stmt->fetch();
            if (!$bill) {
                $pdo->rollBack();
                Response::error('বিল পাওয়া যায়নি', null, 404);
            }

            $walletId = !empty($body['wallet_id']) ? (int) $body['wallet_id'] : (int) ($bill['wallet_id'] ?? 0);
            if ($walletId <= 0) {
                throw new RuntimeException('ওয়ালেট নির্বাচন করুন');
            }

            $amount = isset($body['amount']) && (float) $body['amount'] > 0
                ? round((float) $body['amount'], 2)
                : (float) $bill['amount'];

            $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
            if (!$wallet) {
                throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
            }

            $isIncome = $bill['flow_type'] === 'income';
            if ($isIncome && $wallet['wallet_type'] === 'credit_card') {
                throw new RuntimeException('আয়ের টাকা ক্রেডিট কার্ডে রাখা যাবে না');
            }
            AccountingService::applyWalletCashFlow($pdo, $wallet, $isIncome ? +$amount : -$amount, true);

            $txStmt = $pdo->prepare(
                'INSERT INTO transactions
                 (user_id, idempotency_key, tx_type, amount, wallet_id, category_id, reference_type, reference_id, note, tx_date)
                 VALUES
                 (:uid, :idem, :tx_type, :amt, :wid, :cat, "recurring_bill", :ref_id, :note, :tx_date)'
            );
            $txStmt->execute([
                ':uid' => $userId,
                ':idem' => $idempotencyKey,
                ':tx_type' => $isIncome ? 'income' : 'expense',
                ':amt' => number_format($amount, 2, '.', ''),
                ':wid' => $walletId,
                ':cat' => $bill['category_id'],
                ':ref_id' => $billId,
                ':note' => "রিকারিং বিল/আয়: {$bill['title']}",
                ':tx_date' => date('Y-m-d H:i:s'),
            ]);
            $txId = (int) $pdo->lastInsertId();

            $upd = $pdo->prepare(
                'UPDATE recurring_bills SET last_paid_date = :pdate, last_paid_month = :pmonth WHERE id = :id'
            );
            $upd->execute([
                ':pdate' => date('Y-m-d'),
                ':pmonth' => date('Y-m'),
                ':id' => $billId,
            ]);

            AuditService::log($pdo, $userId, 'recurring_bills', $billId, 'update', $bill, [
                'last_paid_date' => date('Y-m-d'),
                'transaction_id' => $txId,
            ]);

            $pdo->commit();
            Response::success($isIncome ? 'রিকারিং আয় যুক্ত হয়েছে' : 'বিল পরিশোধ সফল হয়েছে', ['transaction_id' => $txId], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function destroy(PDO $pdo, array $user, int $billId): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare('UPDATE recurring_bills SET deleted_at = NOW(), is_active = 0 WHERE id = :id AND user_id = :uid AND deleted_at IS NULL');
        $stmt->execute([':id' => $billId, ':uid' => $userId]);
        if ($stmt->rowCount() === 0) {
            Response::error('বিল পাওয়া যায়নি', null, 404);
        }
        Response::success('বিল মুছে ফেলা হয়েছে');
    }
}

<?php

declare(strict_types=1);

/**
 * Shared Payment Accounts & Cash Flow Ledger Service (Phase 5).
 * Safely degrades if phase5_accounts.sql migration has not been run yet? NO — we follow
 * clean schema discipline; helper resolves account_id, skips internal non-cash methods
 * ('advance', 'return_credit'), and enforces strict business_id tenant isolation.
 */
final class AccountService
{
    private const IGNORED_METHODS = ['advance', 'return_credit'];

    public static function isIgnoredMethod(string $method): bool
    {
        return in_array(strtolower(trim($method)), self::IGNORED_METHODS, true);
    }

    /**
     * Validate that an explicit account_id belongs to this business and is open (unless $allowClosed).
     * Returns validated ID or null when $accountId <= 0.
     */
    public static function validateAccountId(PDO $db, int $businessId, ?int $accountId, bool $allowClosed = false): ?int
    {
        $aid = (int) ($accountId ?? 0);
        if ($aid <= 0) {
            return null;
        }
        $sql = 'SELECT id, is_closed FROM payment_accounts WHERE id = :id AND business_id = :biz LIMIT 1';
        $stmt = $db->prepare($sql);
        $stmt->execute([':id' => $aid, ':biz' => $businessId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            Response::error('Invalid payment account selected.', 422);
        }
        if (!$allowClosed && (int) ($row['is_closed'] ?? 0) === 1) {
            Response::error('Selected payment account is closed. Choose an active account.', 422);
        }
        return (int) $row['id'];
    }

    /**
     * Resolve payment account ID: explicit $explicitAccountId -> location's default_account_map[$method] -> null.
     */
    public static function resolveAccountId(
        PDO $db,
        int $businessId,
        ?int $explicitAccountId,
        ?int $locationId,
        string $method
    ): ?int {
        if (self::isIgnoredMethod($method)) {
            return null;
        }
        if ($explicitAccountId !== null && $explicitAccountId > 0) {
            return self::validateAccountId($db, $businessId, $explicitAccountId, false);
        }
        if ($locationId !== null && $locationId > 0) {
            $stmt = $db->prepare('SELECT default_account_map FROM business_locations WHERE id = :lid AND business_id = :biz LIMIT 1');
            $stmt->execute([':lid' => $locationId, ':biz' => $businessId]);
            $raw = $stmt->fetchColumn();
            if (is_string($raw) && $raw !== '') {
                $map = json_decode($raw, true);
                if (is_array($map)) {
                    $mKey = strtolower(trim($method));
                    $mapped = (int) ($map[$mKey] ?? 0);
                    if ($mapped > 0) {
                        $chk = $db->prepare('SELECT id FROM payment_accounts WHERE id = :id AND business_id = :biz AND is_closed = 0 LIMIT 1');
                        $chk->execute([':id' => $mapped, ':biz' => $businessId]);
                        if ($chk->fetchColumn()) {
                            return $mapped;
                        }
                    }
                }
            }
        }
        // Safe fallback: match a single unambiguous active payment account by method keyword
        $mKey = strtolower(trim($method));
        $keywordMap = [
            'cash'          => ['cash', 'drawer', 'ক্যাশ'],
            'bkash'         => ['bkash', 'b-kash', 'বিকাশ'],
            'nagad'         => ['nagad', 'নগদ'],
            'rocket'        => ['rocket', 'রকেট'],
            'bank_transfer' => ['bank', 'ব্যাংক'],
            'card'          => ['card', 'bank', 'কার্ড'],
            'cheque'        => ['bank', 'cheque', 'ব্যাংক'],
        ];
        if (isset($keywordMap[$mKey])) {
            $accStmt = $db->prepare('SELECT id, name FROM payment_accounts WHERE business_id = :biz AND is_closed = 0');
            $accStmt->execute([':biz' => $businessId]);
            $activeAccounts = $accStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
            foreach ($keywordMap[$mKey] as $kw) {
                $hits = [];
                foreach ($activeAccounts as $acc) {
                    $aname = mb_strtolower((string) ($acc['name'] ?? ''), 'UTF-8');
                    if ($mKey === 'cash' && (str_contains($aname, 'bkash') || str_contains($aname, 'nagad') || str_contains($aname, 'rocket'))) {
                        continue;
                    }
                    if (str_contains($aname, $kw)) {
                        $hits[] = (int) $acc['id'];
                    }
                }
                if (count($hits) === 1) {
                    return $hits[0];
                }
                if (count($hits) > 1) {
                    return null;
                }
            }
        }
        return null;
    }

    /**
     * Record a ledger entry in account_transactions for a transaction_payments row.
     * $direction must be 'credit' (money IN) or 'debit' (money OUT).
     */
    public static function recordPaymentEntry(
        PDO $db,
        int $businessId,
        ?int $accountId,
        ?int $transactionId,
        ?int $paymentId,
        float $amount,
        string $method,
        string $direction,
        string $operationDate,
        string $note,
        int $createdBy,
        string $subType = 'payment'
    ): void {
        if ($accountId === null || $accountId <= 0 || $amount <= 0.0001 || self::isIgnoredMethod($method)) {
            return;
        }
        if (class_exists('CashLedgerService') && CashLedgerService::tablesReady($db)) {
            try {
                CashLedgerService::assertDateUnlocked($db, $businessId, $accountId, $operationDate);
            } catch (RuntimeException $e) {
                if (str_starts_with($e->getMessage(), 'DATE_LOCKED:')) {
                    $lockedDate = substr($e->getMessage(), strlen('DATE_LOCKED:'));
                    Response::error("This account is closed & locked through {$lockedDate}. Reopen the daily close or use a later date.", 409);
                }
                throw $e;
            }
        }
        $type = $direction === 'credit' ? 'credit' : 'debit';
        $db->prepare(
            'INSERT INTO account_transactions (
                business_id, account_id, transaction_id, transaction_payment_id,
                type, sub_type, amount, operation_date, note, created_by
             ) VALUES (
                :biz, :aid, :txid, :pid,
                :type, :sub, :amt, :opdate, :note, :uid
             )'
        )->execute([
            ':biz'    => $businessId,
            ':aid'    => $accountId,
            ':txid'   => ($transactionId !== null && $transactionId > 0) ? $transactionId : null,
            ':pid'    => ($paymentId !== null && $paymentId > 0) ? $paymentId : null,
            ':type'   => $type,
            ':sub'    => $subType,
            ':amt'    => round($amount, 2),
            ':opdate' => $operationDate,
            ':note'   => $note !== '' ? mb_substr($note, 0, 255) : null,
            ':uid'    => $createdBy > 0 ? $createdBy : null,
        ]);
        $atxId = (int) $db->lastInsertId();
        if (class_exists('CashLedgerService') && CashLedgerService::tablesReady($db)) {
            $dir   = $type === 'credit' ? 'in' : 'out';
            $cat   = $dir === 'in' ? 'due_collection' : 'supplier_payment';
            $sRef  = null;
            $pType = null;
            $pId   = null;
            $pName = null;
            $pPhone = null;

            if ($transactionId !== null && $transactionId > 0) {
                $uNameSql = UserModel::nameExpr('u');
                $mStmt = $db->prepare(
                    "SELECT t.type, t.invoice_no, t.ref_no, t.contact_id, c.type AS ctype, {$uNameSql} AS cname, u.phone AS cphone
                     FROM transactions t
                     LEFT JOIN contacts c ON c.id = t.contact_id
                     LEFT JOIN users u ON u.id = c.user_id
                     WHERE t.id = :id LIMIT 1"
                );
                $mStmt->execute([':id' => $transactionId]);
                $meta = $mStmt->fetch(PDO::FETCH_ASSOC);
                if ($meta) {
                    $txType = (string) ($meta['type'] ?? '');
                    $cat = match ($txType) {
                        'sell'            => 'sale',
                        'sell_return'     => 'sell_return',
                        'purchase'        => 'purchase',
                        'purchase_return' => 'purchase_return',
                        'expense'         => 'expense',
                        default           => $cat,
                    };
                    $sRef = trim((string) ($meta['invoice_no'] ?? $meta['ref_no'] ?? '')) ?: null;
                    if (!empty($meta['contact_id'])) {
                        $pId    = (int) $meta['contact_id'];
                        $pType  = ($meta['ctype'] ?? '') === 'supplier' ? 'supplier' : 'customer';
                        $pName  = trim((string) ($meta['cname'] ?? '')) ?: null;
                        $pPhone = trim((string) ($meta['cphone'] ?? '')) ?: null;
                    }
                }
            } elseif ($paymentId !== null && $paymentId > 0) {
                $uNameSql = UserModel::nameExpr('u');
                $mStmt = $db->prepare(
                    "SELECT tp.payment_ref_no, tp.contact_id, c.type AS ctype, {$uNameSql} AS cname, u.phone AS cphone
                     FROM transaction_payments tp
                     LEFT JOIN contacts c ON c.id = tp.contact_id
                     LEFT JOIN users u ON u.id = c.user_id
                     WHERE tp.id = :id LIMIT 1"
                );
                $mStmt->execute([':id' => $paymentId]);
                $meta = $mStmt->fetch(PDO::FETCH_ASSOC);
                if ($meta) {
                    $refStr = strtoupper((string) ($meta['payment_ref_no'] ?? ''));
                    $sRef   = $refStr !== '' ? $refStr : null;
                    if (str_starts_with($refStr, 'ADV-') && $dir === 'in') {
                        $cat = 'customer_advance';
                    }
                    if (!empty($meta['contact_id'])) {
                        $pId    = (int) $meta['contact_id'];
                        $pType  = ($meta['ctype'] ?? '') === 'supplier' ? 'supplier' : 'customer';
                        $pName  = trim((string) ($meta['cname'] ?? '')) ?: null;
                        $pPhone = trim((string) ($meta['cphone'] ?? '')) ?: null;
                    }
                }
            }

            CashLedgerService::syncFromAccountTx(
                $db,
                $businessId,
                $atxId,
                $accountId,
                $dir,
                $cat,
                round($amount, 2),
                $operationDate,
                $createdBy > 0 ? $createdBy : null,
                [
                    'source_key'             => ($paymentId !== null && $paymentId > 0) ? ('tp:' . $paymentId) : ('atx:' . $atxId),
                    'source_ref'             => $sRef,
                    'transaction_id'         => $transactionId,
                    'transaction_payment_id' => $paymentId,
                    'party_type'             => $pType,
                    'party_id'               => $pId,
                    'party_name'             => $pName,
                    'party_phone'            => $pPhone,
                    'payment_method'         => $method,
                    'note'                   => $note,
                    'approval_status'        => 'approved',
                ]
            );
        }
    }

    /**
     * Record opening balance ledger entry when creating an account with non-zero opening_balance.
     * Positive opening balance => credit; negative => debit.
     */
    public static function recordOpeningBalance(
        PDO $db,
        int $businessId,
        int $accountId,
        float $openingBalance,
        int $createdBy,
        ?string $operationDate = null
    ): void {
        if (abs($openingBalance) < 0.005) {
            return;
        }
        $type = $openingBalance >= 0 ? 'credit' : 'debit';
        $db->prepare(
            'INSERT INTO account_transactions (
                business_id, account_id, transaction_id, transaction_payment_id,
                type, sub_type, amount, operation_date, note, created_by
             ) VALUES (
                :biz, :aid, NULL, NULL,
                :type, "opening_balance", :amt, :opdate, "Opening Balance", :uid
             )'
        )->execute([
            ':biz'    => $businessId,
            ':aid'    => $accountId,
            ':type'   => $type,
            ':amt'    => round(abs($openingBalance), 2),
            ':opdate' => $operationDate ?: date('Y-m-d H:i:s'),
            ':uid'    => $createdBy > 0 ? $createdBy : null,
        ]);
        $atxId = (int) $db->lastInsertId();
        if (class_exists('CashLedgerService') && CashLedgerService::tablesReady($db)) {
            CashLedgerService::syncFromAccountTx(
                $db,
                $businessId,
                $atxId,
                $accountId,
                $type === 'credit' ? 'in' : 'out',
                'opening_balance',
                round(abs($openingBalance), 2),
                $operationDate ?: date('Y-m-d H:i:s'),
                $createdBy > 0 ? $createdBy : null,
                [
                    'source_key'      => 'ob:' . $accountId,
                    'source_ref'      => 'OB-' . $accountId,
                    'note'            => 'Opening Balance',
                    'approval_status' => 'approved',
                ]
            );
        }
    }

    /**
     * Delete ledger entries linked to a specific transaction BEFORE deleting transaction_payments.
     */
    public static function deleteEntriesForTransaction(PDO $db, int $businessId, int $transactionId): void
    {
        if ($transactionId <= 0) {
            return;
        }
        if (class_exists('CashLedgerService')) {
            CashLedgerService::deleteByTransaction($db, $businessId, $transactionId);
        }
        $db->prepare(
            'DELETE at FROM account_transactions at
             LEFT JOIN transaction_payments tp ON tp.id = at.transaction_payment_id
             WHERE at.business_id = :biz AND (at.transaction_id = :tx1 OR tp.transaction_id = :tx2)'
        )->execute([':biz' => $businessId, ':tx1' => $transactionId, ':tx2' => $transactionId]);
    }

    public static function deleteEntriesForPayment(PDO $db, int $businessId, int $paymentId): void
    {
        if ($paymentId <= 0) {
            return;
        }
        if (class_exists('CashLedgerService')) {
            CashLedgerService::deleteByPayment($db, $businessId, $paymentId);
        }
        $db->prepare('DELETE FROM account_transactions WHERE business_id = :biz AND transaction_payment_id = :pid')
           ->execute([':biz' => $businessId, ':pid' => $paymentId]);
    }

    /**
     * Return current exact net balance for an account: SUM(credit) - SUM(debit).
     */
    public static function getAccountBalance(PDO $db, int $businessId, int $accountId): float
    {
        $stmt = $db->prepare(
            "SELECT COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END), 0)
             FROM account_transactions
             WHERE business_id = :biz AND account_id = :aid"
        );
        $stmt->execute([':biz' => $businessId, ':aid' => $accountId]);
        return round((float) $stmt->fetchColumn(), 2);
    }

    /**
     * Direction helper for transaction types:
     *   sell / purchase_return / customer payment => 'credit' (money IN)
     *   purchase / expense / sell_return / supplier payment => 'debit' (money OUT)
     */
    public static function directionForTransactionType(string $txType): string
    {
        return match ($txType) {
            'sell', 'purchase_return' => 'credit',
            default => 'debit',
        };
    }

    /**
     * Update transaction_payments.account_id for an existing payment row and re-sync its ledger entry.
     */
    public static function linkExistingPaymentToAccount(
        PDO $db,
        int $businessId,
        int $paymentId,
        ?int $newAccountId,
        int $actorUserId
    ): void {
        $stmt = $db->prepare(
            'SELECT tp.*, t.type AS tx_type, t.invoice_no, t.ref_no, c.type AS contact_type
             FROM transaction_payments tp
             LEFT JOIN transactions t ON t.id = tp.transaction_id
             LEFT JOIN contacts c ON c.id = tp.contact_id
             WHERE tp.id = :pid AND tp.business_id = :biz
             LIMIT 1 FOR UPDATE'
        );
        $stmt->execute([':pid' => $paymentId, ':biz' => $businessId]);
        $pay = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$pay) {
            Response::error('Payment record not found.', 404);
        }
        if (self::isIgnoredMethod((string) ($pay['method'] ?? ''))) {
            Response::error('Internal advance or return-credit payments cannot be linked to a cash/bank account.', 422);
        }

        $validAid = $newAccountId !== null && $newAccountId > 0
            ? self::validateAccountId($db, $businessId, $newAccountId, false)
            : null;

        $db->prepare('UPDATE transaction_payments SET account_id = :aid WHERE id = :pid AND business_id = :biz')
           ->execute([':aid' => $validAid, ':pid' => $paymentId, ':biz' => $businessId]);

        self::deleteEntriesForPayment($db, $businessId, $paymentId);
        if ($validAid !== null) {
            $txType = (string) ($pay['tx_type'] ?? '');
            if ($txType !== '') {
                $dir = self::directionForTransactionType($txType);
            } else {
                $ref = strtoupper((string) ($pay['payment_ref_no'] ?? ''));
                $isSupplierSide = !empty($pay['is_return'])
                    || str_starts_with($ref, 'ADV-PP-')
                    || str_starts_with($ref, 'PP-')
                    || str_starts_with($ref, 'PR-')
                    || str_starts_with($ref, 'PUR-')
                    || ($pay['contact_type'] ?? '') === 'supplier';
                $dir = $isSupplierSide ? 'debit' : 'credit';
            }
            $label = trim((string) ($pay['invoice_no'] ?? $pay['ref_no'] ?? $pay['payment_ref_no'] ?? 'Payment'));
            $note = trim((string) ($pay['note'] ?? ''));
            self::recordPaymentEntry(
                $db,
                $businessId,
                $validAid,
                !empty($pay['transaction_id']) ? (int) $pay['transaction_id'] : null,
                $paymentId,
                (float) $pay['amount'],
                (string) ($pay['method'] ?? 'cash'),
                $dir,
                (string) ($pay['paid_on'] ?? date('Y-m-d H:i:s')),
                $note !== '' ? "{$label} — {$note}" : $label,
                $actorUserId
            );
        }
    }
}

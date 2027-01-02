<?php

declare(strict_types=1);

/**
 * Single Master Cashbook (cash_ledger) & Approval Workflow Service.
 *
 * Design Guarantees:
 *   1. Every Cash In / Cash Out history lives in `cash_ledger`.
 *   2. Real balances in `payment_accounts` come ONLY from `account_transactions`,
 *      and ONLY `approval_status = 'approved'` rows ever write to `account_transactions`.
 *   3. Unique keys (`source_key`, `account_tx_id`) prevent double-counting.
 *   4. `FOR UPDATE` row locks prevent concurrent double-approvals or half-approved transfers.
 *   5. Hawlat / Owner / Investor flows NEVER touch `transactions`, keeping P&L and
 *      Investor Profit Distribution 100% pure.
 */
final class CashLedgerService
{
    public const MANUAL_CATEGORIES = [
        'hawlat_in'        => 'in',
        'hawlat_repay'     => 'out',
        'owner_in'         => 'in',
        'owner_out'        => 'out',
        'security_deposit' => 'out',
        'deposit'          => 'in',
        'withdrawal'       => 'out',
        'other_in'         => 'in',
        'other_out'        => 'out',
        'adjustment'       => 'both',
    ];

    public const ALL_CATEGORIES = [
        'sale', 'online_order', 'due_collection', 'customer_advance',
        'purchase', 'supplier_payment', 'purchase_return', 'sell_return',
        'expense', 'damage_recovery', 'opening_balance',
        'investor_capital', 'investor_refund', 'investor_dividend',
        'owner_in', 'owner_out', 'security_deposit',
        'hawlat_in', 'hawlat_repay',
        'deposit', 'withdrawal', 'transfer_in', 'transfer_out', 'mfs_charge', 'adjustment',
        'other_in', 'other_out',
    ];

    private const ALWAYS_APPROVAL_CATEGORIES = [
        'hawlat_in', 'hawlat_repay', 'owner_in', 'owner_out', 'security_deposit',
        'deposit', 'withdrawal', 'transfer_in', 'transfer_out',
        'adjustment', 'other_in', 'other_out',
    ];

    public const REVERSIBLE_CATEGORIES = [
        'hawlat_in', 'hawlat_repay', 'owner_in', 'owner_out', 'security_deposit',
        'deposit', 'withdrawal', 'transfer_in', 'transfer_out',
        'other_in', 'other_out', 'adjustment',
    ];

    private static ?bool $readyCache = null;
    private static ?bool $revColsCache = null;
    private static ?bool $opsColsCache = null;
    private static ?bool $recTblCache = null;

    public static function tablesReady(PDO $db): bool
    {
        if (self::$readyCache !== null) {
            return self::$readyCache;
        }
        try {
            $stmt = $db->query("SHOW TABLES LIKE 'cash_ledger'");
            self::$readyCache = (bool) ($stmt && $stmt->fetchColumn());
        } catch (Throwable) {
            self::$readyCache = false;
        }
        return self::$readyCache;
    }

    public static function reversalColumnsReady(PDO $db): bool
    {
        if (self::$revColsCache !== null) {
            return self::$revColsCache;
        }
        if (!self::tablesReady($db)) {
            return false;
        }
        try {
            $stmt = $db->query("SHOW COLUMNS FROM `cash_ledger` LIKE 'reversal_of_id'");
            self::$revColsCache = (bool) ($stmt && $stmt->fetchColumn());
        } catch (Throwable) {
            self::$revColsCache = false;
        }
        return self::$revColsCache;
    }

    public static function opsColumnsReady(PDO $db): bool
    {
        if (self::$opsColsCache !== null) {
            return self::$opsColsCache;
        }
        if (!self::tablesReady($db)) {
            return false;
        }
        try {
            $s1 = $db->query("SHOW COLUMNS FROM `cash_ledger` LIKE 'fee_amount'");
            $s2 = $db->query("SHOW COLUMNS FROM `cash_closings` LIKE 'denominations_json'");
            self::$opsColsCache = (bool) ($s1 && $s1->fetchColumn()) && (bool) ($s2 && $s2->fetchColumn());
        } catch (Throwable) {
            self::$opsColsCache = false;
        }
        return self::$opsColsCache;
    }

    public static function recurringTableReady(PDO $db): bool
    {
        if (self::$recTblCache !== null) {
            return self::$recTblCache;
        }
        try {
            $stmt = $db->query("SHOW TABLES LIKE 'cash_recurring_bills'");
            self::$recTblCache = (bool) ($stmt && $stmt->fetchColumn());
        } catch (Throwable) {
            self::$recTblCache = false;
        }
        return self::$recTblCache;
    }

    public static function resetCache(): void
    {
        self::$readyCache = null;
        self::$revColsCache = null;
        self::$opsColsCache = null;
        self::$recTblCache = null;
    }

    public static function receiptsPath(): string
    {
        return dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'cash_receipts';
    }

    public static function defaultSettings(): array
    {
        return [
            'expense_mode'                 => 'all',   // 'auto' | 'above_threshold' | 'all'
            'expense_threshold'            => 0.0,
            'maker_checker'                => true,
            'block_negative_cash'          => false,
            'require_account_for_investor' => true,
            'lock_closed_dates'            => true,
        ];
    }

    public static function getApprovalSettings(PDO $db, int $businessId): array
    {
        $defaults = self::defaultSettings();
        try {
            $stmt = $db->prepare(
                "SELECT settings_json FROM business_settings
                 WHERE business_id = :biz AND setting_group = 'cash_approval'
                 LIMIT 1"
            );
            $stmt->execute([':biz' => $businessId]);
            $raw = $stmt->fetchColumn();
            if (is_string($raw) && $raw !== '') {
                $decoded = json_decode($raw, true);
                if (is_array($decoded)) {
                    $mode = (string) ($decoded['expense_mode'] ?? $defaults['expense_mode']);
                    if (!in_array($mode, ['auto', 'above_threshold', 'all'], true)) {
                        $mode = 'all';
                    }
                    return [
                        'expense_mode'                 => $mode,
                        'expense_threshold'            => max(0.0, round((float) ($decoded['expense_threshold'] ?? 0), 2)),
                        'maker_checker'                => array_key_exists('maker_checker', $decoded) ? (bool) $decoded['maker_checker'] : true,
                        'block_negative_cash'          => !empty($decoded['block_negative_cash']),
                        'require_account_for_investor' => array_key_exists('require_account_for_investor', $decoded) ? (bool) $decoded['require_account_for_investor'] : true,
                        'lock_closed_dates'            => array_key_exists('lock_closed_dates', $decoded) ? (bool) $decoded['lock_closed_dates'] : true,
                    ];
                }
            }
        } catch (Throwable) {
            // Fall through to defaults
        }
        return $defaults;
    }

    public static function saveApprovalSettings(PDO $db, int $businessId, array $input): array
    {
        $current = self::getApprovalSettings($db, $businessId);
        $mode = (string) ($input['expense_mode'] ?? $current['expense_mode']);
        if (!in_array($mode, ['auto', 'above_threshold', 'all'], true)) {
            $mode = 'all';
        }
        $next = [
            'expense_mode'                 => $mode,
            'expense_threshold'            => max(0.0, round((float) ($input['expense_threshold'] ?? $current['expense_threshold']), 2)),
            'maker_checker'                => array_key_exists('maker_checker', $input) ? (bool) $input['maker_checker'] : $current['maker_checker'],
            'block_negative_cash'          => array_key_exists('block_negative_cash', $input) ? (bool) $input['block_negative_cash'] : $current['block_negative_cash'],
            'require_account_for_investor' => array_key_exists('require_account_for_investor', $input) ? (bool) $input['require_account_for_investor'] : $current['require_account_for_investor'],
            'lock_closed_dates'            => array_key_exists('lock_closed_dates', $input) ? (bool) $input['lock_closed_dates'] : $current['lock_closed_dates'],
        ];
        $json = json_encode($next, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) ?: '{}';

        $chk = $db->prepare("SELECT id FROM business_settings WHERE business_id = :biz AND setting_group = 'cash_approval' LIMIT 1");
        $chk->execute([':biz' => $businessId]);
        $exId = $chk->fetchColumn();
        if ($exId) {
            $db->prepare('UPDATE business_settings SET settings_json = :j WHERE id = :id')
               ->execute([':j' => $json, ':id' => $exId]);
        } else {
            $db->prepare("INSERT INTO business_settings (business_id, setting_group, settings_json) VALUES (:biz, 'cash_approval', :j)")
               ->execute([':biz' => $businessId, ':j' => $json]);
        }
        return $next;
    }

    public static function countActiveApprovers(PDO $db, int $businessId): int
    {
        try {
            $stmt = $db->prepare(
                "SELECT COUNT(DISTINCT u.id)
                 FROM users u
                 INNER JOIN user_roles ur ON ur.user_id = u.id
                 INNER JOIN roles r ON r.id = ur.role_id
                 LEFT JOIN role_has_permissions rhp ON rhp.role_id = r.id
                 LEFT JOIN permissions p ON p.id = rhp.permission_id
                 WHERE u.business_id = :biz
                   AND u.allow_login = 1
                   AND (r.name = 'admin' OR p.name = 'account.approve')"
            );
            $stmt->execute([':biz' => $businessId]);
            return max(1, (int) $stmt->fetchColumn());
        } catch (Throwable) {
            return 1;
        }
    }

    public static function requiresApproval(PDO $db, int $businessId, string $category, float $amount): bool
    {
        if (in_array($category, self::ALWAYS_APPROVAL_CATEGORIES, true)) {
            return true;
        }
        if ($category === 'expense') {
            $s = self::getApprovalSettings($db, $businessId);
            if ($s['expense_mode'] === 'all') {
                return true;
            }
            if ($s['expense_mode'] === 'above_threshold') {
                return $amount > (float) $s['expense_threshold'];
            }
            return false;
        }
        return false;
    }

    public static function generateUuidV4(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
    }

    public static function saveReceiptUpload(?array $file): ?string
    {
        if (!$file || ($file['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) {
            return null;
        }
        if ((int) ($file['error'] ?? 0) !== UPLOAD_ERR_OK) {
            throw new RuntimeException('Receipt upload failed.');
        }
        $size = (int) ($file['size'] ?? 0);
        if ($size <= 0 || $size > 5 * 1024 * 1024) {
            throw new RuntimeException('Receipt file must be under 5 MB.');
        }
        $tmp = (string) ($file['tmp_name'] ?? '');
        if ($tmp === '' || !is_uploaded_file($tmp)) {
            throw new RuntimeException('Invalid uploaded file.');
        }
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime  = $finfo->file($tmp) ?: '';
        $map   = [
            'image/jpeg'      => 'jpg',
            'image/png'       => 'png',
            'image/webp'      => 'webp',
            'application/pdf' => 'pdf',
        ];
        if (!isset($map[$mime])) {
            throw new RuntimeException('Only JPG, PNG, WEBP, or PDF receipts are allowed.');
        }
        $dir = self::receiptsPath();
        if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
            throw new RuntimeException('Could not create receipt storage directory.');
        }
        $name = 'cr_' . date('Ymd_His') . '_' . bin2hex(random_bytes(6)) . '.' . $map[$mime];
        if (!move_uploaded_file($tmp, $dir . DIRECTORY_SEPARATOR . $name)) {
            throw new RuntimeException('Failed to store receipt file.');
        }
        return $name;
    }

    /**
     * Post an already-approved account_transactions row for a cash_ledger entry.
     * Caller MUST be inside a DB transaction.
     */
    private static function postAccountTx(
        PDO $db,
        int $businessId,
        int $accountId,
        string $direction,
        string $subType,
        float $amount,
        string $entryDate,
        ?string $note,
        ?int $transactionId,
        ?int $transactionPaymentId,
        ?int $createdBy
    ): int {
        $type = $direction === 'in' ? 'credit' : 'debit';
        $db->prepare(
            'INSERT INTO account_transactions (
                business_id, account_id, transaction_id, transaction_payment_id,
                type, sub_type, amount, operation_date, note, created_by
             ) VALUES (
                :biz, :aid, :txid, :pid,
                :type, :sub, :amt, :opd, :note, :uid
             )'
        )->execute([
            ':biz'  => $businessId,
            ':aid'  => $accountId,
            ':txid' => ($transactionId !== null && $transactionId > 0) ? $transactionId : null,
            ':pid'  => ($transactionPaymentId !== null && $transactionPaymentId > 0) ? $transactionPaymentId : null,
            ':type' => $type,
            ':sub'  => mb_substr($subType, 0, 40),
            ':amt'  => round($amount, 2),
            ':opd'  => $entryDate,
            ':note' => ($note !== null && $note !== '') ? mb_substr($note, 0, 255) : null,
            ':uid'  => ($createdBy !== null && $createdBy > 0) ? $createdBy : null,
        ]);
        return (int) $db->lastInsertId();
    }

    private static function assertSufficientBalance(PDO $db, int $businessId, int $accountId, float $amount): void
    {
        $bal = AccountService::getAccountBalance($db, $businessId, $accountId);
        if ($bal + 0.005 < $amount) {
            throw new RuntimeException('INSUFFICIENT_BALANCE:' . number_format($bal, 2, '.', ''));
        }
    }

    public static function getLockedThroughDate(PDO $db, int $businessId, int $accountId): ?string
    {
        if ($accountId <= 0 || !self::tablesReady($db)) {
            return null;
        }
        try {
            $stmt = $db->prepare(
                "SELECT MAX(closing_date) FROM cash_closings
                 WHERE business_id = :biz AND account_id = :aid AND status = 'approved'"
            );
            $stmt->execute([':biz' => $businessId, ':aid' => $accountId]);
            $val = $stmt->fetchColumn();
            return (is_string($val) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $val) === 1) ? $val : null;
        } catch (Throwable) {
            return null;
        }
    }

    /**
     * @return array<int, string>
     */
    public static function getAllLockedDates(PDO $db, int $businessId): array
    {
        if (!self::tablesReady($db)) {
            return [];
        }
        try {
            $stmt = $db->prepare(
                "SELECT account_id, MAX(closing_date) AS max_date
                 FROM cash_closings
                 WHERE business_id = :biz AND status = 'approved'
                 GROUP BY account_id"
            );
            $stmt->execute([':biz' => $businessId]);
            $map = [];
            foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
                $d = (string) ($row['max_date'] ?? '');
                if ($d !== '') {
                    $map[(int) $row['account_id']] = $d;
                }
            }
            return $map;
        } catch (Throwable) {
            return [];
        }
    }

    public static function assertDateUnlocked(PDO $db, int $businessId, int $accountId, string $entryDate): void
    {
        if ($accountId <= 0 || !self::tablesReady($db)) {
            return;
        }
        $settings = self::getApprovalSettings($db, $businessId);
        if (empty($settings['lock_closed_dates'])) {
            return;
        }
        $day = substr(trim($entryDate), 0, 10);
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $day) !== 1) {
            return;
        }
        $locked = self::getLockedThroughDate($db, $businessId, $accountId);
        if ($locked !== null && $day <= $locked) {
            throw new RuntimeException('DATE_LOCKED:' . $locked);
        }
    }

    /**
     * Sync an already-inserted account_transactions row (from AccountService) into cash_ledger.
     * Safe to call inside existing POS/Sale/Purchase/Expense transactions.
     */
    public static function syncFromAccountTx(
        PDO $db,
        int $businessId,
        int $accountTxId,
        int $accountId,
        string $direction,
        string $category,
        float $amount,
        string $entryDate,
        ?int $createdBy,
        array $meta = []
    ): void {
        if (!self::tablesReady($db) || $accountTxId <= 0 || $amount <= 0.0001) {
            return;
        }
        $sourceKey = isset($meta['source_key']) && $meta['source_key'] !== ''
            ? (string) $meta['source_key']
            : ('atx:' . $accountTxId);
        $approvalStatus = ($meta['approval_status'] ?? 'approved') === 'pending' ? 'pending' : 'approved';

        $db->prepare(
            'INSERT IGNORE INTO cash_ledger (
                business_id, direction, category, account_id, account_tx_id,
                transaction_id, transaction_payment_id, source_key, source_ref,
                party_type, party_id, party_name, party_phone,
                amount, entry_date, payment_method, note,
                approval_status, created_by, approved_by, approved_at
             ) VALUES (
                :biz, :dir, :cat, :aid, :atxid,
                :txid, :tpid, :skey, :sref,
                :ptype, :pid, :pname, :pphone,
                :amt, :edate, :pm, :note,
                :astat, :cby, :aby, :aat
             )'
        )->execute([
            ':biz'    => $businessId,
            ':dir'    => $direction === 'in' ? 'in' : 'out',
            ':cat'    => in_array($category, self::ALL_CATEGORIES, true) ? $category : ($direction === 'in' ? 'other_in' : 'other_out'),
            ':aid'    => $accountId,
            ':atxid'  => $accountTxId,
            ':txid'   => !empty($meta['transaction_id']) ? (int) $meta['transaction_id'] : null,
            ':tpid'   => !empty($meta['transaction_payment_id']) ? (int) $meta['transaction_payment_id'] : null,
            ':skey'   => mb_substr($sourceKey, 0, 100),
            ':sref'   => !empty($meta['source_ref']) ? mb_substr((string) $meta['source_ref'], 0, 80) : null,
            ':ptype'  => !empty($meta['party_type']) ? mb_substr((string) $meta['party_type'], 0, 20) : null,
            ':pid'    => !empty($meta['party_id']) ? (int) $meta['party_id'] : null,
            ':pname'  => !empty($meta['party_name']) ? mb_substr((string) $meta['party_name'], 0, 150) : null,
            ':pphone' => !empty($meta['party_phone']) ? mb_substr((string) $meta['party_phone'], 0, 30) : null,
            ':amt'    => round($amount, 2),
            ':edate'  => $entryDate,
            ':pm'     => !empty($meta['payment_method']) ? mb_substr((string) $meta['payment_method'], 0, 30) : null,
            ':note'   => !empty($meta['note']) ? mb_substr((string) $meta['note'], 0, 500) : null,
            ':astat'  => $approvalStatus,
            ':cby'    => ($createdBy !== null && $createdBy > 0) ? $createdBy : null,
            ':aby'    => ($approvalStatus === 'approved' && $createdBy !== null && $createdBy > 0) ? $createdBy : null,
            ':aat'    => $approvalStatus === 'approved' ? $entryDate : null,
        ]);
    }

    /**
     * Record a Cash In or Cash Out entry through the Master Cashbook.
     * Caller MUST manage DB transaction when combining with other writes.
     *
     * @return array{id:int, approval_status:string, account_tx_id:?int, duplicate:bool}
     */
    public static function recordEntry(PDO $db, int $businessId, array $data): array
    {
        if (!self::tablesReady($db)) {
            throw new RuntimeException('CASH_LEDGER_MISSING');
        }

        $direction = ($data['direction'] ?? '') === 'in' ? 'in' : 'out';
        $category  = strtolower(trim((string) ($data['category'] ?? ($direction === 'in' ? 'other_in' : 'other_out'))));
        if (!in_array($category, self::ALL_CATEGORIES, true)) {
            throw new RuntimeException('Invalid cashbook category.');
        }
        $accountId = (int) ($data['account_id'] ?? 0);
        $amount    = round((float) ($data['amount'] ?? 0), 2);
        if ($accountId <= 0 || $amount <= 0.0) {
            throw new RuntimeException('Valid account and positive amount are required.');
        }
        AccountService::validateAccountId($db, $businessId, $accountId, false);

        $entryDate = !empty($data['entry_date'])
            ? BusinessRules::normalizeDateTime((string) $data['entry_date'])
            : date('Y-m-d H:i:s');
        if (empty($data['is_reversal'])) {
            self::assertDateUnlocked($db, $businessId, $accountId, $entryDate);
        }
        $createdBy = !empty($data['created_by']) ? (int) $data['created_by'] : null;
        $sourceKey = isset($data['source_key']) && trim((string) $data['source_key']) !== ''
            ? mb_substr(trim((string) $data['source_key']), 0, 100)
            : null;

        // Idempotency check
        if ($sourceKey !== null) {
            $dup = $db->prepare('SELECT id, approval_status, account_tx_id FROM cash_ledger WHERE business_id = :biz AND source_key = :sk LIMIT 1');
            $dup->execute([':biz' => $businessId, ':sk' => $sourceKey]);
            $ex = $dup->fetch(PDO::FETCH_ASSOC);
            if ($ex) {
                return [
                    'id'              => (int) $ex['id'],
                    'approval_status' => (string) $ex['approval_status'],
                    'account_tx_id'   => $ex['account_tx_id'] ? (int) $ex['account_tx_id'] : null,
                    'duplicate'       => true,
                ];
            }
        }

        $forceStatus = $data['force_status'] ?? null; // 'pending' | 'approved' | null
        if ($forceStatus === 'pending' || $forceStatus === 'approved') {
            $approvalStatus = $forceStatus;
        } else {
            $approvalStatus = self::requiresApproval($db, $businessId, $category, $amount) ? 'pending' : 'approved';
        }

        $settings = self::getApprovalSettings($db, $businessId);
        if ($approvalStatus === 'approved' && $direction === 'out' && !empty($settings['block_negative_cash'])) {
            self::assertSufficientBalance($db, $businessId, $accountId, $amount);
        }

        $note   = isset($data['note']) ? mb_substr(trim((string) $data['note']), 0, 500) : null;
        $txId   = !empty($data['transaction_id']) ? (int) $data['transaction_id'] : null;
        $tpId   = !empty($data['transaction_payment_id']) ? (int) $data['transaction_payment_id'] : null;
        $subType = in_array($category, ['deposit', 'opening_balance', 'transfer_in', 'transfer_out'], true)
            ? ($category === 'transfer_in' || $category === 'transfer_out' ? 'fund_transfer' : $category)
            : $category;

        $accountTxId = null;
        if ($approvalStatus === 'approved') {
            $accountTxId = self::postAccountTx(
                $db, $businessId, $accountId, $direction, $subType, $amount, $entryDate,
                $note, $txId, $tpId, $createdBy
            );
        }

        $feeAmount = max(0.0, round((float) ($data['fee_amount'] ?? 0), 2));
        $feeModeRaw = (string) ($data['fee_mode'] ?? '');
        $feeMode = in_array($feeModeRaw, ['from_source', 'from_received'], true) ? $feeModeRaw : null;
        $hasOps = self::opsColumnsReady($db);

        if ($hasOps) {
            $db->prepare(
                'INSERT INTO cash_ledger (
                    business_id, direction, category, account_id, account_tx_id,
                    transfer_group_uuid, transaction_id, transaction_payment_id,
                    source_key, source_ref, party_type, party_id, party_name, party_phone,
                    amount, fee_amount, fee_mode, entry_date, due_date, payment_method, note, receipt_file,
                    approval_status, created_by, approved_by, approved_at
                 ) VALUES (
                    :biz, :dir, :cat, :aid, :atxid,
                    :tgu, :txid, :tpid,
                    :skey, :sref, :ptype, :pid, :pname, :pphone,
                    :amt, :fee, :fmode, :edate, :ddate, :pm, :note, :rec,
                    :astat, :cby, :aby, :aat
                 )'
            )->execute([
                ':biz'    => $businessId,
                ':dir'    => $direction,
                ':cat'    => $category,
                ':aid'    => $accountId,
                ':atxid'  => $accountTxId,
                ':tgu'    => !empty($data['transfer_group_uuid']) ? (string) $data['transfer_group_uuid'] : null,
                ':txid'   => $txId,
                ':tpid'   => $tpId,
                ':skey'   => $sourceKey,
                ':sref'   => !empty($data['source_ref']) ? mb_substr(trim((string) $data['source_ref']), 0, 80) : null,
                ':ptype'  => !empty($data['party_type']) ? mb_substr(trim((string) $data['party_type']), 0, 20) : null,
                ':pid'    => !empty($data['party_id']) ? (int) $data['party_id'] : null,
                ':pname'  => !empty($data['party_name']) ? mb_substr(trim((string) $data['party_name']), 0, 150) : null,
                ':pphone' => !empty($data['party_phone']) ? mb_substr(trim((string) $data['party_phone']), 0, 30) : null,
                ':amt'    => $amount,
                ':fee'    => $feeAmount,
                ':fmode'  => $feeAmount > 0 ? ($feeMode ?? 'from_source') : null,
                ':edate'  => $entryDate,
                ':ddate'  => (!empty($data['due_date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $data['due_date']) === 1) ? (string) $data['due_date'] : null,
                ':pm'     => !empty($data['payment_method']) ? mb_substr(trim((string) $data['payment_method']), 0, 30) : null,
                ':note'   => ($note !== null && $note !== '') ? $note : null,
                ':rec'    => !empty($data['receipt_file']) ? basename((string) $data['receipt_file']) : null,
                ':astat'  => $approvalStatus,
                ':cby'    => $createdBy,
                ':aby'    => $approvalStatus === 'approved' ? $createdBy : null,
                ':aat'    => $approvalStatus === 'approved' ? date('Y-m-d H:i:s') : null,
            ]);
        } else {
            $db->prepare(
                'INSERT INTO cash_ledger (
                    business_id, direction, category, account_id, account_tx_id,
                    transfer_group_uuid, transaction_id, transaction_payment_id,
                    source_key, source_ref, party_type, party_id, party_name, party_phone,
                    amount, entry_date, due_date, payment_method, note, receipt_file,
                    approval_status, created_by, approved_by, approved_at
                 ) VALUES (
                    :biz, :dir, :cat, :aid, :atxid,
                    :tgu, :txid, :tpid,
                    :skey, :sref, :ptype, :pid, :pname, :pphone,
                    :amt, :edate, :ddate, :pm, :note, :rec,
                    :astat, :cby, :aby, :aat
                 )'
            )->execute([
                ':biz'    => $businessId,
                ':dir'    => $direction,
                ':cat'    => $category,
                ':aid'    => $accountId,
                ':atxid'  => $accountTxId,
                ':tgu'    => !empty($data['transfer_group_uuid']) ? (string) $data['transfer_group_uuid'] : null,
                ':txid'   => $txId,
                ':tpid'   => $tpId,
                ':skey'   => $sourceKey,
                ':sref'   => !empty($data['source_ref']) ? mb_substr(trim((string) $data['source_ref']), 0, 80) : null,
                ':ptype'  => !empty($data['party_type']) ? mb_substr(trim((string) $data['party_type']), 0, 20) : null,
                ':pid'    => !empty($data['party_id']) ? (int) $data['party_id'] : null,
                ':pname'  => !empty($data['party_name']) ? mb_substr(trim((string) $data['party_name']), 0, 150) : null,
                ':pphone' => !empty($data['party_phone']) ? mb_substr(trim((string) $data['party_phone']), 0, 30) : null,
                ':amt'    => $amount,
                ':edate'  => $entryDate,
                ':ddate'  => (!empty($data['due_date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $data['due_date']) === 1) ? (string) $data['due_date'] : null,
                ':pm'     => !empty($data['payment_method']) ? mb_substr(trim((string) $data['payment_method']), 0, 30) : null,
                ':note'   => ($note !== null && $note !== '') ? $note : null,
                ':rec'    => !empty($data['receipt_file']) ? basename((string) $data['receipt_file']) : null,
                ':astat'  => $approvalStatus,
                ':cby'    => $createdBy,
                ':aby'    => $approvalStatus === 'approved' ? $createdBy : null,
                ':aat'    => $approvalStatus === 'approved' ? date('Y-m-d H:i:s') : null,
            ]);
        }

        return [
            'id'              => (int) $db->lastInsertId(),
            'approval_status' => $approvalStatus,
            'account_tx_id'   => $accountTxId,
            'duplicate'       => false,
        ];
    }

    private static function inferMfsMethodFromAccountName(string $name): string
    {
        $n = mb_strtolower($name, 'UTF-8');
        if (str_contains($n, 'bkash') || str_contains($n, 'b-kash') || str_contains($n, 'বিকাশ')) return 'bkash';
        if (str_contains($n, 'nagad') || str_contains($n, 'নগদ')) return 'nagad';
        if (str_contains($n, 'rocket') || str_contains($n, 'রকেট')) return 'rocket';
        if (str_contains($n, 'bank') || str_contains($n, 'ব্যাংক')) return 'bank_transfer';
        if (str_contains($n, 'cash') || str_contains($n, 'drawer') || str_contains($n, 'ক্যাশ')) return 'cash';
        return 'other';
    }

    /**
     * Post the real P&L Expense + mfs_charge cash_ledger entry for an approved transfer fee.
     * Kept separate from transfer_group_uuid so the 2 transfer legs remain a pure reversible pair.
     */
    private static function postTransferFeeExpense(
        PDO $db,
        int $businessId,
        int $fromAccountId,
        string $fromAccountName,
        string $transferUuid,
        string $sourceRef,
        float $feeAmount,
        string $feeMode,
        string $entryDate,
        int $createdBy,
        int $approverId
    ): void {
        $fee = round($feeAmount, 2);
        if ($fee <= 0.0) {
            return;
        }
        $sourceKey = 'xfer_fee:' . $transferUuid;
        $dup = $db->prepare('SELECT id FROM cash_ledger WHERE business_id = :biz AND source_key = :sk LIMIT 1');
        $dup->execute([':biz' => $businessId, ':sk' => $sourceKey]);
        if ($dup->fetchColumn()) {
            return;
        }

        $locStmt = $db->prepare('SELECT id FROM business_locations WHERE business_id = :biz ORDER BY id ASC LIMIT 1');
        $locStmt->execute([':biz' => $businessId]);
        $locationId = (int) ($locStmt->fetchColumn() ?: 0);
        if ($locationId <= 0) {
            throw new RuntimeException('No active business location found to record transfer fee expense.');
        }

        $catStmt = $db->prepare(
            "SELECT id FROM expense_categories
             WHERE business_id = :biz
               AND (
                 UPPER(COALESCE(code, '')) = 'MFS_FEE'
                 OR LOWER(name) LIKE '%mfs%'
                 OR LOWER(name) LIKE '%bkash%'
                 OR LOWER(name) LIKE '%nagad%'
                 OR LOWER(name) LIKE '%bank charge%'
                 OR name LIKE '%বিকাশ%'
                 OR name LIKE '%নগদ%'
                 OR name LIKE '%ব্যাংক চার্জ%'
               )
             ORDER BY (CASE WHEN UPPER(COALESCE(code, '')) = 'MFS_FEE' THEN 0 ELSE 1 END) ASC, id ASC
             LIMIT 1"
        );
        $catStmt->execute([':biz' => $businessId]);
        $expCatId = $catStmt->fetchColumn();
        $expCatId = $expCatId ? (int) $expCatId : null;

        $feeRef = mb_substr('FEE-' . ($sourceRef !== '' ? $sourceRef : strtoupper(substr($transferUuid, 0, 8))), 0, 80);
        $feeNote = "MFS/Bank Transfer Charge ({$fromAccountName}, {$feeMode}) — Ref {$sourceRef}";
        $method = self::inferMfsMethodFromAccountName($fromAccountName);

        $db->prepare(
            "INSERT INTO transactions (
                business_id, location_id, type, status, payment_status,
                ref_no, transaction_date, total_before_tax, tax_amount, final_total,
                expense_category_id, additional_notes, created_by
             ) VALUES (
                :biz, :lid, 'expense', 'final', 'paid',
                :ref, :tdate, :tbt, 0.00, :ft,
                :ecid, :note, :uid
             )"
        )->execute([
            ':biz'   => $businessId,
            ':lid'   => $locationId,
            ':ref'   => $feeRef,
            ':tdate' => $entryDate,
            ':tbt'   => $fee,
            ':ft'    => $fee,
            ':ecid'  => $expCatId,
            ':note'  => mb_substr($feeNote, 0, 255),
            ':uid'   => $createdBy > 0 ? $createdBy : $approverId,
        ]);
        $txId = (int) $db->lastInsertId();

        $db->prepare(
            'INSERT INTO expense_lines (transaction_id, expense_category_id, sub_category_id, note, amount)
             VALUES (:tx, :ecid, NULL, :note, :amt)'
        )->execute([
            ':tx'   => $txId,
            ':ecid' => $expCatId,
            ':note' => mb_substr($feeNote, 0, 255),
            ':amt'  => $fee,
        ]);

        $db->prepare(
            'INSERT INTO transaction_payments (business_id, transaction_id, amount, method, account_id, payment_ref_no, paid_on, note, created_by)
             VALUES (:biz, :tx, :amt, :method, :aid, :ref, :pon, :note, :uid)'
        )->execute([
            ':biz'    => $businessId,
            ':tx'     => $txId,
            ':amt'    => $fee,
            ':method' => $method,
            ':aid'    => $fromAccountId,
            ':ref'    => $feeRef,
            ':pon'    => $entryDate,
            ':note'   => mb_substr($feeNote, 0, 255),
            ':uid'    => $createdBy > 0 ? $createdBy : $approverId,
        ]);
        $tpId = (int) $db->lastInsertId();

        $atxId = self::postAccountTx(
            $db, $businessId, $fromAccountId, 'out', 'mfs_charge', $fee, $entryDate,
            $feeNote, $txId, $tpId, $createdBy > 0 ? $createdBy : $approverId
        );

        self::syncFromAccountTx($db, $businessId, $atxId, $fromAccountId, 'out', 'mfs_charge', $fee, $entryDate, $createdBy > 0 ? $createdBy : $approverId, [
            'transaction_id'         => $txId,
            'transaction_payment_id' => $tpId,
            'source_key'             => $sourceKey,
            'source_ref'             => $feeRef,
            'party_type'             => 'other',
            'party_name'             => $fromAccountName,
            'payment_method'         => $method,
            'note'                   => $feeNote,
            'approval_status'        => 'approved',
        ]);
    }

    /**
     * Record an atomic Fund Transfer between two payment accounts.
     * Both legs share transfer_group_uuid and stay pending until approved together.
     */
    public static function recordTransfer(
        PDO $db,
        int $businessId,
        int $fromAccountId,
        int $toAccountId,
        float $amount,
        string $entryDate,
        string $note,
        int $createdBy,
        ?string $receiptFile = null,
        ?string $forceStatus = 'pending',
        float $feeAmount = 0.0,
        string $feeMode = 'from_source'
    ): array {
        if ($fromAccountId <= 0 || $toAccountId <= 0 || $amount <= 0) {
            throw new RuntimeException('Source account, destination account, and positive amount are required.');
        }
        if ($fromAccountId === $toAccountId) {
            throw new RuntimeException('Source and destination accounts cannot be the same.');
        }
        $fee = max(0.0, round($feeAmount, 2));
        $mode = $feeMode === 'from_received' ? 'from_received' : 'from_source';
        if ($fee > 0 && $mode === 'from_received' && $fee >= $amount) {
            throw new RuntimeException('FEE_EXCEEDS_AMOUNT');
        }
        $netAmount = ($fee > 0 && $mode === 'from_received') ? round($amount - $fee, 2) : round($amount, 2);

        $low  = min($fromAccountId, $toAccountId);
        $high = max($fromAccountId, $toAccountId);
        $lk = $db->prepare('SELECT id, name, is_closed FROM payment_accounts WHERE business_id = :biz AND id IN (:a, :b) FOR UPDATE');
        $lk->execute([':biz' => $businessId, ':a' => $low, ':b' => $high]);
        $accs = [];
        foreach ($lk->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
            $accs[(int) $row['id']] = $row;
        }
        if (!isset($accs[$fromAccountId]) || !isset($accs[$toAccountId])) {
            throw new RuntimeException('Invalid source or destination account.');
        }
        if ((int) $accs[$fromAccountId]['is_closed'] === 1 || (int) $accs[$toAccountId]['is_closed'] === 1) {
            throw new RuntimeException('Cannot transfer involving a closed account.');
        }

        self::assertDateUnlocked($db, $businessId, $fromAccountId, $entryDate);
        self::assertDateUnlocked($db, $businessId, $toAccountId, $entryDate);

        $uuid = self::generateUuidV4();
        $sourceRef = 'XFER-' . strtoupper(substr($uuid, 0, 8));
        $fromName = (string) $accs[$fromAccountId]['name'];
        $toName   = (string) $accs[$toAccountId]['name'];
        $feeTag   = $fee > 0 ? " (Charge: ৳" . number_format($fee, 2, '.', '') . ($mode === 'from_received' ? ', deducted from received' : ', from source') . ')' : '';
        $outNote  = "Transfer to {$toName}" . ($note !== '' ? " — {$note}" : '') . $feeTag;
        $inNote   = "Transfer from {$fromName}" . ($note !== '' ? " — {$note}" : '') . $feeTag;

        $effStatus = $forceStatus ?? 'pending';
        if ($effStatus === 'approved' && $fee > 0) {
            $settings = self::getApprovalSettings($db, $businessId);
            if (!empty($settings['block_negative_cash'])) {
                self::assertSufficientBalance($db, $businessId, $fromAccountId, round($netAmount + $fee, 2));
            }
        }

        $out = self::recordEntry($db, $businessId, [
            'direction'           => 'out',
            'category'            => 'transfer_out',
            'account_id'          => $fromAccountId,
            'transfer_group_uuid' => $uuid,
            'source_key'          => 'xfer_out:' . $uuid,
            'source_ref'          => $sourceRef,
            'amount'              => $netAmount,
            'fee_amount'          => $fee,
            'fee_mode'            => $fee > 0 ? $mode : null,
            'entry_date'          => $entryDate,
            'note'                => $outNote,
            'receipt_file'        => $receiptFile,
            'created_by'          => $createdBy,
            'force_status'        => $effStatus,
        ]);
        $in = self::recordEntry($db, $businessId, [
            'direction'           => 'in',
            'category'            => 'transfer_in',
            'account_id'          => $toAccountId,
            'transfer_group_uuid' => $uuid,
            'source_key'          => 'xfer_in:' . $uuid,
            'source_ref'          => $sourceRef,
            'amount'              => $netAmount,
            'entry_date'          => $entryDate,
            'note'                => $inNote,
            'receipt_file'        => $receiptFile,
            'created_by'          => $createdBy,
            'force_status'        => $effStatus,
        ]);

        // Cross-link transfer_transaction_id if already approved
        if ($out['account_tx_id'] && $in['account_tx_id']) {
            $db->prepare('UPDATE account_transactions SET transfer_transaction_id = :tid WHERE id = :id AND business_id = :biz')
               ->execute([':tid' => $in['account_tx_id'], ':id' => $out['account_tx_id'], ':biz' => $businessId]);
            $db->prepare('UPDATE account_transactions SET transfer_transaction_id = :tid WHERE id = :id AND business_id = :biz')
               ->execute([':tid' => $out['account_tx_id'], ':id' => $in['account_tx_id'], ':biz' => $businessId]);
            if ($fee > 0) {
                self::postTransferFeeExpense($db, $businessId, $fromAccountId, $fromName, $uuid, $sourceRef, $fee, $mode, $entryDate, $createdBy, $createdBy);
            }
        }

        return [
            'transfer_group_uuid' => $uuid,
            'out_id'              => $out['id'],
            'in_id'               => $in['id'],
            'net_amount'          => $netAmount,
            'fee_amount'          => $fee,
            'fee_mode'            => $fee > 0 ? $mode : null,
            'approval_status'     => $out['approval_status'],
        ];
    }

    /**
     * Atomically approve a pending cash_ledger entry (or both legs of a fund transfer).
     */
    public static function approveEntry(PDO $db, int $businessId, int $ledgerId, int $approverId): array
    {
        $stmt = $db->prepare('SELECT * FROM cash_ledger WHERE id = :id AND business_id = :biz LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $ledgerId, ':biz' => $businessId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            throw new RuntimeException('NOT_FOUND');
        }
        if ((string) $row['approval_status'] !== 'pending') {
            throw new RuntimeException('ALREADY_PROCESSED');
        }

        // Load full group if transfer
        $rows = [$row];
        $uuid = !empty($row['transfer_group_uuid']) ? (string) $row['transfer_group_uuid'] : '';
        if ($uuid !== '') {
            $gStmt = $db->prepare(
                'SELECT * FROM cash_ledger WHERE business_id = :biz AND transfer_group_uuid = :u ORDER BY id ASC FOR UPDATE'
            );
            $gStmt->execute([':biz' => $businessId, ':u' => $uuid]);
            $rows = $gStmt->fetchAll(PDO::FETCH_ASSOC) ?: [$row];
            foreach ($rows as $gr) {
                if ((string) $gr['approval_status'] !== 'pending') {
                    throw new RuntimeException('ALREADY_PROCESSED');
                }
            }
        }

        $settings = self::getApprovalSettings($db, $businessId);
        $activeApprovers = self::countActiveApprovers($db, $businessId);
        if (!empty($settings['maker_checker']) && $activeApprovers > 1) {
            foreach ($rows as $gr) {
                if (!empty($gr['created_by']) && (int) $gr['created_by'] === $approverId) {
                    throw new RuntimeException('SELF_APPROVAL_BLOCKED');
                }
            }
        }

        // Lock involved accounts in ascending ID order
        $accIds = array_values(array_unique(array_map(static fn (array $r): int => (int) $r['account_id'], $rows)));
        sort($accIds);
        foreach ($accIds as $aid) {
            AccountService::validateAccountId($db, $businessId, $aid, false);
            $lk = $db->prepare('SELECT id FROM payment_accounts WHERE id = :id AND business_id = :biz FOR UPDATE');
            $lk->execute([':id' => $aid, ':biz' => $businessId]);
        }

        if (!empty($settings['block_negative_cash'])) {
            foreach ($rows as $gr) {
                if ((string) $gr['direction'] === 'out') {
                    $checkAmt = (float) $gr['amount'] + ((string) $gr['category'] === 'transfer_out' ? (float) ($gr['fee_amount'] ?? 0) : 0.0);
                    self::assertSufficientBalance($db, $businessId, (int) $gr['account_id'], round($checkAmt, 2));
                }
            }
        }
        foreach ($rows as $gr) {
            self::assertDateUnlocked($db, $businessId, (int) $gr['account_id'], (string) $gr['entry_date']);
        }

        $now = date('Y-m-d H:i:s');
        $postedIds = [];
        foreach ($rows as $gr) {
            $cat = (string) $gr['category'];
            $subType = in_array($cat, ['deposit', 'opening_balance', 'transfer_in', 'transfer_out'], true)
                ? ($cat === 'transfer_in' || $cat === 'transfer_out' ? 'fund_transfer' : $cat)
                : $cat;
            $atxId = self::postAccountTx(
                $db,
                $businessId,
                (int) $gr['account_id'],
                (string) $gr['direction'],
                $subType,
                (float) $gr['amount'],
                (string) $gr['entry_date'],
                isset($gr['note']) ? (string) $gr['note'] : null,
                !empty($gr['transaction_id']) ? (int) $gr['transaction_id'] : null,
                !empty($gr['transaction_payment_id']) ? (int) $gr['transaction_payment_id'] : null,
                !empty($gr['created_by']) ? (int) $gr['created_by'] : $approverId
            );
            $postedIds[] = $atxId;
            $tpId = !empty($gr['transaction_payment_id']) ? (int) $gr['transaction_payment_id'] : null;

            // If an expense (e.g. Monthly Recurring Bill) was queued before creating its transaction_payment row,
            // record the settled payment on approval so /expenses shows PAID instead of DUE.
            if ($cat === 'expense' && !empty($gr['transaction_id']) && $tpId === null) {
                $txId = (int) $gr['transaction_id'];
                $txChk = $db->prepare(
                    "SELECT id, contact_id, ref_no, final_total
                     FROM transactions
                     WHERE id = :id AND business_id = :biz AND type = 'expense'
                     LIMIT 1 FOR UPDATE"
                );
                $txChk->execute([':id' => $txId, ':biz' => $businessId]);
                $expTx = $txChk->fetch(PDO::FETCH_ASSOC);
                if ($expTx) {
                    $payMethod = trim((string) ($gr['payment_method'] ?? '')) ?: 'cash';
                    $payRef    = trim((string) ($gr['source_ref'] ?? ''));
                    if ($payRef === '') {
                        $payRef = StockService::nextReference($db, $businessId, 'expenses', 'EP');
                    }
                    $db->prepare(
                        'INSERT INTO transaction_payments (
                            business_id, transaction_id, contact_id, amount, method, account_id,
                            payment_ref_no, paid_on, note, created_by
                         ) VALUES (
                            :biz, :tx, :cid, :amt, :method, :aid,
                            :ref, :pon, :note, :uid
                         )'
                    )->execute([
                        ':biz'    => $businessId,
                        ':tx'     => $txId,
                        ':cid'    => !empty($expTx['contact_id']) ? (int) $expTx['contact_id'] : null,
                        ':amt'    => round((float) $gr['amount'], 2),
                        ':method' => $payMethod,
                        ':aid'    => (int) $gr['account_id'],
                        ':ref'    => $payRef,
                        ':pon'    => (string) $gr['entry_date'],
                        ':note'   => isset($gr['note']) && $gr['note'] !== '' ? (string) $gr['note'] : ('Expense ' . (string) ($expTx['ref_no'] ?? '')),
                        ':uid'    => !empty($gr['created_by']) ? (int) $gr['created_by'] : $approverId,
                    ]);
                    $tpId = (int) $db->lastInsertId();

                    $db->prepare('UPDATE account_transactions SET transaction_payment_id = :tpid WHERE id = :atx AND business_id = :biz')
                       ->execute([':tpid' => $tpId, ':atx' => $atxId, ':biz' => $businessId]);

                    $sumStmt = $db->prepare('SELECT COALESCE(SUM(amount), 0) FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz');
                    $sumStmt->execute([':tx' => $txId, ':biz' => $businessId]);
                    $totalPaid = (float) $sumStmt->fetchColumn();
                    $expFinal  = (float) $expTx['final_total'];
                    $newPaySt  = $totalPaid >= ($expFinal - 0.009) ? 'paid' : ($totalPaid > 0 ? 'partial' : 'due');
                    $db->prepare('UPDATE transactions SET payment_status = :ps WHERE id = :id AND business_id = :biz')
                       ->execute([':ps' => $newPaySt, ':id' => $txId, ':biz' => $businessId]);
                }
            }

            $db->prepare(
                "UPDATE cash_ledger
                 SET approval_status = 'approved', account_tx_id = :atx, transaction_payment_id = COALESCE(transaction_payment_id, :tpid), approved_by = :aby, approved_at = :aat, reject_reason = NULL
                 WHERE id = :id AND business_id = :biz"
            )->execute([
                ':atx'  => $atxId,
                ':tpid' => $tpId,
                ':aby'  => $approverId,
                ':aat'  => $now,
                ':id'   => (int) $gr['id'],
                ':biz'  => $businessId,
            ]);
        }

        // Cross-link transfer_transaction_id if 2-leg transfer + post optional MFS/bank fee expense
        if (count($postedIds) === 2) {
            $db->prepare('UPDATE account_transactions SET transfer_transaction_id = :t WHERE id = :id AND business_id = :biz')
               ->execute([':t' => $postedIds[1], ':id' => $postedIds[0], ':biz' => $businessId]);
            $db->prepare('UPDATE account_transactions SET transfer_transaction_id = :t WHERE id = :id AND business_id = :biz')
               ->execute([':t' => $postedIds[0], ':id' => $postedIds[1], ':biz' => $businessId]);

            foreach ($rows as $gr) {
                if ((string) $gr['category'] === 'transfer_out' && (float) ($gr['fee_amount'] ?? 0) > 0) {
                    $nmStmt = $db->prepare('SELECT name FROM payment_accounts WHERE id = :id AND business_id = :biz LIMIT 1');
                    $nmStmt->execute([':id' => (int) $gr['account_id'], ':biz' => $businessId]);
                    $fromName = (string) ($nmStmt->fetchColumn() ?: 'Account');
                    self::postTransferFeeExpense(
                        $db,
                        $businessId,
                        (int) $gr['account_id'],
                        $fromName,
                        (string) $gr['transfer_group_uuid'],
                        (string) ($gr['source_ref'] ?? ''),
                        (float) $gr['fee_amount'],
                        (string) ($gr['fee_mode'] ?? 'from_source'),
                        (string) $gr['entry_date'],
                        !empty($gr['created_by']) ? (int) $gr['created_by'] : $approverId,
                        $approverId
                    );
                }
            }
        }

        return [
            'approved_count' => count($rows),
            'ledger_ids'     => array_map(static fn (array $r): int => (int) $r['id'], $rows),
            'solo_mode'      => $activeApprovers <= 1,
        ];
    }

    public static function rejectEntry(PDO $db, int $businessId, int $ledgerId, int $actorId, string $reason): array
    {
        $cleanReason = mb_substr(trim($reason), 0, 255);
        if (mb_strlen($cleanReason) < 3) {
            throw new RuntimeException('REASON_REQUIRED');
        }
        $stmt = $db->prepare('SELECT id, approval_status, transfer_group_uuid, source_key, transaction_id FROM cash_ledger WHERE id = :id AND business_id = :biz LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $ledgerId, ':biz' => $businessId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            throw new RuntimeException('NOT_FOUND');
        }
        if ((string) $row['approval_status'] !== 'pending') {
            throw new RuntimeException('ALREADY_PROCESSED');
        }
        $now = date('Y-m-d H:i:s');
        if (!empty($row['transfer_group_uuid'])) {
            $upd = $db->prepare(
                "UPDATE cash_ledger
                 SET approval_status = 'rejected', approved_by = :aby, approved_at = :aat, reject_reason = :r
                 WHERE business_id = :biz AND transfer_group_uuid = :u AND approval_status = 'pending'"
            );
            $upd->execute([':aby' => $actorId, ':aat' => $now, ':r' => $cleanReason, ':biz' => $businessId, ':u' => (string) $row['transfer_group_uuid']]);
            return ['rejected_count' => $upd->rowCount()];
        }
        $db->prepare(
            "UPDATE cash_ledger
             SET approval_status = 'rejected', approved_by = :aby, approved_at = :aat, reject_reason = :r
             WHERE id = :id AND business_id = :biz AND approval_status = 'pending'"
        )->execute([':aby' => $actorId, ':aat' => $now, ':r' => $cleanReason, ':id' => $ledgerId, ':biz' => $businessId]);
        self::releaseRecurringBillOnCancelOrReject($db, $businessId, $row);
        return ['rejected_count' => 1];
    }

    public static function cancelEntry(PDO $db, int $businessId, int $ledgerId, int $actorId, bool $canApprove): array
    {
        $stmt = $db->prepare('SELECT id, approval_status, created_by, transfer_group_uuid, source_key, transaction_id FROM cash_ledger WHERE id = :id AND business_id = :biz LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $ledgerId, ':biz' => $businessId]);
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$row) {
            throw new RuntimeException('NOT_FOUND');
        }
        if ((string) $row['approval_status'] !== 'pending') {
            throw new RuntimeException('ALREADY_PROCESSED');
        }
        if (!$canApprove && (int) ($row['created_by'] ?? 0) !== $actorId) {
            throw new RuntimeException('FORBIDDEN');
        }
        if (!empty($row['transfer_group_uuid'])) {
            $upd = $db->prepare(
                "UPDATE cash_ledger SET approval_status = 'cancelled'
                 WHERE business_id = :biz AND transfer_group_uuid = :u AND approval_status = 'pending'"
            );
            $upd->execute([':biz' => $businessId, ':u' => (string) $row['transfer_group_uuid']]);
            return ['cancelled_count' => $upd->rowCount()];
        }
        $db->prepare("UPDATE cash_ledger SET approval_status = 'cancelled' WHERE id = :id AND business_id = :biz AND approval_status = 'pending'")
           ->execute([':id' => $ledgerId, ':biz' => $businessId]);
        self::releaseRecurringBillOnCancelOrReject($db, $businessId, $row);
        return ['cancelled_count' => 1];
    }

    private static function releaseRecurringBillOnCancelOrReject(PDO $db, int $businessId, array $row): void
    {
        $sk = (string) ($row['source_key'] ?? '');
        if (!preg_match('/^recbill:(\d+):(\d{4}-\d{2})(?::|$)/', $sk, $m)) {
            return;
        }
        $billId = (int) $m[1];
        $txId   = !empty($row['transaction_id']) ? (int) $row['transaction_id'] : 0;

        if ($txId > 0) {
            $pChk = $db->prepare('SELECT COUNT(*) FROM transaction_payments WHERE transaction_id = :tx AND business_id = :biz');
            $pChk->execute([':tx' => $txId, ':biz' => $businessId]);
            if ((int) $pChk->fetchColumn() === 0) {
                $db->prepare("UPDATE transactions SET status = 'cancelled' WHERE id = :tx AND business_id = :biz AND type = 'expense'")
                   ->execute([':tx' => $txId, ':biz' => $businessId]);
            }
        }

        if (self::recurringTableReady($db)) {
            $prevStmt = $db->prepare(
                "SELECT source_key, transaction_id
                 FROM cash_ledger
                 WHERE business_id = :biz AND source_key LIKE :lk AND approval_status IN ('pending','approved')
                 ORDER BY id DESC LIMIT 1"
            );
            $prevStmt->execute([':biz' => $businessId, ':lk' => "recbill:{$billId}:%"]);
            $prev = $prevStmt->fetch(PDO::FETCH_ASSOC);
            $prevMonth = null;
            $prevTxId  = null;
            if ($prev && preg_match('/^recbill:\d+:(\d{4}-\d{2})/', (string) $prev['source_key'], $pm)) {
                $prevMonth = $pm[1];
                $prevTxId  = !empty($prev['transaction_id']) ? (int) $prev['transaction_id'] : null;
            }
            $db->prepare(
                'UPDATE cash_recurring_bills
                 SET last_paid_month = :lm, last_tx_id = :ltx
                 WHERE id = :id AND business_id = :biz AND (last_tx_id = :cur_tx OR last_paid_month = :cur_m)'
            )->execute([
                ':lm'     => $prevMonth,
                ':ltx'    => $prevTxId,
                ':id'     => $billId,
                ':biz'    => $businessId,
                ':cur_tx' => $txId,
                ':cur_m'  => $m[2],
            ]);
        }
    }

    /**
     * Safely reverse an approved MANUAL cash_ledger entry (or both legs of a manual fund transfer).
     * Never deletes or mutates original amounts; posts counter-entry dated NOW() inside caller's DB transaction.
     */
    public static function reverseEntry(PDO $db, int $businessId, int $ledgerId, int $actorId, string $reason): array
    {
        if (!self::reversalColumnsReady($db)) {
            throw new RuntimeException('MIGRATION_MISSING');
        }
        $cleanReason = mb_substr(trim($reason), 0, 220);
        if (mb_strlen($cleanReason) < 5) {
            throw new RuntimeException('REASON_REQUIRED');
        }

        $stmt = $db->prepare('SELECT * FROM cash_ledger WHERE id = :id AND business_id = :biz LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $ledgerId, ':biz' => $businessId]);
        $orig = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$orig) {
            throw new RuntimeException('NOT_FOUND');
        }

        $rows = [$orig];
        $origUuid = !empty($orig['transfer_group_uuid']) ? (string) $orig['transfer_group_uuid'] : '';
        if ($origUuid !== '') {
            $gStmt = $db->prepare(
                'SELECT * FROM cash_ledger WHERE business_id = :biz AND transfer_group_uuid = :u ORDER BY id ASC FOR UPDATE'
            );
            $gStmt->execute([':biz' => $businessId, ':u' => $origUuid]);
            $rows = $gStmt->fetchAll(PDO::FETCH_ASSOC) ?: [$orig];
        }

        foreach ($rows as $r) {
            if ((string) $r['approval_status'] !== 'approved') {
                throw new RuntimeException('NOT_APPROVED');
            }
            if (!empty($r['transaction_id']) || !empty($r['transaction_payment_id'])) {
                throw new RuntimeException('MODULE_LINKED_ENTRY');
            }
            if (!in_array((string) $r['category'], self::REVERSIBLE_CATEGORIES, true)) {
                throw new RuntimeException('CATEGORY_LOCKED');
            }
            if (!empty($r['reversal_of_id'])) {
                throw new RuntimeException('CANNOT_REVERSE_REVERSAL');
            }
            if (!empty($r['reversed_by_id'])) {
                throw new RuntimeException('ALREADY_REVERSED');
            }
        }

        // Lock accounts in ascending order
        $accIds = array_values(array_unique(array_map(static fn (array $r): int => (int) $r['account_id'], $rows)));
        sort($accIds);
        foreach ($accIds as $aid) {
            AccountService::validateAccountId($db, $businessId, $aid, false);
            $lk = $db->prepare('SELECT id FROM payment_accounts WHERE id = :id AND business_id = :biz FOR UPDATE');
            $lk->execute([':id' => $aid, ':biz' => $businessId]);
        }

        $settings = self::getApprovalSettings($db, $businessId);
        if (!empty($settings['block_negative_cash'])) {
            foreach ($rows as $r) {
                $revDir = (string) $r['direction'] === 'in' ? 'out' : 'in';
                if ($revDir === 'out') {
                    self::assertSufficientBalance($db, $businessId, (int) $r['account_id'], (float) $r['amount']);
                }
            }
        }

        $now = date('Y-m-d H:i:s');
        $newUuid = count($rows) === 2 ? self::generateUuidV4() : null;
        $postedAtxIds = [];
        $reversalIds = [];

        foreach ($rows as $r) {
            $origId  = (int) $r['id'];
            $cat     = (string) $r['category'];
            $revDir  = (string) $r['direction'] === 'in' ? 'out' : 'in';
            $amt     = round((float) $r['amount'], 2);
            $subType = in_array($cat, ['deposit', 'opening_balance', 'transfer_in', 'transfer_out'], true)
                ? ($cat === 'transfer_in' || $cat === 'transfer_out' ? 'fund_transfer' : $cat)
                : $cat;
            $baseRef = trim((string) ($r['source_ref'] ?? ''));
            $revRef  = mb_substr('REV-' . ($baseRef !== '' ? $baseRef : ('CL-' . $origId)), 0, 80);
            $revNote = mb_substr('[REVERSAL] ' . $cleanReason, 0, 500);

            $atxId = self::postAccountTx(
                $db, $businessId, (int) $r['account_id'], $revDir, $subType, $amt, $now,
                $revNote, null, null, $actorId
            );
            $postedAtxIds[] = $atxId;

            $db->prepare(
                "INSERT INTO cash_ledger (
                    business_id, direction, category, account_id, account_tx_id,
                    reversal_of_id, transfer_group_uuid, source_key, source_ref,
                    party_type, party_id, party_name, party_phone,
                    amount, entry_date, payment_method, note,
                    approval_status, created_by, approved_by, approved_at
                 ) VALUES (
                    :biz, :dir, :cat, :aid, :atxid,
                    :revof, :tgu, :skey, :sref,
                    :ptype, :pid, :pname, :pphone,
                    :amt, :edate, :pm, :note,
                    'approved', :cby, :aby, :aat
                 )"
            )->execute([
                ':biz'    => $businessId,
                ':dir'    => $revDir,
                ':cat'    => $cat,
                ':aid'    => (int) $r['account_id'],
                ':atxid'  => $atxId,
                ':revof'  => $origId,
                ':tgu'    => $newUuid,
                ':skey'   => 'rev:' . $origId,
                ':sref'   => $revRef,
                ':ptype'  => $r['party_type'] ?: null,
                ':pid'    => !empty($r['party_id']) ? (int) $r['party_id'] : null,
                ':pname'  => $r['party_name'] ?: null,
                ':pphone' => $r['party_phone'] ?: null,
                ':amt'    => $amt,
                ':edate'  => $now,
                ':pm'     => $r['payment_method'] ?: null,
                ':note'   => $revNote,
                ':cby'    => $actorId,
                ':aby'    => $actorId,
                ':aat'    => $now,
            ]);
            $revId = (int) $db->lastInsertId();
            $reversalIds[] = $revId;

            $db->prepare('UPDATE cash_ledger SET reversed_by_id = :rid WHERE id = :id AND business_id = :biz')
               ->execute([':rid' => $revId, ':id' => $origId, ':biz' => $businessId]);
        }

        if (count($postedAtxIds) === 2) {
            $db->prepare('UPDATE account_transactions SET transfer_transaction_id = :t WHERE id = :id AND business_id = :biz')
               ->execute([':t' => $postedAtxIds[1], ':id' => $postedAtxIds[0], ':biz' => $businessId]);
            $db->prepare('UPDATE account_transactions SET transfer_transaction_id = :t WHERE id = :id AND business_id = :biz')
               ->execute([':t' => $postedAtxIds[0], ':id' => $postedAtxIds[1], ':biz' => $businessId]);
        }

        return [
            'reversed_count' => count($reversalIds),
            'reversal_ids'   => $reversalIds,
        ];
    }

    /**
     * Read-only integrity verification comparing cash_ledger vs account_transactions.
     */
    public static function getIntegrityReport(PDO $db, int $businessId): array
    {
        $checkedAt = date('Y-m-d H:i:s');
        $clCountStmt = $db->prepare("SELECT COUNT(*) FROM cash_ledger WHERE business_id = :biz AND approval_status = 'approved'");
        $clCountStmt->execute([':biz' => $businessId]);
        $clCount = (int) $clCountStmt->fetchColumn();

        $atxCountStmt = $db->prepare('SELECT COUNT(*) FROM account_transactions WHERE business_id = :biz');
        $atxCountStmt->execute([':biz' => $businessId]);
        $atxCount = (int) $atxCountStmt->fetchColumn();

        $orphanClStmt = $db->prepare(
            "SELECT cl.id FROM cash_ledger cl
             LEFT JOIN account_transactions atx ON atx.id = cl.account_tx_id AND atx.business_id = cl.business_id
             WHERE cl.business_id = :biz AND cl.approval_status = 'approved'
               AND (cl.account_tx_id IS NULL OR atx.id IS NULL)
             ORDER BY cl.id DESC LIMIT 20"
        );
        $orphanClStmt->execute([':biz' => $businessId]);
        $orphanClIds = array_map('intval', $orphanClStmt->fetchAll(PDO::FETCH_COLUMN) ?: []);

        $orphanAtxStmt = $db->prepare(
            "SELECT atx.id FROM account_transactions atx
             LEFT JOIN cash_ledger cl ON cl.account_tx_id = atx.id AND cl.business_id = atx.business_id AND cl.approval_status = 'approved'
             WHERE atx.business_id = :biz AND cl.id IS NULL
             ORDER BY atx.id DESC LIMIT 20"
        );
        $orphanAtxStmt->execute([':biz' => $businessId]);
        $orphanAtxIds = array_map('intval', $orphanAtxStmt->fetchAll(PDO::FETCH_COLUMN) ?: []);

        $dupStmt = $db->prepare(
            "SELECT account_tx_id, COUNT(*) AS cnt FROM cash_ledger
             WHERE business_id = :biz AND account_tx_id IS NOT NULL
             GROUP BY account_tx_id HAVING cnt > 1 LIMIT 20"
        );
        $dupStmt->execute([':biz' => $businessId]);
        $dupLinks = $dupStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $mismatchStmt = $db->prepare(
            "SELECT cl.id FROM cash_ledger cl
             INNER JOIN account_transactions atx ON atx.id = cl.account_tx_id AND atx.business_id = cl.business_id
             WHERE cl.business_id = :biz AND cl.approval_status = 'approved'
               AND (
                 ABS(cl.amount - ABS(atx.amount)) > 0.009
                 OR (cl.direction = 'in' AND atx.type <> 'credit')
                 OR (cl.direction = 'out' AND atx.type <> 'debit')
                 OR cl.account_id <> atx.account_id
               )
             LIMIT 20"
        );
        $mismatchStmt->execute([':biz' => $businessId]);
        $mismatchIds = array_map('intval', $mismatchStmt->fetchAll(PDO::FETCH_COLUMN) ?: []);

        $accStmt = $db->prepare(
            "SELECT pa.id, pa.name,
                    COALESCE((SELECT SUM(CASE WHEN cl.direction = 'in' THEN cl.amount ELSE -cl.amount END)
                              FROM cash_ledger cl WHERE cl.business_id = pa.business_id AND cl.account_id = pa.id AND cl.approval_status = 'approved'), 0) AS ledger_balance,
                    COALESCE((SELECT SUM(CASE WHEN atx.type = 'credit' THEN atx.amount ELSE -atx.amount END)
                              FROM account_transactions atx WHERE atx.business_id = pa.business_id AND atx.account_id = pa.id), 0) AS account_balance
             FROM payment_accounts pa
             WHERE pa.business_id = :biz
             ORDER BY pa.id ASC"
        );
        $accStmt->execute([':biz' => $businessId]);
        $accounts = [];
        $totalDiff = 0.0;
        foreach ($accStmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $row) {
            $lb = round((float) $row['ledger_balance'], 2);
            $ab = round((float) $row['account_balance'], 2);
            $df = round($lb - $ab, 2);
            $totalDiff += abs($df);
            $accounts[] = [
                'id'              => (int) $row['id'],
                'name'            => (string) $row['name'],
                'ledger_balance'  => $lb,
                'account_balance' => $ab,
                'diff'            => $df,
                'matched'         => abs($df) < 0.01,
            ];
        }

        $pendCloseStmt = $db->prepare("SELECT COUNT(*) FROM cash_closings WHERE business_id = :biz AND status = 'pending'");
        $pendCloseStmt->execute([':biz' => $businessId]);
        $pendingClosings = (int) $pendCloseStmt->fetchColumn();

        $lastCloseStmt = $db->prepare(
            "SELECT closing_date, variance FROM cash_closings
             WHERE business_id = :biz AND status = 'approved'
             ORDER BY closing_date DESC, id DESC LIMIT 1"
        );
        $lastCloseStmt->execute([':biz' => $businessId]);
        $lastClose = $lastCloseStmt->fetch(PDO::FETCH_ASSOC) ?: null;

        $pendCashStmt = $db->prepare("SELECT COUNT(*) FROM cash_ledger WHERE business_id = :biz AND approval_status = 'pending'");
        $pendCashStmt->execute([':biz' => $businessId]);
        $pendingCash = (int) $pendCashStmt->fetchColumn();

        $matched = (
            $clCount === $atxCount
            && count($orphanClIds) === 0
            && count($orphanAtxIds) === 0
            && count($dupLinks) === 0
            && count($mismatchIds) === 0
            && $totalDiff < 0.01
        );

        return [
            'checked_at'            => $checkedAt,
            'matched'               => $matched,
            'approved_ledger_count' => $clCount,
            'account_tx_count'      => $atxCount,
            'count_diff'            => $clCount - $atxCount,
            'orphan_ledger_ids'     => $orphanClIds,
            'orphan_account_tx_ids' => $orphanAtxIds,
            'duplicate_link_count'  => count($dupLinks),
            'mismatch_row_ids'      => $mismatchIds,
            'total_balance_diff'    => round($totalDiff, 2),
            'accounts'              => $accounts,
            'pending_cash_count'    => $pendingCash,
            'pending_closing_count' => $pendingClosings,
            'last_closed_date'      => $lastClose ? (string) $lastClose['closing_date'] : null,
            'last_closed_variance'  => $lastClose ? round((float) $lastClose['variance'], 2) : null,
        ];
    }

    public static function deleteByTransaction(PDO $db, int $businessId, int $transactionId): void
    {
        if (!self::tablesReady($db) || $transactionId <= 0) {
            return;
        }
        $db->prepare(
            'DELETE cl FROM cash_ledger cl
             LEFT JOIN transaction_payments tp ON tp.id = cl.transaction_payment_id
             WHERE cl.business_id = :biz AND (cl.transaction_id = :tx1 OR tp.transaction_id = :tx2)'
        )->execute([':biz' => $businessId, ':tx1' => $transactionId, ':tx2' => $transactionId]);
    }

    public static function deleteByPayment(PDO $db, int $businessId, int $paymentId): void
    {
        if (!self::tablesReady($db) || $paymentId <= 0) {
            return;
        }
        $db->prepare('DELETE FROM cash_ledger WHERE business_id = :biz AND transaction_payment_id = :pid')
           ->execute([':biz' => $businessId, ':pid' => $paymentId]);
    }

    public static function getHawlatSummary(PDO $db, int $businessId): array
    {
        if (!self::tablesReady($db)) {
            return ['parties' => [], 'total_payable' => 0.0, 'overdue_count' => 0];
        }
        $today = date('Y-m-d');
        $hasRevCols = self::reversalColumnsReady($db);
        $dueFilter  = $hasRevCols ? ' AND reversal_of_id IS NULL AND reversed_by_id IS NULL' : '';
        $stmt = $db->prepare(
            "SELECT
                TRIM(COALESCE(party_name, 'Unknown')) AS party_name,
                MAX(NULLIF(TRIM(COALESCE(party_phone, '')), '')) AS party_phone,
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND category = 'hawlat_in' THEN (CASE WHEN direction = 'in' THEN amount ELSE -amount END) ELSE 0 END), 0) AS total_taken,
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND category = 'hawlat_repay' THEN (CASE WHEN direction = 'out' THEN amount ELSE -amount END) ELSE 0 END), 0) AS total_repaid,
                COALESCE(SUM(CASE WHEN approval_status = 'pending' AND category = 'hawlat_in' THEN amount ELSE 0 END), 0) AS pending_taken,
                COALESCE(SUM(CASE WHEN approval_status = 'pending' AND category = 'hawlat_repay' THEN amount ELSE 0 END), 0) AS pending_repaid,
                MIN(CASE WHEN approval_status = 'approved' AND category = 'hawlat_in' AND due_date IS NOT NULL{$dueFilter} THEN due_date ELSE NULL END) AS earliest_due_date,
                MAX(entry_date) AS last_entry_date
             FROM cash_ledger
             WHERE business_id = :biz AND category IN ('hawlat_in', 'hawlat_repay')
             GROUP BY TRIM(COALESCE(party_name, 'Unknown'))
             ORDER BY party_name ASC"
        );
        $stmt->execute([':biz' => $businessId]);
        $parties = [];
        $totalPayable = 0.0;
        $overdueCount = 0;
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) ?: [] as $r) {
            $taken  = round((float) $r['total_taken'], 2);
            $repaid = round((float) $r['total_repaid'], 2);
            $bal    = round($taken - $repaid, 2);
            $due    = !empty($r['earliest_due_date']) ? (string) $r['earliest_due_date'] : null;
            $overdue = $bal > 0.01 && $due !== null && $due < $today;
            if ($bal > 0) {
                $totalPayable += $bal;
            }
            if ($overdue) {
                $overdueCount++;
            }
            $parties[] = [
                'party_name'        => (string) $r['party_name'],
                'party_phone'       => (string) ($r['party_phone'] ?? ''),
                'total_taken'       => $taken,
                'total_repaid'      => $repaid,
                'balance'           => $bal,
                'pending_taken'     => round((float) $r['pending_taken'], 2),
                'pending_repaid'    => round((float) $r['pending_repaid'], 2),
                'earliest_due_date' => $due,
                'is_overdue'        => $overdue,
                'last_entry_date'   => (string) $r['last_entry_date'],
            ];
        }
        usort($parties, static function (array $a, array $b): int {
            $cmp = $b['balance'] <=> $a['balance'];
            return $cmp !== 0 ? $cmp : strcmp($a['party_name'], $b['party_name']);
        });
        return [
            'parties'       => $parties,
            'total_payable' => round($totalPayable, 2),
            'overdue_count' => $overdueCount,
        ];
    }

    public static function getFundSnapshot(PDO $db, int $businessId): array
    {
        $cashBankStmt = $db->prepare(
            "SELECT COALESCE(SUM(CASE WHEN type = 'credit' THEN amount ELSE -amount END), 0)
             FROM account_transactions WHERE business_id = :biz"
        );
        $cashBankStmt->execute([':biz' => $businessId]);
        $totalCashBank = round((float) $cashBankStmt->fetchColumn(), 2);

        $stockStmt = $db->prepare(
            'SELECT COALESCE(SUM(GREATEST(0, COALESCE(vld.qty_available, 0)) * v.default_purchase_price), 0)
             FROM variation_location_details vld
             INNER JOIN variations v ON v.id = vld.variation_id
             INNER JOIN products p ON p.id = v.product_id
             WHERE p.business_id = :biz AND p.enable_stock = 1'
        );
        $stockStmt->execute([':biz' => $businessId]);
        $closingStock = round((float) $stockStmt->fetchColumn(), 2);

        $snap = [
            'total_cash_bank'      => $totalCashBank,
            'closing_stock'        => $closingStock,
            'investor_net_capital' => 0.0,
            'investor_dividends'   => 0.0,
            'owner_net_capital'    => 0.0,
            'hawlat_payable'       => 0.0,
            'total_expenses_out'   => 0.0,
            'today_in'             => 0.0,
            'today_out'            => 0.0,
            'pending_in'           => 0.0,
            'pending_out'          => 0.0,
            'pending_count'        => 0,
        ];

        if (!self::tablesReady($db)) {
            return $snap;
        }

        $todayStart = date('Y-m-d 00:00:00');
        $todayEnd   = date('Y-m-d 23:59:59');
        $aggStmt = $db->prepare(
            "SELECT
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND category = 'investor_capital' THEN amount WHEN approval_status = 'approved' AND category = 'investor_refund' THEN -amount ELSE 0 END), 0) AS inv_net,
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND category = 'investor_dividend' THEN amount ELSE 0 END), 0) AS inv_div,
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND category IN ('owner_in', 'owner_out') THEN (CASE WHEN direction = 'in' THEN amount ELSE -amount END) ELSE 0 END), 0) AS owner_net,
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND category IN ('hawlat_in', 'hawlat_repay') THEN (CASE WHEN direction = 'in' THEN amount ELSE -amount END) ELSE 0 END), 0) AS hawlat_net,
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND category = 'expense' THEN amount ELSE 0 END), 0) AS exp_out,
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND direction = 'in' AND category NOT IN ('transfer_in','opening_balance') AND entry_date BETWEEN :ts1 AND :te1 THEN amount ELSE 0 END), 0) AS today_in,
                COALESCE(SUM(CASE WHEN approval_status = 'approved' AND direction = 'out' AND category NOT IN ('transfer_out','opening_balance') AND entry_date BETWEEN :ts2 AND :te2 THEN amount ELSE 0 END), 0) AS today_out,
                COALESCE(SUM(CASE WHEN approval_status = 'pending' AND direction = 'in' THEN amount ELSE 0 END), 0) AS pend_in,
                COALESCE(SUM(CASE WHEN approval_status = 'pending' AND direction = 'out' THEN amount ELSE 0 END), 0) AS pend_out,
                COALESCE(SUM(CASE WHEN approval_status = 'pending' THEN 1 ELSE 0 END), 0) AS pend_cnt
             FROM cash_ledger
             WHERE business_id = :biz"
        );
        $aggStmt->execute([
            ':biz' => $businessId,
            ':ts1' => $todayStart,
            ':te1' => $todayEnd,
            ':ts2' => $todayStart,
            ':te2' => $todayEnd,
        ]);
        $agg = $aggStmt->fetch(PDO::FETCH_ASSOC) ?: [];
        $snap['investor_net_capital'] = round((float) ($agg['inv_net'] ?? 0), 2);
        $snap['investor_dividends']   = round((float) ($agg['inv_div'] ?? 0), 2);
        $snap['owner_net_capital']    = round((float) ($agg['owner_net'] ?? 0), 2);
        $snap['hawlat_payable']       = round(max(0.0, (float) ($agg['hawlat_net'] ?? 0)), 2);
        $snap['total_expenses_out']   = round((float) ($agg['exp_out'] ?? 0), 2);
        $snap['today_in']             = round((float) ($agg['today_in'] ?? 0), 2);
        $snap['today_out']            = round((float) ($agg['today_out'] ?? 0), 2);
        $snap['pending_in']           = round((float) ($agg['pend_in'] ?? 0), 2);
        $snap['pending_out']          = round((float) ($agg['pend_out'] ?? 0), 2);
        $snap['pending_count']        = (int) ($agg['pend_cnt'] ?? 0);

        return $snap;
    }
}

<?php

declare(strict_types=1);

/**
 * Single Source of Truth for SunamShop Customer-Only Reward Credit (Store Credit):
 *  - Exclusively for non-investor, non-Walk-in (is_default = 0) customers.
 *  - Zero cashout: credits can only be applied toward SunamShop purchases.
 *  - Flexible redemption: customer can spend any amount >= min_redeem_credits (default 1),
 *    partial, full, or skip entirely.
 *  - Idempotent ledger (UNIQUE idempotency_key) prevents double-earning and handles partial returns.
 *  - FIFO expiry tracking when expiry_days is configured (default null = never expires).
 */
final class RewardCreditService
{
    private static ?bool $tablesReadyCache = null;

    public static function defaultSettings(): array
    {
        return [
            'enabled'                    => false,
            'earn_per_amount'            => 100.0,
            'earn_credits'               => 1.0,
            'credit_value_taka'          => 1.0,
            'min_redeem_credits'         => 1.0,
            'max_redeem_percent'         => 100.0,
            'earn_trigger'               => 'paid_or_delivered', // 'paid_or_delivered' | 'on_final'
            'expiry_days'                => null,                // null = never expires
            'exclude_delivery_from_earn' => true,
            'allow_stack_with_coupon'    => true,
        ];
    }

    public static function tablesReady(PDO $db): bool
    {
        if (self::$tablesReadyCache !== null) {
            return self::$tablesReadyCache;
        }
        try {
            $db->query('SELECT 1 FROM reward_credit_ledger LIMIT 1');
            $db->query('SELECT reward_credit_balance, reward_credit_enabled FROM contacts LIMIT 1');
            $db->query('SELECT reward_credits_earned, reward_credits_redeemed, reward_credit_discount FROM transactions LIMIT 1');
            self::$tablesReadyCache = true;
        } catch (PDOException $e) {
            $code = (string) ($e->getCode() ?? '');
            $msg  = $e->getMessage();
            if ($code === '42S02' || $code === '42S22' || str_contains($msg, "doesn't exist") || str_contains($msg, 'Unknown column')) {
                self::$tablesReadyCache = false;
            } else {
                throw $e;
            }
        }
        return self::$tablesReadyCache;
    }

    public static function getSettings(PDO $db, int $businessId): array
    {
        $d = self::defaultSettings();
        try {
            $stmt = $db->prepare(
                "SELECT settings_json FROM business_settings
                 WHERE business_id = :biz AND setting_group = 'reward_credit'
                 LIMIT 1"
            );
            $stmt->execute([':biz' => $businessId]);
            $raw = $stmt->fetchColumn();
            if (!is_string($raw) || $raw === '') {
                return $d;
            }
            $s = json_decode($raw, true);
            if (!is_array($s)) {
                return $d;
            }
            $trigger = (string) ($s['earn_trigger'] ?? $d['earn_trigger']);
            if (!in_array($trigger, ['paid_or_delivered', 'on_final'], true)) {
                $trigger = 'paid_or_delivered';
            }
            $expRaw = $s['expiry_days'] ?? null;
            $expDays = ($expRaw !== null && $expRaw !== '' && (int) $expRaw > 0) ? (int) $expRaw : null;

            return [
                'enabled'                    => !empty($s['enabled']),
                'earn_per_amount'            => max(0.01, round((float) ($s['earn_per_amount'] ?? $d['earn_per_amount']), 2)),
                'earn_credits'               => max(0.01, round((float) ($s['earn_credits'] ?? $d['earn_credits']), 2)),
                'credit_value_taka'          => max(0.01, round((float) ($s['credit_value_taka'] ?? $d['credit_value_taka']), 2)),
                'min_redeem_credits'         => max(0.0, round((float) ($s['min_redeem_credits'] ?? $d['min_redeem_credits']), 2)),
                'max_redeem_percent'         => max(1.0, min(100.0, round((float) ($s['max_redeem_percent'] ?? $d['max_redeem_percent']), 2))),
                'earn_trigger'               => $trigger,
                'expiry_days'                => $expDays,
                'exclude_delivery_from_earn' => array_key_exists('exclude_delivery_from_earn', $s)
                    ? !empty($s['exclude_delivery_from_earn'])
                    : true,
                'allow_stack_with_coupon'    => array_key_exists('allow_stack_with_coupon', $s)
                    ? !empty($s['allow_stack_with_coupon'])
                    : true,
            ];
        } catch (Throwable) {
            return $d;
        }
    }

    public static function saveSettings(PDO $db, int $businessId, array $input): array
    {
        $trigger = (string) ($input['earn_trigger'] ?? 'paid_or_delivered');
        if (!in_array($trigger, ['paid_or_delivered', 'on_final'], true)) {
            $trigger = 'paid_or_delivered';
        }
        $expRaw  = $input['expiry_days'] ?? null;
        $expDays = ($expRaw !== null && $expRaw !== '' && (int) $expRaw > 0) ? (int) $expRaw : null;

        $clean = [
            'enabled'                    => !empty($input['enabled']),
            'earn_per_amount'            => max(0.01, round((float) ($input['earn_per_amount'] ?? 100), 2)),
            'earn_credits'               => max(0.01, round((float) ($input['earn_credits'] ?? 1), 2)),
            'credit_value_taka'          => max(0.01, round((float) ($input['credit_value_taka'] ?? 1), 2)),
            'min_redeem_credits'         => max(0.0, round((float) ($input['min_redeem_credits'] ?? 1), 2)),
            'max_redeem_percent'         => max(1.0, min(100.0, round((float) ($input['max_redeem_percent'] ?? 100), 2))),
            'earn_trigger'               => $trigger,
            'expiry_days'                => $expDays,
            'exclude_delivery_from_earn' => array_key_exists('exclude_delivery_from_earn', $input)
                ? !empty($input['exclude_delivery_from_earn'])
                : true,
            'allow_stack_with_coupon'    => array_key_exists('allow_stack_with_coupon', $input)
                ? !empty($input['allow_stack_with_coupon'])
                : true,
        ];
        $json = json_encode($clean, JSON_UNESCAPED_UNICODE);

        $chk = $db->prepare(
            "SELECT id FROM business_settings WHERE business_id = :biz AND setting_group = 'reward_credit' LIMIT 1"
        );
        $chk->execute([':biz' => $businessId]);
        $id = $chk->fetchColumn();
        if ($id) {
            $db->prepare('UPDATE business_settings SET settings_json = :json WHERE id = :id')
                ->execute([':json' => $json, ':id' => (int) $id]);
        } else {
            $db->prepare(
                "INSERT INTO business_settings (business_id, setting_group, settings_json)
                 VALUES (:biz, 'reward_credit', :json)"
            )->execute([':biz' => $businessId, ':json' => $json]);
        }
        return $clean;
    }

    /**
     * Pure calculation helper: credits earned from a net eligible taka amount.
     */
    public static function calculateEarnCredits(float $eligibleTaka, array $settings): float
    {
        if (empty($settings['enabled']) || $eligibleTaka <= 0) {
            return 0.0;
        }
        $per = max(0.01, (float) ($settings['earn_per_amount'] ?? 100));
        $rate = max(0.01, (float) ($settings['earn_credits'] ?? 1));
        $steps = floor(($eligibleTaka + 0.0001) / $per);
        return round(max(0.0, $steps * $rate), 2);
    }

    /**
     * Pure calculation helper: compute capped redeemable credits & taka discount.
     */
    public static function computeRedemption(
        float $requestedCredits,
        float $availableBalance,
        float $payableBeforeCredit,
        array $settings,
        bool $hasCoupon = false
    ): array {
        $req = max(0.0, round($requestedCredits, 2));
        if ($req <= 0) {
            return ['credits' => 0.0, 'taka' => 0.0, 'error' => null];
        }
        if (empty($settings['enabled'])) {
            return ['credits' => 0.0, 'taka' => 0.0, 'error' => 'Reward credits are currently disabled.'];
        }
        if ($hasCoupon && empty($settings['allow_stack_with_coupon'])) {
            return ['credits' => 0.0, 'taka' => 0.0, 'error' => 'Reward credits cannot be combined with a coupon code.'];
        }
        $minCredits = max(0.0, (float) ($settings['min_redeem_credits'] ?? 1));
        if ($minCredits > 0 && $req + 0.0001 < $minCredits) {
            return ['credits' => 0.0, 'taka' => 0.0, 'error' => "Minimum {$minCredits} credit(s) required to redeem."];
        }
        if ($req > $availableBalance + 0.0001) {
            return ['credits' => 0.0, 'taka' => 0.0, 'error' => "Insufficient reward credits (Available: {$availableBalance})."];
        }
        $valPerCredit = max(0.01, (float) ($settings['credit_value_taka'] ?? 1));
        $maxPct       = max(1.0, min(100.0, (float) ($settings['max_redeem_percent'] ?? 100)));
        $maxTaka      = max(0.0, round($payableBeforeCredit * ($maxPct / 100.0), 2));
        $desiredTaka  = round($req * $valPerCredit, 2);

        if ($desiredTaka > $maxTaka + 0.009) {
            $cappedCredits = floor(($maxTaka / $valPerCredit) * 100) / 100;
            $cappedTaka    = round($cappedCredits * $valPerCredit, 2);
            return ['credits' => $cappedCredits, 'taka' => $cappedTaka, 'error' => null];
        }

        return ['credits' => $req, 'taka' => $desiredTaka, 'error' => null];
    }

    /**
     * Checks whether a contact is eligible for Customer-Only Reward Credits.
     * Excludes Walk-in (is_default = 1), disabled contacts, and Approved Investors.
     */
    public static function getEligibility(PDO $db, int $businessId, ?int $contactId): array
    {
        $settings = self::getSettings($db, $businessId);
        $ready    = self::tablesReady($db);
        if (!$ready || !$contactId || $contactId <= 0) {
            return [
                'tables_ready' => $ready,
                'eligible'     => false,
                'reason'       => !$ready ? 'migration_pending' : 'no_contact',
                'balance'      => 0.0,
                'taka_value'   => 0.0,
                'user_id'      => null,
                'settings'     => $settings,
            ];
        }

        $stmt = $db->prepare(
            'SELECT id, user_id, is_default, reward_credit_balance, reward_credit_enabled
             FROM contacts
             WHERE id = :cid AND business_id = :biz
             LIMIT 1'
        );
        $stmt->execute([':cid' => $contactId, ':biz' => $businessId]);
        $c = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$c) {
            return ['tables_ready' => true, 'eligible' => false, 'reason' => 'not_found', 'balance' => 0.0, 'taka_value' => 0.0, 'user_id' => null, 'settings' => $settings];
        }
        if ((int) ($c['is_default'] ?? 0) === 1) {
            return ['tables_ready' => true, 'eligible' => false, 'reason' => 'walk_in', 'balance' => 0.0, 'taka_value' => 0.0, 'user_id' => null, 'settings' => $settings];
        }
        $uid = !empty($c['user_id']) ? (int) $c['user_id'] : null;
        if (SalesService::isApprovedInvestorContact($db, $contactId)) {
            return ['tables_ready' => true, 'eligible' => false, 'reason' => 'investor', 'balance' => 0.0, 'taka_value' => 0.0, 'user_id' => $uid, 'settings' => $settings];
        }
        if (!(int) ($c['reward_credit_enabled'] ?? 1)) {
            return ['tables_ready' => true, 'eligible' => false, 'reason' => 'disabled_for_customer', 'balance' => round((float) $c['reward_credit_balance'], 2), 'taka_value' => 0.0, 'user_id' => $uid, 'settings' => $settings];
        }
        if (!$settings['enabled']) {
            return ['tables_ready' => true, 'eligible' => false, 'reason' => 'program_disabled', 'balance' => round((float) $c['reward_credit_balance'], 2), 'taka_value' => 0.0, 'user_id' => $uid, 'settings' => $settings];
        }

        $bal = max(0.0, round((float) ($c['reward_credit_balance'] ?? 0), 2));
        return [
            'tables_ready' => true,
            'eligible'     => true,
            'reason'       => null,
            'balance'      => $bal,
            'taka_value'   => round($bal * (float) $settings['credit_value_taka'], 2),
            'user_id'      => $uid,
            'settings'     => $settings,
        ];
    }

    /**
     * Expires stale positive ledger lots (FIFO) for one contact. Must run inside a transaction.
     */
    public static function expireStaleCredits(PDO $db, int $businessId, int $contactId): float
    {
        if (!self::tablesReady($db)) {
            return 0.0;
        }
        $stmt = $db->prepare(
            "SELECT id, remaining_credits, user_id
             FROM reward_credit_ledger
             WHERE business_id = :biz AND contact_id = :cid
               AND entry_type IN ('earn', 'manual_add')
               AND remaining_credits > 0
               AND expires_at IS NOT NULL
               AND expires_at < NOW()
             ORDER BY expires_at ASC, id ASC
             FOR UPDATE"
        );
        $stmt->execute([':biz' => $businessId, ':cid' => $contactId]);
        $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);
        if (empty($rows)) {
            return 0.0;
        }

        $expiredTotal = 0.0;
        foreach ($rows as $r) {
            $rem = (float) $r['remaining_credits'];
            if ($rem <= 0) {
                continue;
            }
            $expiredTotal += $rem;
            $db->prepare('UPDATE reward_credit_ledger SET remaining_credits = 0 WHERE id = :id')
                ->execute([':id' => (int) $r['id']]);
        }
        $expiredTotal = round($expiredTotal, 2);
        if ($expiredTotal <= 0) {
            return 0.0;
        }

        $cStmt = $db->prepare('SELECT reward_credit_balance, user_id FROM contacts WHERE id = :cid AND business_id = :biz LIMIT 1 FOR UPDATE');
        $cStmt->execute([':cid' => $contactId, ':biz' => $businessId]);
        $c = $cStmt->fetch(PDO::FETCH_ASSOC);
        $curBal = (float) ($c['reward_credit_balance'] ?? 0);
        $newBal = max(0.0, round($curBal - $expiredTotal, 2));
        $db->prepare('UPDATE contacts SET reward_credit_balance = :bal WHERE id = :cid AND business_id = :biz')
            ->execute([':bal' => $newBal, ':cid' => $contactId, ':biz' => $businessId]);

        $settings = self::getSettings($db, $businessId);
        $db->prepare(
            'INSERT INTO reward_credit_ledger (
                business_id, contact_id, user_id, entry_type, credits, remaining_credits,
                taka_value, balance_after, idempotency_key, note
             ) VALUES (:biz, :cid, :uid, :etype, :cred, 0, :taka, :bal, NULL, :note)'
        )->execute([
            ':biz'   => $businessId,
            ':cid'   => $contactId,
            ':uid'   => !empty($c['user_id']) ? (int) $c['user_id'] : null,
            ':etype' => 'expire',
            ':cred'  => -$expiredTotal,
            ':taka'  => round($expiredTotal * (float) $settings['credit_value_taka'], 2),
            ':bal'   => $newBal,
            ':note'  => 'Credits expired automatically',
        ]);

        return $expiredTotal;
    }

    /**
     * Deducts positive credits FIFO from remaining_credits lots (for redeem/reverse/manual_deduct).
     */
    private static function consumeFifoLots(PDO $db, int $businessId, int $contactId, float $creditsToConsume): void
    {
        $left = $creditsToConsume;
        $stmt = $db->prepare(
            "SELECT id, remaining_credits FROM reward_credit_ledger
             WHERE business_id = :biz AND contact_id = :cid
               AND entry_type IN ('earn', 'manual_add', 'refund_redeem')
               AND remaining_credits > 0
             ORDER BY (expires_at IS NULL) ASC, expires_at ASC, id ASC
             FOR UPDATE"
        );
        $stmt->execute([':biz' => $businessId, ':cid' => $contactId]);
        foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $lot) {
            if ($left <= 0.0001) {
                break;
            }
            $rem  = (float) $lot['remaining_credits'];
            $take = min($rem, $left);
            $db->prepare('UPDATE reward_credit_ledger SET remaining_credits = :rem WHERE id = :id')
                ->execute([':rem' => round($rem - $take, 2), ':id' => (int) $lot['id']]);
            $left -= $take;
        }
    }

    /**
     * Atomically appends a ledger entry and updates contacts.reward_credit_balance.
     * Returns null when idempotency_key already exists (prevents double-earn/double-refund).
     */
    public static function applyLedgerEntry(
        PDO $db,
        int $businessId,
        int $contactId,
        string $entryType,
        float $signedCredits,
        float $takaValue,
        ?int $transactionId = null,
        ?string $idempotencyKey = null,
        ?string $note = null,
        ?int $createdBy = null,
        ?int $expiryDays = null
    ): ?array {
        if (!self::tablesReady($db)) {
            return null;
        }
        $credits = round($signedCredits, 2);
        if (abs($credits) < 0.01) {
            return null;
        }
        if ($idempotencyKey !== null) {
            $dup = $db->prepare('SELECT id FROM reward_credit_ledger WHERE business_id = :biz AND idempotency_key = :ikey LIMIT 1');
            $dup->execute([':biz' => $businessId, ':ikey' => $idempotencyKey]);
            if ($dup->fetchColumn()) {
                return null;
            }
        }

        $cStmt = $db->prepare('SELECT reward_credit_balance, user_id FROM contacts WHERE id = :cid AND business_id = :biz LIMIT 1 FOR UPDATE');
        $cStmt->execute([':cid' => $contactId, ':biz' => $businessId]);
        $c = $cStmt->fetch(PDO::FETCH_ASSOC);
        if (!$c) {
            return null;
        }

        $curBal = (float) ($c['reward_credit_balance'] ?? 0);
        if ($credits < 0) {
            $actualDeduct = min($curBal, abs($credits));
            if ($actualDeduct < 0.01) {
                return null;
            }
            $credits = -$actualDeduct;
            self::consumeFifoLots($db, $businessId, $contactId, $actualDeduct);
        }
        $newBal    = max(0.0, round($curBal + $credits, 2));
        $remInit   = ($credits > 0 && in_array($entryType, ['earn', 'manual_add', 'refund_redeem'], true)) ? $credits : 0.0;
        $expiresAt = ($credits > 0 && $expiryDays !== null && $expiryDays > 0 && in_array($entryType, ['earn', 'manual_add'], true))
            ? date('Y-m-d H:i:s', time() + ($expiryDays * 86400))
            : null;

        $db->prepare(
            'INSERT INTO reward_credit_ledger (
                business_id, contact_id, user_id, transaction_id, entry_type,
                credits, remaining_credits, taka_value, balance_after,
                idempotency_key, note, expires_at, created_by
             ) VALUES (
                :biz, :cid, :uid, :tx, :etype,
                :cred, :rem, :taka, :bal,
                :ikey, :note, :exp, :cby
             )'
        )->execute([
            ':biz'   => $businessId,
            ':cid'   => $contactId,
            ':uid'   => !empty($c['user_id']) ? (int) $c['user_id'] : null,
            ':tx'    => $transactionId,
            ':etype' => $entryType,
            ':cred'  => $credits,
            ':rem'   => $remInit,
            ':taka'  => round(abs($takaValue), 2),
            ':bal'   => $newBal,
            ':ikey'  => $idempotencyKey,
            ':note'  => $note,
            ':exp'   => $expiresAt,
            ':cby'   => $createdBy,
        ]);

        $db->prepare('UPDATE contacts SET reward_credit_balance = :bal WHERE id = :cid AND business_id = :biz')
            ->execute([':bal' => $newBal, ':cid' => $contactId, ':biz' => $businessId]);

        return [
            'id'            => (int) $db->lastInsertId(),
            'credits'       => $credits,
            'balance_after' => $newBal,
        ];
    }

    /**
     * Awards credits for a finalized sell transaction if trigger conditions & customer eligibility pass.
     * Fully idempotent via idempotency_key = "earn:tx:{$transactionId}".
     */
    public static function maybeAwardOrderCredits(PDO $db, int $businessId, int $transactionId, ?int $actorUserId = null): float
    {
        if (!self::tablesReady($db) || $transactionId <= 0) {
            return 0.0;
        }
        $settings = self::getSettings($db, $businessId);
        if (!$settings['enabled']) {
            return 0.0;
        }

        $stmt = $db->prepare(
            "SELECT id, contact_id, invoice_no, status, payment_status, shipping_status,
                    total_before_tax, discount_type, discount_amount, shipping_charges,
                    investor_discount_amount, reward_credit_discount, reward_credits_earned
             FROM transactions
             WHERE id = :tid AND business_id = :biz AND type = 'sell'
             LIMIT 1 FOR UPDATE"
        );
        $stmt->execute([':tid' => $transactionId, ':biz' => $businessId]);
        $tx = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$tx || $tx['status'] !== 'final' || (float) ($tx['reward_credits_earned'] ?? 0) > 0) {
            return 0.0;
        }

        $triggerOk = $settings['earn_trigger'] === 'on_final'
            || $tx['payment_status'] === 'paid'
            || $tx['shipping_status'] === 'delivered';
        if (!$triggerOk) {
            return 0.0;
        }

        $contactId = (int) ($tx['contact_id'] ?? 0);
        $elig = self::getEligibility($db, $businessId, $contactId);
        if (!$elig['eligible']) {
            return 0.0;
        }

        $subTotal = (float) ($tx['total_before_tax'] ?? 0);
        $dAmt = (float) ($tx['discount_amount'] ?? 0);
        $discTotal = ($tx['discount_type'] ?? 'fixed') === 'percentage'
            ? $subTotal * (min(100.0, $dAmt) / 100.0)
            : $dAmt;
        $invDisc = (float) ($tx['investor_discount_amount'] ?? 0);
        $rcDisc  = (float) ($tx['reward_credit_discount'] ?? 0);
        $ship    = $settings['exclude_delivery_from_earn'] ? 0.0 : (float) ($tx['shipping_charges'] ?? 0);

        // Subtract any already-returned line value before awarding delayed credits
        $retStmt = $db->prepare(
            'SELECT COALESCE(SUM(quantity_returned * unit_price_inc_tax), 0) FROM transaction_sell_lines WHERE transaction_id = :tid'
        );
        $retStmt->execute([':tid' => $transactionId]);
        $returnedVal = (float) $retStmt->fetchColumn();

        $earnBase = max(0.0, round($subTotal - $discTotal - $invDisc - $rcDisc - $returnedVal + $ship, 2));
        $credits  = self::calculateEarnCredits($earnBase, $settings);
        if ($credits <= 0) {
            return 0.0;
        }

        $res = self::applyLedgerEntry(
            $db,
            $businessId,
            $contactId,
            'earn',
            $credits,
            round($credits * (float) $settings['credit_value_taka'], 2),
            $transactionId,
            "earn:tx:{$transactionId}",
            "Earned from Invoice #{$tx['invoice_no']}",
            $actorUserId,
            $settings['expiry_days']
        );
        if (!$res) {
            return 0.0;
        }

        $db->prepare('UPDATE transactions SET reward_credits_earned = :c WHERE id = :id')
            ->execute([':c' => $credits, ':id' => $transactionId]);

        return $credits;
    }

    /**
     * Refunds redeemed credits back to customer wallet on order reject/cancel/delete.
     * Also reverses earned credits if the transaction had already earned any.
     */
    public static function reverseTransactionCredits(PDO $db, int $businessId, int $transactionId, string $reason, ?int $actorUserId = null): void
    {
        if (!self::tablesReady($db) || $transactionId <= 0) {
            return;
        }
        $stmt = $db->prepare(
            'SELECT id, contact_id, invoice_no, reward_credits_redeemed, reward_credit_discount, reward_credits_earned
             FROM transactions WHERE id = :tid AND business_id = :biz LIMIT 1 FOR UPDATE'
        );
        $stmt->execute([':tid' => $transactionId, ':biz' => $businessId]);
        $tx = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$tx || (int) ($tx['contact_id'] ?? 0) <= 0) {
            return;
        }

        $settings  = self::getSettings($db, $businessId);
        $contactId = (int) $tx['contact_id'];
        $redeemed  = (float) ($tx['reward_credits_redeemed'] ?? 0);
        $earned    = (float) ($tx['reward_credits_earned'] ?? 0);

        if ($redeemed > 0) {
            self::applyLedgerEntry(
                $db,
                $businessId,
                $contactId,
                'refund_redeem',
                $redeemed,
                (float) ($tx['reward_credit_discount'] ?? ($redeemed * $settings['credit_value_taka'])),
                $transactionId,
                "refund_redeem:tx:{$transactionId}",
                "Refunded ({$reason}) for #{$tx['invoice_no']}",
                $actorUserId,
                null
            );
            $db->prepare('UPDATE transactions SET reward_credits_redeemed = 0, reward_credit_discount = 0 WHERE id = :id')
                ->execute([':id' => $transactionId]);
        }

        if ($earned > 0) {
            self::applyLedgerEntry(
                $db,
                $businessId,
                $contactId,
                'reverse_earn',
                -$earned,
                round($earned * (float) $settings['credit_value_taka'], 2),
                $transactionId,
                "reverse_earn:tx:{$transactionId}",
                "Reversed ({$reason}) for #{$tx['invoice_no']}",
                $actorUserId,
                null
            );
            $db->prepare('UPDATE transactions SET reward_credits_earned = 0 WHERE id = :id')
                ->execute([':id' => $transactionId]);
        }
    }

    /**
     * Proportionally reverses earned credits on a partial or full sell return.
     * Uses returnTxId in idempotency_key so multiple partial returns NEVER collide.
     */
    public static function reverseEarnedForReturn(
        PDO $db,
        int $businessId,
        int $parentSaleId,
        int $returnTxId,
        float $returnSubtotal,
        ?int $actorUserId = null
    ): float {
        if (!self::tablesReady($db) || $parentSaleId <= 0 || $returnTxId <= 0 || $returnSubtotal <= 0) {
            return 0.0;
        }
        $stmt = $db->prepare(
            'SELECT id, contact_id, invoice_no, total_before_tax, reward_credits_earned
             FROM transactions WHERE id = :pid AND business_id = :biz LIMIT 1 FOR UPDATE'
        );
        $stmt->execute([':pid' => $parentSaleId, ':biz' => $businessId]);
        $parent = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$parent || (float) ($parent['reward_credits_earned'] ?? 0) <= 0) {
            return 0.0;
        }
        $ratio = min(1.0, $returnSubtotal / max(0.01, (float) $parent['total_before_tax']));
        $toRev = round((float) $parent['reward_credits_earned'] * $ratio, 2);
        if ($toRev < 0.01) {
            return 0.0;
        }
        $settings = self::getSettings($db, $businessId);
        $res = self::applyLedgerEntry(
            $db,
            $businessId,
            (int) $parent['contact_id'],
            'reverse_earn',
            -$toRev,
            round($toRev * (float) $settings['credit_value_taka'], 2),
            $parentSaleId,
            "reverse_earn:ret:{$returnTxId}",
            "Reversed on sell return for #{$parent['invoice_no']}",
            $actorUserId,
            null
        );
        return $res ? abs((float) $res['credits']) : 0.0;
    }

    /**
     * Refunds redeemed reward credits back to the customer wallet on a sell return
     * (when the cashier reduces the cash refund by the credit offset).
     * Decrements parent transactions.reward_credits_redeemed / reward_credit_discount
     * so repeated partial returns or later deletes NEVER double-refund credits.
     */
    public static function refundRedeemedForReturn(
        PDO $db,
        int $businessId,
        int $parentSaleId,
        int $returnTxId,
        float $offsetTaka,
        ?int $actorUserId = null
    ): array {
        if (!self::tablesReady($db) || $parentSaleId <= 0 || $returnTxId <= 0 || $offsetTaka <= 0.009) {
            return ['credits' => 0.0, 'taka' => 0.0];
        }
        $stmt = $db->prepare(
            'SELECT id, contact_id, invoice_no, reward_credits_redeemed, reward_credit_discount
             FROM transactions WHERE id = :pid AND business_id = :biz LIMIT 1 FOR UPDATE'
        );
        $stmt->execute([':pid' => $parentSaleId, ':biz' => $businessId]);
        $parent = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$parent || (int) ($parent['contact_id'] ?? 0) <= 0) {
            return ['credits' => 0.0, 'taka' => 0.0];
        }

        $remainingCred = max(0.0, (float) ($parent['reward_credits_redeemed'] ?? 0));
        $remainingDisc = max(0.0, (float) ($parent['reward_credit_discount'] ?? 0));
        if ($remainingCred <= 0.009 || $remainingDisc <= 0.009) {
            return ['credits' => 0.0, 'taka' => 0.0];
        }

        $settings   = self::getSettings($db, $businessId);
        $valPerCr   = max(0.01, (float) ($settings['credit_value_taka'] ?? 1));
        $refundTaka = round(min($offsetTaka, $remainingDisc), 2);
        $refundCred = round(min($remainingCred, $refundTaka / $valPerCr), 2);
        if ($refundCred < 0.01) {
            return ['credits' => 0.0, 'taka' => 0.0];
        }

        $res = self::applyLedgerEntry(
            $db,
            $businessId,
            (int) $parent['contact_id'],
            'refund_redeem',
            $refundCred,
            $refundTaka,
            $parentSaleId,
            "refund_redeem:ret:{$returnTxId}",
            "Restored on sell return for #{$parent['invoice_no']}",
            $actorUserId,
            null
        );
        if (!$res) {
            return ['credits' => 0.0, 'taka' => 0.0];
        }

        $newRemCred = max(0.0, round($remainingCred - $refundCred, 2));
        $newRemDisc = max(0.0, round($remainingDisc - $refundTaka, 2));
        $db->prepare(
            'UPDATE transactions
             SET reward_credits_redeemed = :rc, reward_credit_discount = :rd
             WHERE id = :pid'
        )->execute([
            ':rc'  => $newRemCred,
            ':rd'  => $newRemDisc,
            ':pid' => $parentSaleId,
        ]);

        return ['credits' => $refundCred, 'taka' => $refundTaka];
    }
}

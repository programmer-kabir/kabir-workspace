<?php
/**
 * My Cash — Atomic Wallet Balance & Reversal Accounting Service
 *
 * Sign Convention:
 * - cash / mfs / bank: balance stores available funds (+). Inflow (+), Outflow (-).
 * - credit_card: balance stores current used liability (+). Spend (+), Bill Pay (-).
 */

class AccountingService
{
    public static function lockWallet(PDO $pdo, int $walletId, int $userId): ?array
    {
        $stmt = $pdo->prepare(
            'SELECT * FROM wallets
             WHERE id = :id AND user_id = :uid AND deleted_at IS NULL
             FOR UPDATE'
        );
        $stmt->execute([':id' => $walletId, ':uid' => $userId]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    /**
     * Adjusts a regular wallet (cash/mfs/bank) by $cashDelta (positive = add, negative = deduct)
     * OR adjusts a credit_card wallet: on spend pass $cashDelta < 0 (liability increases by abs),
     * on bill pay/refund pass $cashDelta > 0 (liability decreases).
     */
    public static function applyWalletCashFlow(
        PDO $pdo,
        array $wallet,
        float $cashDelta,
        bool $enforceGuard = true
    ): float {
        $current = (float) $wallet['balance'];
        $type = $wallet['wallet_type'];

        if ($type === 'credit_card') {
            // cashDelta < 0 means spending on card -> used liability increases
            $newBalance = round($current - $cashDelta, 2);
            if ($enforceGuard && $cashDelta < 0 && $wallet['credit_limit'] !== null) {
                $limit = (float) $wallet['credit_limit'];
                if ($newBalance > $limit) {
                    throw new RuntimeException('ক্রেডিট কার্ডের লিমিট অতিক্রম করেছে');
                }
            }
            if ($newBalance < 0) {
                $newBalance = 0.00;
            }
        } else {
            $newBalance = round($current + $cashDelta, 2);
            if ($enforceGuard && $cashDelta < 0 && $newBalance < 0) {
                throw new RuntimeException("{$wallet['name']} ওয়ালেটে পর্যাপ্ত ব্যালেন্স নেই");
            }
        }

        $upd = $pdo->prepare('UPDATE wallets SET balance = :bal WHERE id = :id');
        $upd->execute([
            ':bal' => number_format($newBalance, 2, '.', ''),
            ':id' => (int) $wallet['id'],
        ]);

        return $newBalance;
    }

    /**
     * Reverses the wallet balance impact of a single transaction row.
     */
    public static function reverseTransactionEffect(PDO $pdo, int $userId, array $tx): void
    {
        $amount = (float) $tx['amount'];
        $type = $tx['tx_type'];
        $wallet = self::lockWallet($pdo, (int) $tx['wallet_id'], $userId);
        if (!$wallet) {
            throw new RuntimeException('সংশ্লিষ্ট ওয়ালেট পাওয়া যায়নি');
        }

        switch ($type) {
            case 'income':
            case 'loan_taken':
            case 'loan_repay_in':
            case 'customer_baki_in':
            case 'savings_withdraw':
            case 'deposit_refund':
                self::applyWalletCashFlow($pdo, $wallet, -$amount, false);
                break;

            case 'expense':
            case 'fee':
            case 'loan_given':
            case 'loan_repay_out':
            case 'baki_payment':
            case 'shop_advance':
            case 'emi_payment':
            case 'savings_transfer':
            case 'deposit_out':
            case 'deposit_deduction':
                self::applyWalletCashFlow($pdo, $wallet, +$amount, false);
                break;

            case 'transfer':
                if (empty($tx['to_wallet_id'])) {
                    throw new RuntimeException('ট্রান্সফারের গন্তব্য ওয়ালেট পাওয়া যায়নি');
                }
                $dest = self::lockWallet($pdo, (int) $tx['to_wallet_id'], $userId);
                if (!$dest) {
                    throw new RuntimeException('গন্তব্য ওয়ালেট পাওয়া যায়নি');
                }
                self::applyWalletCashFlow($pdo, $wallet, +$amount, false);
                self::applyWalletCashFlow($pdo, $dest, -$amount, false);
                break;

            case 'card_bill_pay':
                if (empty($tx['to_wallet_id'])) {
                    throw new RuntimeException('ক্রেডিট কার্ড ওয়ালেট পাওয়া যায়নি');
                }
                $card = self::lockWallet($pdo, (int) $tx['to_wallet_id'], $userId);
                if (!$card) {
                    throw new RuntimeException('ক্রেডিট কার্ড ওয়ালেট পাওয়া যায়নি');
                }
                // Original: source -amount, card liability -amount. Reversal: source +amount, card liability +amount
                self::applyWalletCashFlow($pdo, $wallet, +$amount, false);
                self::applyWalletCashFlow($pdo, $card, -$amount, false);
                break;

            case 'reconcile_adjust':
                $delta = ($wallet['wallet_type'] === 'credit_card') ? +$amount : -$amount;
                self::applyWalletCashFlow($pdo, $wallet, $delta, false);
                break;

            default:
                throw new RuntimeException("অসমর্থিত লেনদেনের ধরন: {$type}");
        }
    }
}

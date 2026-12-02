<?php
/**
 * My Cash — Core Loan & Shop Baki Khata Service
 *
 * Formulas:
 * - Person: (loan_given + repay_paid + payable_waived) - (loan_taken + repay_received + bad_debt_writeoff + discount_waived)
 *   > 0 => Receivable (আমি পামু), < 0 => Payable (আমার দেনা), = 0 => Cleared
 * - Shop: baki_added - (baki_paid + shop_advance + discount_waived)
 *   > 0 => Due (বাকি আছে), < 0 => Advance (অগ্রিম জমা), = 0 => Cleared
 * - Customer: customer_baki_added - (customer_baki_paid + discount_waived + bad_debt_writeoff)
 *   > 0 => Receivable (কাস্টমারের কাছে পাওনা)
 */

class LedgerService
{
    public static function getPartyBalance(PDO $pdo, int $userId, int $partyId, string $partyType): float
    {
        $stmt = $pdo->prepare(
            'SELECT
                COALESCE(SUM(CASE WHEN entry_type = "loan_given" THEN amount ELSE 0 END), 0) AS loan_given,
                COALESCE(SUM(CASE WHEN entry_type = "loan_taken" THEN amount ELSE 0 END), 0) AS loan_taken,
                COALESCE(SUM(CASE WHEN entry_type = "repay_received" THEN amount ELSE 0 END), 0) AS repay_received,
                COALESCE(SUM(CASE WHEN entry_type = "repay_paid" THEN amount ELSE 0 END), 0) AS repay_paid,
                COALESCE(SUM(CASE WHEN entry_type = "baki_added" THEN amount ELSE 0 END), 0) AS baki_added,
                COALESCE(SUM(CASE WHEN entry_type = "baki_paid" THEN amount ELSE 0 END), 0) AS baki_paid,
                COALESCE(SUM(CASE WHEN entry_type = "shop_advance" THEN amount ELSE 0 END), 0) AS shop_advance,
                COALESCE(SUM(CASE WHEN entry_type = "customer_baki_added" THEN amount ELSE 0 END), 0) AS cust_added,
                COALESCE(SUM(CASE WHEN entry_type = "customer_baki_paid" THEN amount ELSE 0 END), 0) AS cust_paid,
                COALESCE(SUM(CASE WHEN entry_type = "discount_waived" THEN amount ELSE 0 END), 0) AS disc_waived,
                COALESCE(SUM(CASE WHEN entry_type = "payable_waived" THEN amount ELSE 0 END), 0) AS pay_waived,
                COALESCE(SUM(CASE WHEN entry_type = "bad_debt_writeoff" THEN amount ELSE 0 END), 0) AS writeoff
             FROM ledger_entries
             WHERE user_id = :uid AND party_id = :pid AND deleted_at IS NULL'
        );
        $stmt->execute([':uid' => $userId, ':pid' => $partyId]);
        $r = $stmt->fetch() ?: [];

        if ($partyType === 'shop') {
            $bal = (float) ($r['baki_added'] ?? 0)
                - ((float) ($r['baki_paid'] ?? 0) + (float) ($r['shop_advance'] ?? 0) + (float) ($r['disc_waived'] ?? 0));
            return round($bal, 2);
        }

        if ($partyType === 'customer') {
            $bal = (float) ($r['cust_added'] ?? 0)
                - ((float) ($r['cust_paid'] ?? 0) + (float) ($r['disc_waived'] ?? 0) + (float) ($r['writeoff'] ?? 0));
            return round($bal, 2);
        }

        $bal = ((float) ($r['loan_given'] ?? 0) + (float) ($r['repay_paid'] ?? 0) + (float) ($r['pay_waived'] ?? 0))
            - ((float) ($r['loan_taken'] ?? 0) + (float) ($r['repay_received'] ?? 0) + (float) ($r['writeoff'] ?? 0) + (float) ($r['disc_waived'] ?? 0));
        return round($bal, 2);
    }

    public static function getSummaryTotals(PDO $pdo, int $userId): array
    {
        $sql = 'SELECT p.id, p.party_type,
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
                COALESCE(SUM(CASE WHEN l.entry_type = "bad_debt_writeoff" THEN l.amount ELSE 0 END), 0) AS writeoff
            FROM parties p
            LEFT JOIN ledger_entries l ON l.party_id = p.id AND l.deleted_at IS NULL
            WHERE p.user_id = :uid AND p.deleted_at IS NULL
            GROUP BY p.id, p.party_type';

        $stmt = $pdo->prepare($sql);
        $stmt->execute([':uid' => $userId]);

        $loanReceivable = 0.0;
        $loanPayable = 0.0;
        $shopBaki = 0.0;
        $shopAdvance = 0.0;
        $customerDue = 0.0;

        foreach ($stmt->fetchAll() as $r) {
            if ($r['party_type'] === 'shop') {
                $bal = round((float) $r['baki_added'] - ((float) $r['baki_paid'] + (float) $r['shop_advance'] + (float) $r['disc_waived']), 2);
                if ($bal > 0) {
                    $shopBaki += $bal;
                } elseif ($bal < 0) {
                    $shopAdvance += abs($bal);
                }
            } elseif ($r['party_type'] === 'customer') {
                $bal = round((float) $r['cust_added'] - ((float) $r['cust_paid'] + (float) $r['disc_waived'] + (float) $r['writeoff']), 2);
                if ($bal > 0) {
                    $customerDue += $bal;
                }
            } else {
                $bal = round(
                    ((float) $r['loan_given'] + (float) $r['repay_paid'] + (float) $r['pay_waived'])
                    - ((float) $r['loan_taken'] + (float) $r['repay_received'] + (float) $r['writeoff'] + (float) $r['disc_waived']),
                    2
                );
                if ($bal > 0) {
                    $loanReceivable += $bal;
                } elseif ($bal < 0) {
                    $loanPayable += abs($bal);
                }
            }
        }

        return [
            'loan_receivable' => round($loanReceivable, 2),
            'loan_payable' => round($loanPayable, 2),
            'shop_baki' => round($shopBaki, 2),
            'shop_advance' => round($shopAdvance, 2),
            'customer_due' => round($customerDue, 2),
        ];
    }

    public static function findLedgerByIdempotency(PDO $pdo, int $userId, ?string $key): ?array
    {
        if ($key === null || $key === '') {
            return null;
        }
        $stmt = $pdo->prepare(
            'SELECT * FROM ledger_entries WHERE user_id = :uid AND idempotency_key = :key LIMIT 1'
        );
        $stmt->execute([':uid' => $userId, ':key' => $key]);
        $row = $stmt->fetch();
        return $row ?: null;
    }
}

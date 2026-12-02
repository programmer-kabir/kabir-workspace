<?php
/**
 * My Cash — Bank / NGO / Installment EMI Loan Controller
 */

require_once dirname(__DIR__) . '/services/AccountingService.php';
require_once dirname(__DIR__) . '/services/AuditService.php';

class EmiController
{
    public static function index(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare(
            'SELECT * FROM emi_loans
             WHERE user_id = :uid AND deleted_at IS NULL
             ORDER BY FIELD(status, "active", "completed"), next_due_date ASC'
        );
        $stmt->execute([':uid' => $userId]);

        $loans = [];
        $totalRemaining = 0.0;
        foreach ($stmt->fetchAll() as $row) {
            $remainingPayable = max(0, round((float) $row['total_payable'] - (float) $row['paid_amount'], 2));
            if ($row['status'] === 'active') {
                $totalRemaining += $remainingPayable;
            }
            $loans[] = [
                'id' => (int) $row['id'],
                'title' => $row['title'],
                'lender_name' => $row['lender_name'],
                'principal_amount' => (float) $row['principal_amount'],
                'total_payable' => (float) $row['total_payable'],
                'paid_amount' => (float) $row['paid_amount'],
                'remaining_payable' => $remainingPayable,
                'installment_amount' => (float) $row['installment_amount'],
                'total_installments' => (int) $row['total_installments'],
                'paid_installments' => (int) $row['paid_installments'],
                'next_due_date' => $row['next_due_date'],
                'status' => $row['status'],
            ];
        }

        Response::success('EMI / কিস্তি লোন তালিকা', [
            'emi_loans' => $loans,
            'total_remaining_payable' => round($totalRemaining, 2),
        ]);
    }

    public static function store(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];

        $title = trim((string) ($body['title'] ?? ''));
        $lender = trim((string) ($body['lender_name'] ?? ''));
        $principal = round((float) ($body['principal_amount'] ?? 0), 2);
        $totalPayable = round((float) ($body['total_payable'] ?? $principal), 2);
        $instAmount = round((float) ($body['installment_amount'] ?? 0), 2);
        $totalInst = (int) ($body['total_installments'] ?? 1);
        $nextDue = trim((string) ($body['next_due_date'] ?? date('Y-m-d')));

        if (mb_strlen($title) < 2 || mb_strlen($lender) < 2 || $totalPayable <= 0 || $instAmount <= 0 || $totalInst < 1) {
            Response::error('কিস্তি লোনের সঠিক নাম, প্রতিষ্ঠান, মোট টাকা ও কিস্তি সংখ্যা দিন', null, 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO emi_loans
             (user_id, title, lender_name, principal_amount, total_payable, installment_amount, total_installments, next_due_date)
             VALUES (:uid, :title, :lender, :principal, :total_pay, :inst_amt, :total_inst, :due)'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':title' => $title,
            ':lender' => $lender,
            ':principal' => number_format($principal > 0 ? $principal : $totalPayable, 2, '.', ''),
            ':total_pay' => number_format($totalPayable, 2, '.', ''),
            ':inst_amt' => number_format($instAmount, 2, '.', ''),
            ':total_inst' => $totalInst,
            ':due' => date('Y-m-d', strtotime($nextDue) ?: time()),
        ]);

        $id = (int) $pdo->lastInsertId();
        Response::success('নতুন EMI / কিস্তি লোন যুক্ত হয়েছে', ['id' => $id], 201);
    }

    public static function pay(PDO $pdo, array $user, int $emiId): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('কিস্তি আগেই পরিশোধ হয়েছে', ['transaction_id' => (int) $existingDup['id']]);
        }

        $walletId = (int) ($body['wallet_id'] ?? 0);
        if ($walletId <= 0) {
            Response::error('ওয়ালেট নির্বাচন করুন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT * FROM emi_loans WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $stmt->execute([':id' => $emiId, ':uid' => $userId]);
            $emi = $stmt->fetch();

            if (!$emi) {
                $pdo->rollBack();
                Response::error('EMI লোন পাওয়া যায়নি', null, 404);
            }
            if ($emi['status'] === 'completed') {
                throw new RuntimeException('এই EMI লোন ইতিমধ্যে সম্পূর্ণ পরিশোধ হয়েছে');
            }

            $remaining = round((float) $emi['total_payable'] - (float) $emi['paid_amount'], 2);
            $amount = isset($body['amount']) && (float) $body['amount'] > 0
                ? round((float) $body['amount'], 2)
                : min($remaining, (float) $emi['installment_amount']);

            if ($amount <= 0) {
                throw new RuntimeException('পরিশোধযোগ্য পরিমাণ ০-এর বেশি হতে হবে');
            }

            $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
            if (!$wallet) {
                throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
            }
            AccountingService::applyWalletCashFlow($pdo, $wallet, -$amount, true);

            $txDate = date('Y-m-d H:i:s');
            $txStmt = $pdo->prepare(
                'INSERT INTO transactions
                 (user_id, idempotency_key, tx_type, amount, wallet_id, reference_type, reference_id, note, tx_date)
                 VALUES
                 (:uid, :idem, "emi_payment", :amount, :wid, "emi_loan", :ref_id, :note, :tx_date)'
            );
            $txStmt->execute([
                ':uid' => $userId,
                ':idem' => $idempotencyKey,
                ':amount' => number_format($amount, 2, '.', ''),
                ':wid' => $walletId,
                ':ref_id' => $emiId,
                ':note' => "EMI কিস্তি: {$emi['title']} ({$emi['lender_name']})",
                ':tx_date' => $txDate,
            ]);
            $txId = (int) $pdo->lastInsertId();

            $newPaidAmount = round((float) $emi['paid_amount'] + $amount, 2);
            $newPaidInst = (int) $emi['paid_installments'] + 1;
            $newStatus = ($newPaidAmount >= (float) $emi['total_payable'] - 0.01) ? 'completed' : 'active';
            $nextDue = date('Y-m-d', strtotime($emi['next_due_date'] . ' +1 month'));

            $upd = $pdo->prepare(
                'UPDATE emi_loans
                 SET paid_amount = :pamt, paid_installments = :pinst, next_due_date = :ndue, status = :status
                 WHERE id = :id'
            );
            $upd->execute([
                ':pamt' => number_format($newPaidAmount, 2, '.', ''),
                ':pinst' => $newPaidInst,
                ':ndue' => $nextDue,
                ':status' => $newStatus,
                ':id' => $emiId,
            ]);

            AuditService::log($pdo, $userId, 'emi_loans', $emiId, 'update', $emi, [
                'paid_amount' => $newPaidAmount,
                'paid_installments' => $newPaidInst,
                'status' => $newStatus,
                'transaction_id' => $txId,
            ]);

            $pdo->commit();
            Response::success('EMI কিস্তি পরিশোধ সফল হয়েছে', [
                'transaction_id' => $txId,
                'paid_amount' => $newPaidAmount,
                'remaining_payable' => max(0, round((float) $emi['total_payable'] - $newPaidAmount, 2)),
                'status' => $newStatus,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function destroy(PDO $pdo, array $user, int $emiId): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare('UPDATE emi_loans SET deleted_at = NOW() WHERE id = :id AND user_id = :uid AND deleted_at IS NULL');
        $stmt->execute([':id' => $emiId, ':uid' => $userId]);
        if ($stmt->rowCount() === 0) {
            Response::error('EMI লোন পাওয়া যায়নি', null, 404);
        }
        Response::success('EMI লোন মুছে ফেলা হয়েছে');
    }
}

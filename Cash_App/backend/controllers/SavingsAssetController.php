<?php
/**
 * My Cash — Savings Goals, DPS/FDR, Refundable Security Deposits & Assets Controller
 */

require_once dirname(__DIR__) . '/services/AccountingService.php';
require_once dirname(__DIR__) . '/services/AuditService.php';

class SavingsAssetController
{
    public static function indexSavings(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare(
            'SELECT * FROM savings_goals
             WHERE user_id = :uid AND deleted_at IS NULL
             ORDER BY FIELD(status, "active", "completed", "broken"), id DESC'
        );
        $stmt->execute([':uid' => $userId]);

        $goals = [];
        $totalSaved = 0.0;
        foreach ($stmt->fetchAll() as $r) {
            $cur = (float) $r['current_amount'];
            $target = (float) $r['target_amount'];
            if ($r['status'] !== 'broken') {
                $totalSaved += $cur;
            }
            $goals[] = [
                'id' => (int) $r['id'],
                'title' => $r['title'],
                'goal_type' => $r['goal_type'],
                'target_amount' => $target,
                'current_amount' => $cur,
                'progress_percent' => $target > 0 ? min(100, round(($cur / $target) * 100, 1)) : 0,
                'monthly_installment' => $r['monthly_installment'] !== null ? (float) $r['monthly_installment'] : null,
                'interest_rate' => $r['interest_rate'] !== null ? (float) $r['interest_rate'] : null,
                'maturity_date' => $r['maturity_date'],
                'status' => $r['status'],
                'created_at' => $r['created_at'],
            ];
        }

        Response::success('সঞ্চয় ও DPS/FDR তালিকা', [
            'savings_goals' => $goals,
            'total_saved' => round($totalSaved, 2),
        ]);
    }

    public static function storeSaving(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];

        $title = trim((string) ($body['title'] ?? ''));
        $goalType = in_array($body['goal_type'] ?? 'goal', ['goal', 'dps', 'fdr', 'emergency'], true)
            ? (string) $body['goal_type']
            : 'goal';
        $target = round((float) ($body['target_amount'] ?? 0), 2);
        $monthly = isset($body['monthly_installment']) && $body['monthly_installment'] !== ''
            ? round((float) $body['monthly_installment'], 2)
            : null;
        $rate = isset($body['interest_rate']) && $body['interest_rate'] !== ''
            ? round((float) $body['interest_rate'], 2)
            : null;
        $maturity = !empty($body['maturity_date']) ? trim((string) $body['maturity_date']) : null;

        if (mb_strlen($title) < 2 || $target <= 0) {
            Response::error('সঞ্চয়ের নাম এবং ০-এর বেশি লক্ষ্যমাত্রা দিন', null, 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO savings_goals (user_id, title, goal_type, target_amount, monthly_installment, interest_rate, maturity_date)
             VALUES (:uid, :title, :gtype, :target, :monthly, :rate, :mat)'
        );
        $stmt->execute([
            ':uid' => $userId,
            ':title' => $title,
            ':gtype' => $goalType,
            ':target' => number_format($target, 2, '.', ''),
            ':monthly' => $monthly !== null ? number_format($monthly, 2, '.', '') : null,
            ':rate' => $rate !== null ? number_format($rate, 2, '.', '') : null,
            ':mat' => $maturity ?: null,
        ]);

        Response::success('নতুন সঞ্চয় লক্ষ্য/DPS যুক্ত হয়েছে', ['id' => (int) $pdo->lastInsertId()], 201);
    }

    public static function depositSaving(PDO $pdo, array $user, int $goalId): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('জমা আগেই সংরক্ষিত হয়েছে', ['transaction_id' => (int) $existingDup['id']]);
        }

        $walletId = (int) ($body['wallet_id'] ?? 0);
        $amount = round((float) ($body['amount'] ?? 0), 2);
        if ($walletId <= 0 || $amount <= 0) {
            Response::error('ওয়ালেট এবং ০-এর বেশি টাকার পরিমাণ দিন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT * FROM savings_goals WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $stmt->execute([':id' => $goalId, ':uid' => $userId]);
            $goal = $stmt->fetch();
            if (!$goal) {
                $pdo->rollBack();
                Response::error('সঞ্চয় লক্ষ্য পাওয়া যায়নি', null, 404);
            }

            $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
            if (!$wallet || $wallet['wallet_type'] === 'credit_card') {
                throw new RuntimeException('সঞ্চয়ে জমার জন্য নগদ, MFS বা ব্যাংক ওয়ালেট নির্বাচন করুন');
            }
            AccountingService::applyWalletCashFlow($pdo, $wallet, -$amount, true);

            $txStmt = $pdo->prepare(
                'INSERT INTO transactions
                 (user_id, idempotency_key, tx_type, amount, wallet_id, reference_type, reference_id, note, tx_date)
                 VALUES
                 (:uid, :idem, "savings_transfer", :amt, :wid, "savings_goal", :ref_id, :note, :tx_date)'
            );
            $txStmt->execute([
                ':uid' => $userId,
                ':idem' => $idempotencyKey,
                ':amt' => number_format($amount, 2, '.', ''),
                ':wid' => $walletId,
                ':ref_id' => $goalId,
                ':note' => "সঞ্চয় জমা: {$goal['title']}",
                ':tx_date' => date('Y-m-d H:i:s'),
            ]);
            $txId = (int) $pdo->lastInsertId();

            $newCurrent = round((float) $goal['current_amount'] + $amount, 2);
            $newStatus = ($newCurrent >= (float) $goal['target_amount']) ? 'completed' : 'active';
            $upd = $pdo->prepare('UPDATE savings_goals SET current_amount = :cur, status = :status WHERE id = :id');
            $upd->execute([
                ':cur' => number_format($newCurrent, 2, '.', ''),
                ':status' => $newStatus,
                ':id' => $goalId,
            ]);

            AuditService::log($pdo, $userId, 'savings_goals', $goalId, 'update', $goal, [
                'current_amount' => $newCurrent,
                'status' => $newStatus,
                'transaction_id' => $txId,
            ]);

            $pdo->commit();
            Response::success('সঞ্চয়ে টাকা জমা হয়েছে', [
                'transaction_id' => $txId,
                'current_amount' => $newCurrent,
                'status' => $newStatus,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function withdrawSaving(PDO $pdo, array $user, int $goalId): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('উত্তোলন আগেই সংরক্ষিত হয়েছে', ['transaction_id' => (int) $existingDup['id']]);
        }

        $walletId = (int) ($body['wallet_id'] ?? 0);
        $amount = round((float) ($body['amount'] ?? 0), 2);
        $breakGoal = (bool) ($body['break_goal'] ?? false);

        if ($walletId <= 0 || $amount <= 0) {
            Response::error('ওয়ালেট এবং ০-এর বেশি টাকার পরিমাণ দিন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT * FROM savings_goals WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $stmt->execute([':id' => $goalId, ':uid' => $userId]);
            $goal = $stmt->fetch();
            if (!$goal) {
                $pdo->rollBack();
                Response::error('সঞ্চয় লক্ষ্য পাওয়া যায়নি', null, 404);
            }

            $current = (float) $goal['current_amount'];
            if ($amount > $current) {
                throw new RuntimeException("সঞ্চয়ে পর্যাপ্ত জমা নেই (বর্তমান জমা: ৳{$current})");
            }

            $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
            if (!$wallet || $wallet['wallet_type'] === 'credit_card') {
                throw new RuntimeException('উত্তোলনের জন্য নগদ, MFS বা ব্যাংক ওয়ালেট নির্বাচন করুন');
            }
            AccountingService::applyWalletCashFlow($pdo, $wallet, +$amount, true);

            $txStmt = $pdo->prepare(
                'INSERT INTO transactions
                 (user_id, idempotency_key, tx_type, amount, wallet_id, reference_type, reference_id, note, tx_date)
                 VALUES
                 (:uid, :idem, "savings_withdraw", :amt, :wid, "savings_goal", :ref_id, :note, :tx_date)'
            );
            $txStmt->execute([
                ':uid' => $userId,
                ':idem' => $idempotencyKey,
                ':amt' => number_format($amount, 2, '.', ''),
                ':wid' => $walletId,
                ':ref_id' => $goalId,
                ':note' => "সঞ্চয় উত্তোলন: {$goal['title']}",
                ':tx_date' => date('Y-m-d H:i:s'),
            ]);
            $txId = (int) $pdo->lastInsertId();

            $newCurrent = round($current - $amount, 2);
            $newStatus = $breakGoal ? 'broken' : ($newCurrent >= (float) $goal['target_amount'] ? 'completed' : 'active');
            $upd = $pdo->prepare('UPDATE savings_goals SET current_amount = :cur, status = :status WHERE id = :id');
            $upd->execute([
                ':cur' => number_format($newCurrent, 2, '.', ''),
                ':status' => $newStatus,
                ':id' => $goalId,
            ]);

            AuditService::log($pdo, $userId, 'savings_goals', $goalId, 'update', $goal, [
                'current_amount' => $newCurrent,
                'status' => $newStatus,
                'transaction_id' => $txId,
            ]);

            $pdo->commit();
            Response::success('সঞ্চয় থেকে টাকা ওয়ালেটে আনা হয়েছে', [
                'transaction_id' => $txId,
                'current_amount' => $newCurrent,
                'status' => $newStatus,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function destroySaving(PDO $pdo, array $user, int $goalId): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare('UPDATE savings_goals SET deleted_at = NOW() WHERE id = :id AND user_id = :uid AND deleted_at IS NULL');
        $stmt->execute([':id' => $goalId, ':uid' => $userId]);
        if ($stmt->rowCount() === 0) {
            Response::error('সঞ্চয় লক্ষ্য পাওয়া যায়নি', null, 404);
        }
        Response::success('সঞ্চয় লক্ষ্য মুছে ফেলা হয়েছে');
    }

    public static function indexAssets(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare(
            'SELECT * FROM deposits_assets
             WHERE user_id = :uid AND deleted_at IS NULL
             ORDER BY FIELD(status, "active", "refunded", "sold"), acquired_date DESC, id DESC'
        );
        $stmt->execute([':uid' => $userId]);

        $items = [];
        $depositsTotal = 0.0;
        $assetsTotal = 0.0;

        foreach ($stmt->fetchAll() as $r) {
            $curVal = (float) $r['current_value'];
            if ($r['status'] === 'active') {
                if ($r['asset_type'] === 'security_deposit') {
                    $depositsTotal += $curVal;
                } else {
                    $assetsTotal += $curVal;
                }
            }
            $items[] = [
                'id' => (int) $r['id'],
                'asset_type' => $r['asset_type'],
                'title' => $r['title'],
                'holder_name' => $r['holder_name'],
                'invested_amount' => (float) $r['invested_amount'],
                'current_value' => $curVal,
                'refunded_amount' => (float) $r['refunded_amount'],
                'deducted_amount' => (float) $r['deducted_amount'],
                'status' => $r['status'],
                'acquired_date' => $r['acquired_date'],
                'note' => $r['note'],
            ];
        }

        Response::success('জামানত ও সম্পদের তালিকা', [
            'assets' => $items,
            'summary' => [
                'active_deposits' => round($depositsTotal, 2),
                'active_investments_assets' => round($assetsTotal, 2),
            ],
        ]);
    }

    public static function storeAsset(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('এন্ট্রি আগেই সংরক্ষিত হয়েছে', ['transaction_id' => (int) $existingDup['id']]);
        }

        $assetType = in_array($body['asset_type'] ?? 'security_deposit', ['security_deposit', 'investment', 'gold_property', 'equipment'], true)
            ? (string) $body['asset_type']
            : 'security_deposit';
        $title = trim((string) ($body['title'] ?? ''));
        $holder = isset($body['holder_name']) ? trim((string) $body['holder_name']) : null;
        $invested = round((float) ($body['invested_amount'] ?? 0), 2);
        $current = isset($body['current_value']) && $body['current_value'] !== ''
            ? round((float) $body['current_value'], 2)
            : $invested;
        $acquired = !empty($body['acquired_date']) ? trim((string) $body['acquired_date']) : date('Y-m-d');
        $note = isset($body['note']) ? trim((string) $body['note']) : null;
        $deductWalletId = !empty($body['deduct_wallet_id']) ? (int) $body['deduct_wallet_id'] : null;

        if (mb_strlen($title) < 2 || $invested <= 0) {
            Response::error('জামানত/সম্পদের নাম এবং ০-এর বেশি টাকার পরিমাণ দিন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO deposits_assets (user_id, asset_type, title, holder_name, invested_amount, current_value, acquired_date, note)
                 VALUES (:uid, :atype, :title, :holder, :inv, :cur, :adate, :note)'
            );
            $stmt->execute([
                ':uid' => $userId,
                ':atype' => $assetType,
                ':title' => $title,
                ':holder' => $holder ?: null,
                ':inv' => number_format($invested, 2, '.', ''),
                ':cur' => number_format($current, 2, '.', ''),
                ':adate' => date('Y-m-d', strtotime($acquired) ?: time()),
                ':note' => $note ?: null,
            ]);
            $assetId = (int) $pdo->lastInsertId();

            if ($deductWalletId) {
                $wallet = AccountingService::lockWallet($pdo, $deductWalletId, $userId);
                if (!$wallet) {
                    throw new RuntimeException('ওয়ালেট পাওয়া যায়নি');
                }
                AccountingService::applyWalletCashFlow($pdo, $wallet, -$invested, true);

                $txStmt = $pdo->prepare(
                    'INSERT INTO transactions
                     (user_id, idempotency_key, tx_type, amount, wallet_id, reference_type, reference_id, note, tx_date)
                     VALUES
                     (:uid, :idem, "deposit_out", :amt, :wid, "deposit_asset", :ref_id, :note, :tx_date)'
                );
                $txStmt->execute([
                    ':uid' => $userId,
                    ':idem' => $idempotencyKey,
                    ':amt' => number_format($invested, 2, '.', ''),
                    ':wid' => $deductWalletId,
                    ':ref_id' => $assetId,
                    ':note' => "জামানত/সম্পদ: {$title}",
                    ':tx_date' => date('Y-m-d H:i:s'),
                ]);
            }

            AuditService::log($pdo, $userId, 'deposits_assets', $assetId, 'create', null, [
                'asset_type' => $assetType,
                'title' => $title,
                'invested_amount' => $invested,
            ]);

            $pdo->commit();
            Response::success('জামানত / সম্পদ যুক্ত হয়েছে', ['id' => $assetId], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function updateAsset(PDO $pdo, array $user, int $assetId): never
    {
        $userId = (int) $user['id'];
        $body = Response::getJsonBody();
        $stmt = $pdo->prepare('SELECT * FROM deposits_assets WHERE id = :id AND user_id = :uid AND deleted_at IS NULL LIMIT 1');
        $stmt->execute([':id' => $assetId, ':uid' => $userId]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::error('তথ্য পাওয়া যায়নি', null, 404);
        }

        $currentValue = isset($body['current_value']) ? round(max(0, (float) $body['current_value']), 2) : (float) $existing['current_value'];
        $note = array_key_exists('note', $body) ? trim((string) $body['note']) : $existing['note'];

        $upd = $pdo->prepare('UPDATE deposits_assets SET current_value = :cur, note = :note WHERE id = :id AND user_id = :uid');
        $upd->execute([
            ':cur' => number_format($currentValue, 2, '.', ''),
            ':note' => $note ?: null,
            ':id' => $assetId,
            ':uid' => $userId,
        ]);

        AuditService::log($pdo, $userId, 'deposits_assets', $assetId, 'update', $existing, ['current_value' => $currentValue]);
        Response::success('সম্পদের মূল্য আপডেট হয়েছে');
    }

    public static function refundAsset(PDO $pdo, array $user, int $assetId): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];
        $idempotencyKey = AuditService::extractIdempotencyKey($body);

        $existingDup = AuditService::findTransactionByIdempotency($pdo, $userId, $idempotencyKey);
        if ($existingDup) {
            Response::success('রিফান্ড আগেই সংরক্ষিত হয়েছে', ['transaction_id' => (int) $existingDup['id']]);
        }

        $refundAmount = round(max(0, (float) ($body['refund_amount'] ?? 0)), 2);
        $deductionAmount = round(max(0, (float) ($body['deduction_amount'] ?? 0)), 2);
        $walletId = !empty($body['wallet_id']) ? (int) $body['wallet_id'] : null;
        $note = trim((string) ($body['note'] ?? 'জামানত/সম্পদ রিফান্ড'));
        $closeAsset = array_key_exists('close_asset', $body) ? (bool) $body['close_asset'] : true;

        if ($refundAmount <= 0 && $deductionAmount <= 0) {
            Response::error('ফেরত অথবা কর্তনের টাকার পরিমাণ দিন', null, 422);
        }
        if ($refundAmount > 0 && !$walletId) {
            Response::error('ফেরত টাকা কোন ওয়ালেটে ঢুকবে তা নির্বাচন করুন', null, 422);
        }

        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare(
                'SELECT * FROM deposits_assets WHERE id = :id AND user_id = :uid AND deleted_at IS NULL FOR UPDATE'
            );
            $stmt->execute([':id' => $assetId, ':uid' => $userId]);
            $asset = $stmt->fetch();
            if (!$asset) {
                $pdo->rollBack();
                Response::error('জামানত বা সম্পদ পাওয়া যায়নি', null, 404);
            }

            $wallet = null;
            if ($walletId) {
                $wallet = AccountingService::lockWallet($pdo, $walletId, $userId);
                if (!$wallet || $wallet['wallet_type'] === 'credit_card') {
                    throw new RuntimeException('সঠিক ওয়ালেট নির্বাচন করুন');
                }
            }

            $groupId = 'dep_' . bin2hex(random_bytes(8));
            $primaryTxId = null;

            if ($refundAmount > 0) {
                AccountingService::applyWalletCashFlow($pdo, $wallet, +$refundAmount, true);
                $txStmt = $pdo->prepare(
                    'INSERT INTO transactions
                     (user_id, idempotency_key, tx_type, amount, wallet_id, reference_type, reference_id, note, tx_date, split_group_id)
                     VALUES
                     (:uid, :idem, "deposit_refund", :amt, :wid, "deposit_asset", :ref_id, :note, :tx_date, :gid)'
                );
                $txStmt->execute([
                    ':uid' => $userId,
                    ':idem' => $idempotencyKey,
                    ':amt' => number_format($refundAmount, 2, '.', ''),
                    ':wid' => $walletId,
                    ':ref_id' => $assetId,
                    ':note' => "{$asset['title']} ফেরত — {$note}",
                    ':tx_date' => date('Y-m-d H:i:s'),
                    ':gid' => $groupId,
                ]);
                $primaryTxId = (int) $pdo->lastInsertId();
            }

            if ($deductionAmount > 0) {
                // Deduction is an expense out of the deposit (does NOT touch wallet balance again!)
                $dedWalletId = $walletId ?: (int) $pdo->query("SELECT id FROM wallets WHERE user_id = {$userId} AND deleted_at IS NULL ORDER BY id ASC LIMIT 1")->fetchColumn();
                $dedStmt = $pdo->prepare(
                    'INSERT INTO transactions
                     (user_id, idempotency_key, tx_type, amount, wallet_id, category_id, reference_type, reference_id, note, tx_date, split_group_id)
                     VALUES
                     (:uid, :idem, "deposit_deduction", :amt, :wid, 10, "deposit_asset", :ref_id, :note, :tx_date, :gid)'
                );
                $dedStmt->execute([
                    ':uid' => $userId,
                    ':idem' => $primaryTxId === null ? $idempotencyKey : null,
                    ':amt' => number_format($deductionAmount, 2, '.', ''),
                    ':wid' => $dedWalletId,
                    ':ref_id' => $assetId,
                    ':note' => "{$asset['title']} থেকে কর্তন (মেরামত/খরচ) — {$note}",
                    ':tx_date' => date('Y-m-d H:i:s'),
                    ':gid' => $groupId,
                ]);
                if ($primaryTxId === null) {
                    $primaryTxId = (int) $pdo->lastInsertId();
                }
            }

            $newRefunded = round((float) $asset['refunded_amount'] + $refundAmount, 2);
            $newDeducted = round((float) $asset['deducted_amount'] + $deductionAmount, 2);
            $remainingValue = max(0, round((float) $asset['current_value'] - ($refundAmount + $deductionAmount), 2));
            $newStatus = ($closeAsset || $remainingValue == 0.0)
                ? ($asset['asset_type'] === 'security_deposit' ? 'refunded' : 'sold')
                : 'active';
            if ($newStatus !== 'active') {
                $remainingValue = 0.00;
            }

            $upd = $pdo->prepare(
                'UPDATE deposits_assets
                 SET refunded_amount = :ref, deducted_amount = :ded, current_value = :cur, status = :status
                 WHERE id = :id'
            );
            $upd->execute([
                ':ref' => number_format($newRefunded, 2, '.', ''),
                ':ded' => number_format($newDeducted, 2, '.', ''),
                ':cur' => number_format($remainingValue, 2, '.', ''),
                ':status' => $newStatus,
                ':id' => $assetId,
            ]);

            AuditService::log($pdo, $userId, 'deposits_assets', $assetId, 'update', $asset, [
                'refunded_amount' => $newRefunded,
                'deducted_amount' => $newDeducted,
                'status' => $newStatus,
            ]);

            $pdo->commit();
            Response::success('জামানত/সম্পদ নিষ্পত্তি সফল হয়েছে', [
                'transaction_id' => $primaryTxId,
                'refunded_amount' => $newRefunded,
                'deducted_amount' => $newDeducted,
                'current_value' => $remainingValue,
                'status' => $newStatus,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            Response::error($e->getMessage(), null, 422);
        }
    }

    public static function destroyAsset(PDO $pdo, array $user, int $assetId): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare('UPDATE deposits_assets SET deleted_at = NOW() WHERE id = :id AND user_id = :uid AND deleted_at IS NULL');
        $stmt->execute([':id' => $assetId, ':uid' => $userId]);
        if ($stmt->rowCount() === 0) {
            Response::error('জামানত বা সম্পদ পাওয়া যায়নি', null, 404);
        }
        Response::success('মুছে ফেলা হয়েছে');
    }
}

<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    // Active account dropdowns are needed by sales/purchase/expense/POS forms; full list uses account.view
    $isMinimal = isset($_GET['active_only']) && $_GET['active_only'] === '1';
    if (!$isMinimal) {
        PermissionMiddleware::requireAnyPermission($authUser, ['account.view', 'account.manage']);
    }

    $where = 'pa.business_id = :biz';
    $params = [':biz' => $businessId];
    if ($isMinimal) {
        $where .= ' AND pa.is_closed = 0';
    } elseif (isset($_GET['status']) && $_GET['status'] === 'active') {
        $where .= ' AND pa.is_closed = 0';
    } elseif (isset($_GET['status']) && $_GET['status'] === 'closed') {
        $where .= ' AND pa.is_closed = 1';
    }

    $stmt = $pdo->prepare(
        "SELECT pa.*, aty.name AS account_type_name, pty.name AS parent_account_type_name,
                u.first_name AS created_by_name,
                COALESCE((
                    SELECT SUM(CASE WHEN atx.type = 'credit' THEN atx.amount ELSE -atx.amount END)
                    FROM account_transactions atx
                    WHERE atx.business_id = pa.business_id AND atx.account_id = pa.id
                ), 0) AS balance
         FROM payment_accounts pa
         LEFT JOIN account_types aty ON aty.id = pa.account_type_id AND aty.business_id = pa.business_id
         LEFT JOIN account_types pty ON pty.id = aty.parent_account_type_id AND pty.business_id = pa.business_id
         LEFT JOIN users u ON u.id = pa.created_by
         WHERE {$where}
         ORDER BY pa.is_closed ASC, pa.name ASC"
    );
    $stmt->execute($params);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    foreach ($rows as &$r) {
        $r['balance'] = round((float) $r['balance'], 2);
        $r['opening_balance'] = round((float) $r['opening_balance'], 2);
        $r['is_closed'] = (int) $r['is_closed'];
        $r['account_details'] = is_string($r['account_details_json'] ?? null)
            ? (json_decode($r['account_details_json'], true) ?? [])
            : [];
        if ($isMinimal) {
            $r = [
                'id'              => (int) $r['id'],
                'name'            => (string) $r['name'],
                'account_number'  => (string) ($r['account_number'] ?? ''),
                'account_type_id' => $r['account_type_id'] ? (int) $r['account_type_id'] : null,
            ];
        }
    }
    unset($r);

    Response::json(['accounts' => $rows]);
}

PermissionMiddleware::requirePermission($authUser, 'account.manage');
$input = Response::requestJson();

$normalizeDetails = static function ($raw): string {
    if (!is_array($raw)) {
        return '[]';
    }
    $clean = [];
    foreach ($raw as $item) {
        if (!is_array($item)) {
            continue;
        }
        $label = trim((string) ($item['label'] ?? ''));
        $value = trim((string) ($item['value'] ?? ''));
        if ($label !== '' || $value !== '') {
            $clean[] = [
                'label' => mb_substr($label, 0, 100),
                'value' => mb_substr($value, 0, 200),
            ];
        }
        if (count($clean) >= 6) {
            break;
        }
    }
    return json_encode($clean, JSON_UNESCAPED_UNICODE) ?: '[]';
};

if ($method === 'POST') {
    $action = strtolower(trim((string) ($input['action'] ?? 'create')));

    if ($action === 'deposit') {
        $accountId = (int) ($input['account_id'] ?? 0);
        $amount    = round((float) ($input['amount'] ?? 0), 2);
        $opDate    = BusinessRules::normalizeDateTime((string) ($input['operation_date'] ?? ''));
        $note      = trim((string) ($input['note'] ?? 'Deposit'));
        $fromId    = !empty($input['from_account_id']) ? (int) $input['from_account_id'] : 0;

        if ($accountId <= 0 || $amount <= 0) {
            Response::error('Valid account and positive amount are required.', 422);
        }
        if ($fromId > 0 && $fromId === $accountId) {
            Response::error('Source and destination accounts cannot be the same.', 422);
        }

        if (CashLedgerService::tablesReady($pdo)) {
            try {
                Database::transaction(function (PDO $db) use ($businessId, $accountId, $fromId, $amount, $opDate, $note, $authUser): void {
                    if ($fromId > 0) {
                        CashLedgerService::recordTransfer($db, $businessId, $fromId, $accountId, $amount, $opDate, $note !== '' ? $note : 'Deposit', (int) $authUser['id'], null, 'pending');
                    } else {
                        CashLedgerService::recordEntry($db, $businessId, [
                            'direction'    => 'in',
                            'category'     => 'deposit',
                            'account_id'   => $accountId,
                            'amount'       => $amount,
                            'entry_date'   => $opDate,
                            'note'         => $note !== '' ? $note : 'Deposit',
                            'created_by'   => (int) $authUser['id'],
                            'force_status' => 'pending',
                        ]);
                    }
                });
            } catch (RuntimeException $e) {
                Response::error($e->getMessage(), 422);
            }
            Response::json(['message' => 'Deposit submitted to Cashbook Approval Queue. Balance updates after approval.', 'approval_status' => 'pending'], 201);
        }

        Database::transaction(function (PDO $db) use ($businessId, $accountId, $fromId, $amount, $opDate, $note, $authUser): void {
            AccountService::validateAccountId($db, $businessId, $accountId, false);
            if ($fromId > 0) {
                AccountService::validateAccountId($db, $businessId, $fromId, false);
                $db->prepare(
                    'INSERT INTO account_transactions (business_id, account_id, type, sub_type, amount, operation_date, note, created_by)
                     VALUES (:biz, :aid, "debit", "deposit", :amt, :opd, :note, :uid)'
                )->execute([
                    ':biz' => $businessId, ':aid' => $fromId, ':amt' => $amount, ':opd' => $opDate,
                    ':note' => mb_substr($note !== '' ? "Deposit out — {$note}" : 'Deposit out', 0, 255),
                    ':uid' => (int) $authUser['id'],
                ]);
                $debitId = (int) $db->lastInsertId();

                $db->prepare(
                    'INSERT INTO account_transactions (business_id, account_id, type, sub_type, amount, operation_date, note, transfer_transaction_id, created_by)
                     VALUES (:biz, :aid, "credit", "deposit", :amt, :opd, :note, :tid, :uid)'
                )->execute([
                    ':biz' => $businessId, ':aid' => $accountId, ':amt' => $amount, ':opd' => $opDate,
                    ':note' => mb_substr($note !== '' ? $note : 'Deposit in', 0, 255),
                    ':tid' => $debitId,
                    ':uid' => (int) $authUser['id'],
                ]);
                $creditId = (int) $db->lastInsertId();
                $db->prepare('UPDATE account_transactions SET transfer_transaction_id = :tid WHERE id = :id AND business_id = :biz')
                   ->execute([':tid' => $creditId, ':id' => $debitId, ':biz' => $businessId]);
            } else {
                $db->prepare(
                    'INSERT INTO account_transactions (business_id, account_id, type, sub_type, amount, operation_date, note, created_by)
                     VALUES (:biz, :aid, "credit", "deposit", :amt, :opd, :note, :uid)'
                )->execute([
                    ':biz' => $businessId, ':aid' => $accountId, ':amt' => $amount, ':opd' => $opDate,
                    ':note' => mb_substr($note !== '' ? $note : 'Deposit', 0, 255),
                    ':uid' => (int) $authUser['id'],
                ]);
            }
        });

        Response::json(['message' => 'Deposit recorded successfully.'], 201);
    }

    if ($action === 'transfer') {
        $fromId = (int) ($input['from_account_id'] ?? 0);
        $toId   = (int) ($input['to_account_id'] ?? 0);
        $amount = round((float) ($input['amount'] ?? 0), 2);
        $opDate = BusinessRules::normalizeDateTime((string) ($input['operation_date'] ?? ''));
        $note   = trim((string) ($input['note'] ?? 'Fund Transfer'));

        if ($fromId <= 0 || $toId <= 0 || $amount <= 0) {
            Response::error('Source account, destination account, and positive amount are required.', 422);
        }
        if ($fromId === $toId) {
            Response::error('Cannot transfer funds to the same account.', 422);
        }

        if (CashLedgerService::tablesReady($pdo)) {
            try {
                Database::transaction(function (PDO $db) use ($businessId, $fromId, $toId, $amount, $opDate, $note, $authUser): void {
                    CashLedgerService::recordTransfer($db, $businessId, $fromId, $toId, $amount, $opDate, $note, (int) $authUser['id'], null, 'pending');
                });
            } catch (RuntimeException $e) {
                Response::error($e->getMessage(), 422);
            }
            Response::json(['message' => 'Fund transfer submitted to Cashbook Approval Queue. Balance updates after approval.', 'approval_status' => 'pending'], 201);
        }

        Database::transaction(function (PDO $db) use ($businessId, $fromId, $toId, $amount, $opDate, $note, $authUser): void {
            // Lock both rows deterministically by ID order to avoid deadlocks
            $low = min($fromId, $toId);
            $high = max($fromId, $toId);
            $lk = $db->prepare('SELECT id, name, is_closed FROM payment_accounts WHERE business_id = :biz AND id IN (:a, :b) FOR UPDATE');
            $lk->execute([':biz' => $businessId, ':a' => $low, ':b' => $high]);
            $locked = [];
            foreach ($lk->fetchAll(PDO::FETCH_ASSOC) ?: [] as $lr) {
                $locked[(int) $lr['id']] = $lr;
            }
            if (!isset($locked[$fromId]) || !isset($locked[$toId])) {
                Response::error('Invalid source or destination account.', 422);
            }
            if ((int) $locked[$fromId]['is_closed'] === 1 || (int) $locked[$toId]['is_closed'] === 1) {
                Response::error('Cannot transfer involving a closed account.', 422);
            }

            $fromName = (string) $locked[$fromId]['name'];
            $toName   = (string) $locked[$toId]['name'];
            $outNote  = mb_substr("Transfer to {$toName}" . ($note !== '' ? " — {$note}" : ''), 0, 255);
            $inNote   = mb_substr("Transfer from {$fromName}" . ($note !== '' ? " — {$note}" : ''), 0, 255);

            $db->prepare(
                'INSERT INTO account_transactions (business_id, account_id, type, sub_type, amount, operation_date, note, created_by)
                 VALUES (:biz, :aid, "debit", "fund_transfer", :amt, :opd, :note, :uid)'
            )->execute([
                ':biz' => $businessId, ':aid' => $fromId, ':amt' => $amount, ':opd' => $opDate,
                ':note' => $outNote, ':uid' => (int) $authUser['id'],
            ]);
            $debitId = (int) $db->lastInsertId();

            $db->prepare(
                'INSERT INTO account_transactions (business_id, account_id, type, sub_type, amount, operation_date, note, transfer_transaction_id, created_by)
                 VALUES (:biz, :aid, "credit", "fund_transfer", :amt, :opd, :note, :tid, :uid)'
            )->execute([
                ':biz' => $businessId, ':aid' => $toId, ':amt' => $amount, ':opd' => $opDate,
                ':note' => $inNote, ':tid' => $debitId, ':uid' => (int) $authUser['id'],
            ]);
            $creditId = (int) $db->lastInsertId();

            $db->prepare('UPDATE account_transactions SET transfer_transaction_id = :tid WHERE id = :id AND business_id = :biz')
               ->execute([':tid' => $creditId, ':id' => $debitId, ':biz' => $businessId]);
        });

        Response::json(['message' => 'Fund transfer completed successfully.'], 201);
    }

    // Create new payment account
    $name       = trim((string) ($input['name'] ?? ''));
    $accNum     = trim((string) ($input['account_number'] ?? ''));
    $typeId     = !empty($input['account_type_id']) ? (int) $input['account_type_id'] : null;
    $openingBal = round((float) ($input['opening_balance'] ?? 0), 2);
    $detailsJson = $normalizeDetails($input['account_details'] ?? []);
    $note       = trim((string) ($input['note'] ?? ''));

    if ($name === '') {
        Response::error('Account name is required.', 422);
    }
    if ($typeId !== null) {
        $tChk = $pdo->prepare('SELECT id FROM account_types WHERE id = :id AND business_id = :biz LIMIT 1');
        $tChk->execute([':id' => $typeId, ':biz' => $businessId]);
        if (!$tChk->fetchColumn()) {
            Response::error('Invalid account type.', 422);
        }
    }

    $accId = Database::transaction(function (PDO $db) use ($businessId, $name, $accNum, $typeId, $openingBal, $detailsJson, $note, $authUser): int {
        $db->prepare(
            'INSERT INTO payment_accounts (business_id, name, account_number, account_type_id, opening_balance, account_details_json, note, is_closed, created_by)
             VALUES (:biz, :name, :num, :tid, :ob, :det, :note, 0, :uid)'
        )->execute([
            ':biz'  => $businessId,
            ':name' => mb_substr($name, 0, 150),
            ':num'  => $accNum !== '' ? mb_substr($accNum, 0, 100) : null,
            ':tid'  => $typeId,
            ':ob'   => $openingBal,
            ':det'  => $detailsJson,
            ':note' => $note !== '' ? $note : null,
            ':uid'  => (int) $authUser['id'],
        ]);
        $newId = (int) $db->lastInsertId();
        AccountService::recordOpeningBalance($db, $businessId, $newId, $openingBal, (int) $authUser['id']);
        return $newId;
    });

    Response::json(['id' => $accId, 'message' => 'Payment account created successfully.'], 201);
}

if ($method === 'PUT') {
    $id = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $chk = $pdo->prepare('SELECT * FROM payment_accounts WHERE id = :id AND business_id = :biz LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    $existing = $chk->fetch(PDO::FETCH_ASSOC);
    if (!$existing) {
        Response::error('Payment account not found.', 404);
    }

    if (!empty($input['toggle_closed'])) {
        $nextClosed = !empty($input['is_closed']) ? 1 : 0;
        $pdo->prepare('UPDATE payment_accounts SET is_closed = :c WHERE id = :id AND business_id = :biz')
            ->execute([':c' => $nextClosed, ':id' => $id, ':biz' => $businessId]);
        Response::json(['is_closed' => $nextClosed, 'message' => $nextClosed ? 'Account closed.' : 'Account reopened.']);
    }

    $name = trim((string) ($input['name'] ?? $existing['name']));
    if ($name === '') {
        Response::error('Account name is required.', 422);
    }
    $typeId = array_key_exists('account_type_id', $input)
        ? (!empty($input['account_type_id']) ? (int) $input['account_type_id'] : null)
        : ($existing['account_type_id'] ? (int) $existing['account_type_id'] : null);
    if ($typeId !== null) {
        $tChk = $pdo->prepare('SELECT id FROM account_types WHERE id = :id AND business_id = :biz LIMIT 1');
        $tChk->execute([':id' => $typeId, ':biz' => $businessId]);
        if (!$tChk->fetchColumn()) {
            Response::error('Invalid account type.', 422);
        }
    }
    $detailsJson = array_key_exists('account_details', $input)
        ? $normalizeDetails($input['account_details'])
        : (string) ($existing['account_details_json'] ?? '[]');
    $accNum = array_key_exists('account_number', $input)
        ? trim((string) $input['account_number'])
        : (string) ($existing['account_number'] ?? '');
    $note = array_key_exists('note', $input)
        ? trim((string) $input['note'])
        : (string) ($existing['note'] ?? '');

    $pdo->prepare(
        'UPDATE payment_accounts
         SET name = :name, account_number = :num, account_type_id = :tid, account_details_json = :det, note = :note
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':name' => mb_substr($name, 0, 150),
        ':num'  => $accNum !== '' ? mb_substr($accNum, 0, 100) : null,
        ':tid'  => $typeId,
        ':det'  => $detailsJson,
        ':note' => $note !== '' ? $note : null,
        ':id'   => $id,
        ':biz'  => $businessId,
    ]);

    Response::json(['message' => 'Payment account updated successfully.']);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $chk = $pdo->prepare('SELECT id FROM payment_accounts WHERE id = :id AND business_id = :biz LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    if (!$chk->fetchColumn()) {
        Response::error('Payment account not found.', 404);
    }

    $useChk = $pdo->prepare(
        'SELECT COUNT(*) FROM account_transactions WHERE business_id = :biz AND account_id = :id AND sub_type <> "opening_balance"'
    );
    $useChk->execute([':biz' => $businessId, ':id' => $id]);
    if ((int) $useChk->fetchColumn() > 0) {
        Response::error('Cannot delete an account with transaction history. Close it instead.', 422);
    }

    Database::transaction(function (PDO $db) use ($businessId, $id): void {
        $db->prepare('DELETE FROM account_transactions WHERE business_id = :biz AND account_id = :id')
           ->execute([':biz' => $businessId, ':id' => $id]);
        $db->prepare('DELETE FROM payment_accounts WHERE business_id = :biz AND id = :id')
           ->execute([':biz' => $businessId, ':id' => $id]);
    });

    Response::json(['message' => 'Payment account deleted.']);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'sell.update', 'customer.view', 'settings.manage']);

$ready = RewardCreditService::tablesReady($pdo);

if ($method === 'GET') {
    $settings = RewardCreditService::getSettings($pdo, $businessId);
    if (!$ready) {
        Response::json([
            'migration_pending' => true,
            'settings'          => $settings,
            'summary'           => ['eligible_customers' => 0, 'total_balance' => 0.0, 'total_earned' => 0.0, 'total_redeemed' => 0.0],
            'customers'         => [],
            'ledger'            => [],
        ]);
    }

    $contactId = (int) ($_GET['contact_id'] ?? 0);
    if ($contactId > 0) {
        $lStmt = $pdo->prepare(
            'SELECT l.*, t.invoice_no
             FROM reward_credit_ledger l
             LEFT JOIN transactions t ON t.id = l.transaction_id
             WHERE l.business_id = :biz AND l.contact_id = :cid
             ORDER BY l.id DESC
             LIMIT 100'
        );
        $lStmt->execute([':biz' => $businessId, ':cid' => $contactId]);
        $elig = RewardCreditService::getEligibility($pdo, $businessId, $contactId);
        Response::json([
            'migration_pending' => false,
            'settings'          => $settings,
            'eligibility'       => $elig,
            'ledger'            => $lStmt->fetchAll(PDO::FETCH_ASSOC),
        ]);
    }

    $search = trim((string) ($_GET['search'] ?? ''));
    $nameExpr = UserModel::nameExpr('u');
    $where  = ["c.business_id = :biz", "c.type IN ('customer', 'both')", "c.is_default = 0"];
    $params = [':biz' => $businessId];
    if ($search !== '') {
        $where[]       = "({$nameExpr} LIKE :s1 OR u.phone LIKE :s2 OR c.contact_id LIKE :s3)";
        $like          = '%' . $search . '%';
        $params[':s1'] = $like;
        $params[':s2'] = $like;
        $params[':s3'] = $like;
    }
    $whereSql = implode(' AND ', $where);

    $cStmt = $pdo->prepare(
        "SELECT c.id, c.contact_id AS code, c.reward_credit_balance, c.reward_credit_enabled,
                {$nameExpr} AS name, u.phone AS mobile,
                EXISTS(
                    SELECT 1 FROM investors inv
                    INNER JOIN user_roles ur ON ur.user_id = inv.user_id
                    INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'investor'
                    WHERE inv.user_id = c.user_id AND inv.status = 'approved'
                ) AS is_approved_investor,
                COALESCE((SELECT SUM(CASE WHEN l.entry_type = 'earn' THEN l.credits WHEN l.entry_type = 'reverse_earn' THEN l.credits ELSE 0 END) FROM reward_credit_ledger l WHERE l.contact_id = c.id), 0) AS total_earned,
                COALESCE((SELECT SUM(CASE WHEN l.entry_type = 'redeem' THEN ABS(l.credits) WHEN l.entry_type = 'refund_redeem' THEN -l.credits ELSE 0 END) FROM reward_credit_ledger l WHERE l.contact_id = c.id), 0) AS total_redeemed
         FROM contacts c
         INNER JOIN users u ON u.id = c.user_id
         WHERE {$whereSql}
         ORDER BY c.reward_credit_balance DESC, c.id DESC
         LIMIT 100"
    );
    $cStmt->execute($params);
    $customers = $cStmt->fetchAll(PDO::FETCH_ASSOC);
    foreach ($customers as &$c) {
        $c['id']                    = (int) $c['id'];
        $c['reward_credit_balance'] = round((float) $c['reward_credit_balance'], 2);
        $c['reward_credit_enabled'] = (int) $c['reward_credit_enabled'];
        $c['is_approved_investor']  = (bool) $c['is_approved_investor'];
        $c['total_earned']          = max(0.0, round((float) $c['total_earned'], 2));
        $c['total_redeemed']        = max(0.0, round((float) $c['total_redeemed'], 2));
    }
    unset($c);

    $sumStmt = $pdo->prepare(
        "SELECT
            (SELECT COUNT(*) FROM contacts c
             WHERE c.business_id = :b1 AND c.type IN ('customer','both') AND c.is_default = 0
               AND c.reward_credit_enabled = 1
               AND NOT EXISTS (
                   SELECT 1 FROM investors inv
                   INNER JOIN user_roles ur ON ur.user_id = inv.user_id
                   INNER JOIN roles r ON r.id = ur.role_id AND r.name = 'investor'
                   WHERE inv.user_id = c.user_id AND inv.status = 'approved'
               )) AS eligible_customers,
            (SELECT COALESCE(SUM(reward_credit_balance), 0) FROM contacts WHERE business_id = :b2 AND type IN ('customer','both') AND is_default = 0) AS total_balance,
            (SELECT COALESCE(SUM(CASE WHEN l.entry_type IN ('earn', 'reverse_earn') THEN l.credits ELSE 0 END), 0)
             FROM reward_credit_ledger l
             INNER JOIN contacts c ON c.id = l.contact_id AND c.business_id = l.business_id
             WHERE l.business_id = :b3 AND c.type IN ('customer','both') AND c.is_default = 0) AS total_earned,
            (SELECT COALESCE(SUM(CASE WHEN l.entry_type = 'redeem' THEN ABS(l.credits) WHEN l.entry_type = 'refund_redeem' THEN -l.credits ELSE 0 END), 0)
             FROM reward_credit_ledger l
             INNER JOIN contacts c ON c.id = l.contact_id AND c.business_id = l.business_id
             WHERE l.business_id = :b4 AND c.type IN ('customer','both') AND c.is_default = 0) AS total_redeemed"
    );
    $sumStmt->execute([':b1' => $businessId, ':b2' => $businessId, ':b3' => $businessId, ':b4' => $businessId]);
    $sum = $sumStmt->fetch(PDO::FETCH_ASSOC) ?: [];

    Response::json([
        'migration_pending' => false,
        'settings'          => $settings,
        'summary'           => [
            'eligible_customers' => (int) ($sum['eligible_customers'] ?? 0),
            'total_balance'      => round((float) ($sum['total_balance'] ?? 0), 2),
            'total_earned'       => max(0.0, round((float) ($sum['total_earned'] ?? 0), 2)),
            'total_redeemed'     => max(0.0, round((float) ($sum['total_redeemed'] ?? 0), 2)),
        ],
        'customers'         => $customers,
    ]);
}

if ($method === 'POST' || $method === 'PUT') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'settings.manage']);
    $input  = Response::requestJson();
    $action = trim((string) ($input['action'] ?? 'save_settings'));

    if ($action === 'save_settings') {
        $saved = RewardCreditService::saveSettings($pdo, $businessId, $input);
        Response::json(['message' => 'Reward credit settings saved.', 'settings' => $saved]);
    }

    if (!$ready) {
        Response::error('Reward credit tables are not created yet. Please run phase8_reward_credits.sql in phpMyAdmin first.', 503);
    }

    if ($action === 'toggle_customer') {
        $contactId = (int) ($input['contact_id'] ?? 0);
        if ($contactId <= 0) {
            Response::error('Customer ID is required.', 422);
        }
        $chk = $pdo->prepare('SELECT id, is_default FROM contacts WHERE id = :cid AND business_id = :biz LIMIT 1');
        $chk->execute([':cid' => $contactId, ':biz' => $businessId]);
        $c = $chk->fetch(PDO::FETCH_ASSOC);
        if (!$c) {
            Response::error('Customer not found.', 404);
        }
        if ((int) $c['is_default'] === 1) {
            Response::error('Walk-in Customer cannot participate in reward credits.', 422);
        }
        $next = !empty($input['enabled']) ? 1 : 0;
        $pdo->prepare('UPDATE contacts SET reward_credit_enabled = :en WHERE id = :cid AND business_id = :biz')
            ->execute([':en' => $next, ':cid' => $contactId, ':biz' => $businessId]);
        Response::json(['message' => 'Customer reward status updated.', 'enabled' => $next]);
    }

    if ($action === 'adjust') {
        $contactId = (int) ($input['contact_id'] ?? 0);
        $mode      = ($input['mode'] ?? 'add') === 'deduct' ? 'deduct' : 'add';
        $rawAmt    = (float) ($input['credits'] ?? 0);
        $note      = trim((string) ($input['note'] ?? ''));

        if ($contactId <= 0 || $rawAmt < 1) {
            Response::error('Customer and a whole positive credit amount (min 1) are required.', 422);
        }
        if (abs($rawAmt - round($rawAmt)) > 0.0001) {
            Response::error('Reward credits must be a whole number (no decimals).', 422);
        }
        $amount = (int) round($rawAmt);
        if ($note === '') {
            Response::error('A reason / note is required for manual adjustments.', 422);
        }

        $res = Database::transaction(function (PDO $db) use ($businessId, $contactId, $mode, $amount, $note, $authUser): array {
            $chk = $db->prepare('SELECT id, is_default FROM contacts WHERE id = :cid AND business_id = :biz LIMIT 1');
            $chk->execute([':cid' => $contactId, ':biz' => $businessId]);
            $c = $chk->fetch(PDO::FETCH_ASSOC);
            if (!$c) {
                throw new RuntimeException('Customer not found.');
            }
            if ((int) $c['is_default'] === 1) {
                throw new RuntimeException('Walk-in Customer cannot hold reward credits.');
            }
            if (SalesService::isApprovedInvestorContact($db, $contactId)) {
                throw new RuntimeException('Approved Investors are excluded from Customer Reward Credits.');
            }
            $settings = RewardCreditService::getSettings($db, $businessId);
            $signed   = $mode === 'deduct' ? -$amount : $amount;
            $entry    = RewardCreditService::applyLedgerEntry(
                $db,
                $businessId,
                $contactId,
                $mode === 'deduct' ? 'manual_deduct' : 'manual_add',
                $signed,
                round($amount * (float) $settings['credit_value_taka'], 2),
                null,
                null,
                $note,
                (int) $authUser['id'],
                $mode === 'add' ? $settings['expiry_days'] : null
            );
            if (!$entry) {
                throw new RuntimeException($mode === 'deduct' ? 'Customer has 0 balance to deduct.' : 'Adjustment failed.');
            }
            return $entry;
        });

        Response::json(['message' => 'Reward credits adjusted.', 'entry' => $res]);
    }

    Response::error('Unsupported action.', 422);
}

Response::error('Method not allowed.', 405);

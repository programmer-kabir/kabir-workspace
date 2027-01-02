<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'settings.manage');

$pdo           = Database::connection();
$businessId    = (int) $authUser['business_id'];
$currentUserId = (int) $authUser['id'];
$input         = Response::requestJson();

$mode        = trim((string) ($input['mode'] ?? ''));
$confirmText = strtoupper(trim((string) ($input['confirm_text'] ?? '')));

if (!in_array($mode, ['keep_investors', 'clear_all'], true)) {
    Response::error('Invalid reset mode. Expected keep_investors or clear_all.', 422);
}

if ($confirmText !== 'RESET') {
    Response::error('Please type RESET to confirm clearing demo data.', 422);
}

$summary = Database::transaction(function (PDO $db) use ($businessId, $currentUserId, $mode): array {
    $db->exec('SET FOREIGN_KEY_CHECKS = 0');
    try {
        // 1. Cash registers
        $db->prepare(
            'DELETE crt FROM cash_register_transactions crt
             INNER JOIN cash_registers cr ON cr.id = crt.cash_register_id
             WHERE cr.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM cash_registers WHERE business_id = :biz')->execute([':biz' => $businessId]);

        // 2. Master cashbook, account ledger transactions & transaction payments
        if (class_exists('CashLedgerService') && CashLedgerService::tablesReady($db)) {
            $db->prepare('DELETE FROM cash_ledger WHERE business_id = :biz')->execute([':biz' => $businessId]);
            $db->prepare('DELETE FROM cash_closings WHERE business_id = :biz')->execute([':biz' => $businessId]);
        }
        $db->prepare('DELETE FROM account_transactions WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('UPDATE payment_accounts SET opening_balance = 0 WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM transaction_payments WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare(
            'DELETE sal FROM stock_adjustment_lines sal
             INNER JOIN transactions t ON t.id = sal.transaction_id
             WHERE t.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $db->prepare(
            'DELETE el FROM expense_lines el
             INNER JOIN transactions t ON t.id = el.transaction_id
             WHERE t.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $db->prepare(
            'DELETE tsl FROM transaction_sell_lines tsl
             INNER JOIN transactions t ON t.id = tsl.transaction_id
             WHERE t.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $db->prepare(
            'DELETE pl FROM purchase_lines pl
             INNER JOIN transactions t ON t.id = pl.transaction_id
             WHERE t.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $txStmt = $db->prepare('DELETE FROM transactions WHERE business_id = :biz');
        $txStmt->execute([':biz' => $businessId]);
        $deletedTransactions = $txStmt->rowCount();

        // 3. Products, variations & catalog metadata
        $db->prepare('DELETE FROM discounts WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM combo_product_items WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare(
            'DELETE vgp FROM variation_group_prices vgp
             INNER JOIN variations v ON v.id = vgp.variation_id
             INNER JOIN products p ON p.id = v.product_id
             WHERE p.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $db->prepare(
            'DELETE vld FROM variation_location_details vld
             INNER JOIN products p ON p.id = vld.product_id
             WHERE p.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $db->prepare(
            'DELETE v FROM variations v
             INNER JOIN products p ON p.id = v.product_id
             WHERE p.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $prodStmt = $db->prepare('DELETE FROM products WHERE business_id = :biz');
        $prodStmt->execute([':biz' => $businessId]);
        $deletedProducts = $prodStmt->rowCount();

        $db->prepare(
            'DELETE vtv FROM variation_template_values vtv
             INNER JOIN variation_templates vt ON vt.id = vtv.variation_template_id
             WHERE vt.business_id = :biz'
        )->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM variation_templates WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM categories WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM brands WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM warranties WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM tax_rates WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM selling_price_groups WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM customer_groups WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM expense_categories WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $defaultUnitStmt = $db->prepare('SELECT MIN(id) FROM units WHERE business_id = :biz');
        $defaultUnitStmt->execute([':biz' => $businessId]);
        $keepUnitId = (int) ($defaultUnitStmt->fetchColumn() ?: 0);
        if ($keepUnitId > 0) {
            $db->prepare('DELETE FROM units WHERE business_id = :biz AND id <> :keep_id')
                ->execute([':biz' => $businessId, ':keep_id' => $keepUnitId]);
        }

        // 4. Activity, email & notification logs
        $db->prepare('DELETE FROM activity_logs WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM email_logs WHERE business_id = :biz')->execute([':biz' => $businessId]);
        $db->prepare('DELETE FROM notifications WHERE business_id = :biz')->execute([':biz' => $businessId]);

        // 5. Build list of protected user IDs (current admin, staff/admin roles, default walk-in contact)
        $protectedUserIds = [$currentUserId];

        $staffStmt = $db->prepare(
            "SELECT DISTINCT u.id
             FROM users u
             INNER JOIN user_roles ur ON ur.user_id = u.id
             INNER JOIN roles r ON r.id = ur.role_id
             WHERE u.business_id = :biz AND r.name NOT IN ('customer', 'investor')"
        );
        $staffStmt->execute([':biz' => $businessId]);
        foreach ($staffStmt->fetchAll(PDO::FETCH_COLUMN) as $uid) {
            $protectedUserIds[] = (int) $uid;
        }

        $walkInStmt = $db->prepare('SELECT user_id FROM contacts WHERE business_id = :biz AND is_default = 1 AND user_id IS NOT NULL');
        $walkInStmt->execute([':biz' => $businessId]);
        foreach ($walkInStmt->fetchAll(PDO::FETCH_COLUMN) as $uid) {
            $protectedUserIds[] = (int) $uid;
        }

        $deletedInvestors = 0;
        if ($mode === 'keep_investors') {
            $invStmt = $db->prepare(
                'SELECT DISTINCT i.user_id
                 FROM investors i
                 INNER JOIN users u ON u.id = i.user_id
                 WHERE u.business_id = :biz AND i.user_id IS NOT NULL'
            );
            $invStmt->execute([':biz' => $businessId]);
            foreach ($invStmt->fetchAll(PDO::FETCH_COLUMN) as $uid) {
                $protectedUserIds[] = (int) $uid;
            }
        } else {
            // Tenant-scope investor deletions strictly to investors owned by users of this business
            $db->prepare(
                'DELETE ial FROM investor_audit_logs ial
                 LEFT JOIN investors i ON i.id = ial.target_investor_id
                 LEFT JOIN users iu ON iu.id = i.user_id
                 LEFT JOIN users au ON au.id = ial.admin_id
                 WHERE iu.business_id = :biz1 OR (ial.target_investor_id IS NULL AND au.business_id = :biz2)'
            )->execute([':biz1' => $businessId, ':biz2' => $businessId]);
            $db->prepare(
                'DELETE ino FROM investor_notes ino
                 INNER JOIN investors i ON i.id = ino.investor_id
                 INNER JOIN users u ON u.id = i.user_id
                 WHERE u.business_id = :biz'
            )->execute([':biz' => $businessId]);
            $db->prepare(
                'DELETE ip FROM investor_payments ip
                 INNER JOIN investors i ON i.id = ip.investor_id
                 INNER JOIN users u ON u.id = i.user_id
                 WHERE u.business_id = :biz'
            )->execute([':biz' => $businessId]);
            $db->prepare(
                'DELETE ik FROM investor_kyc ik
                 INNER JOIN investors i ON i.id = ik.investor_id
                 INNER JOIN users u ON u.id = i.user_id
                 WHERE u.business_id = :biz'
            )->execute([':biz' => $businessId]);
            $invDel = $db->prepare(
                'DELETE i FROM investors i
                 INNER JOIN users u ON u.id = i.user_id
                 WHERE u.business_id = :biz'
            );
            $invDel->execute([':biz' => $businessId]);
            $deletedInvestors = $invDel->rowCount();
        }

        $protectedUserIds = array_values(array_unique(array_filter($protectedUserIds, static fn(int $id): bool => $id > 0)));
        $protPlaceholders = implode(',', array_fill(0, count($protectedUserIds), '?'));

        // 6. Delete non-protected contacts & reset balances on kept contacts
        if ($mode === 'keep_investors') {
            $cDel = $db->prepare(
                "DELETE FROM contacts
                 WHERE business_id = ?
                   AND is_default = 0
                   AND (user_id IS NULL OR user_id NOT IN ({$protPlaceholders}))"
            );
            $cDel->execute(array_merge([$businessId], $protectedUserIds));
            $deletedContacts = $cDel->rowCount();
        } else {
            $cDel = $db->prepare('DELETE FROM contacts WHERE business_id = :biz AND is_default = 0');
            $cDel->execute([':biz' => $businessId]);
            $deletedContacts = $cDel->rowCount();
        }

        $db->prepare('UPDATE contacts SET opening_balance = 0.0000, advance_balance = 0.0000 WHERE business_id = :biz')
            ->execute([':biz' => $businessId]);

        // 7. Delete non-protected users and their roles/tokens/profiles
        $uDelParams = array_merge([$businessId], $protectedUserIds);
        $db->prepare(
            "DELETE sp FROM staff_profiles sp
             INNER JOIN users u ON u.id = sp.user_id
             WHERE u.business_id = ? AND u.id NOT IN ({$protPlaceholders})"
        )->execute($uDelParams);
        $db->prepare(
            "DELETE ur FROM user_roles ur
             INNER JOIN users u ON u.id = ur.user_id
             WHERE u.business_id = ? AND u.id NOT IN ({$protPlaceholders})"
        )->execute($uDelParams);
        $db->prepare(
            "DELETE pat FROM personal_access_tokens pat
             INNER JOIN users u ON u.id = pat.user_id
             WHERE u.business_id = ? AND u.id NOT IN ({$protPlaceholders})"
        )->execute($uDelParams);
        $db->prepare(
            "DELETE uks FROM user_keyboard_shortcuts uks
             INNER JOIN users u ON u.id = uks.user_id
             WHERE u.business_id = ? AND u.id NOT IN ({$protPlaceholders})"
        )->execute($uDelParams);

        $uDel = $db->prepare("DELETE FROM users WHERE business_id = ? AND id NOT IN ({$protPlaceholders})");
        $uDel->execute($uDelParams);
        $deletedUsers = $uDel->rowCount();

        return [
            'deleted_transactions' => $deletedTransactions,
            'deleted_products'     => $deletedProducts,
            'deleted_contacts'     => $deletedContacts,
            'deleted_users'        => $deletedUsers,
            'deleted_investors'    => $deletedInvestors,
        ];
    } finally {
        $db->exec('SET FOREIGN_KEY_CHECKS = 1');
    }
});

Response::json([
    'message' => $mode === 'keep_investors'
        ? 'All demo data cleared (investors preserved).'
        : 'All demo data cleared (including investors).',
    'mode'    => $mode,
    'summary' => $summary,
]);

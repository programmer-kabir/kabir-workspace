<?php

declare(strict_types=1);

/**
 * Runtime enforcement for Business Settings, User Location/Discount limits, and Contact Advance balances.
 */
final class BusinessRules
{
    public static function loadRules(PDO $db, int $businessId): array
    {
        $bStmt = $db->prepare('SELECT accounting_method, transaction_edit_days FROM businesses WHERE id = :id LIMIT 1');
        $bStmt->execute([':id' => $businessId]);
        $biz = $bStmt->fetch() ?: [];

        $sStmt = $db->prepare('SELECT setting_group, settings_json FROM business_settings WHERE business_id = :biz AND setting_group IN ("sale", "purchase", "pos")');
        $sStmt->execute([':biz' => $businessId]);
        $groups = [];
        foreach ($sStmt->fetchAll() as $row) {
            $groups[$row['setting_group']] = is_string($row['settings_json'])
                ? (json_decode($row['settings_json'], true) ?? [])
                : [];
        }

        return [
            'accounting_method'     => (string) ($biz['accounting_method'] ?? 'fifo'),
            'transaction_edit_days' => (int) ($biz['transaction_edit_days'] ?? 30),
            'allow_overselling'     => !empty($groups['sale']['allow_overselling']),
        ];
    }

    public static function enforceLocationAccess(array $authUser, int $locationId): void
    {
        $perms = $authUser['permissions'] ?? [];
        if (($authUser['role_name'] ?? '') === 'admin' || in_array('*', $perms, true)) {
            return;
        }

        $rawLocs = $authUser['location_ids_json'] ?? [];
        if (is_string($rawLocs)) {
            $rawLocs = json_decode($rawLocs, true) ?? [];
        }
        $allowed = array_values(array_filter(array_map('intval', (array) $rawLocs)));
        if (!empty($allowed) && !in_array($locationId, $allowed, true)) {
            Response::error('Forbidden: you do not have access to this business location.', 403);
        }
    }

    public static function enforceTransactionEditDays(PDO $db, int $businessId, string $txDate): void
    {
        $stmt = $db->prepare('SELECT transaction_edit_days FROM businesses WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $businessId]);
        $editDays = (int) ($stmt->fetchColumn() ?: 0);
        if ($editDays <= 0) {
            return;
        }

        $ts = strtotime($txDate);
        if ($ts === false) {
            return;
        }
        $ageSeconds = time() - $ts;
        if ($ageSeconds > ($editDays * 86400)) {
            Response::error("Transaction cannot be modified or deleted after {$editDays} day(s).", 422);
        }
    }

    public static function enforceMaxSalesDiscount(array $authUser, float $effectivePercent): void
    {
        $max = $authUser['max_sales_discount_percent'] ?? null;
        if ($max === null || $max === '') {
            return;
        }
        $limit = (float) $max;
        if ($effectivePercent > ($limit + 0.01)) {
            Response::error("Discount ({$effectivePercent}%) exceeds your maximum allowed limit of {$limit}%.", 422);
        }
    }

    public static function consumeContactAdvance(PDO $db, int $businessId, int $contactId, float $amount): void
    {
        if ($amount <= 0) {
            return;
        }

        $stmt = $db->prepare('SELECT id, advance_balance FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1 FOR UPDATE');
        $stmt->execute([':id' => $contactId, ':biz' => $businessId]);
        $contact = $stmt->fetch();
        if (!$contact) {
            Response::error('Contact not found.', 404);
        }

        $avail = (float) $contact['advance_balance'];
        if ($avail + 0.0001 < $amount) {
            Response::error("Insufficient advance balance (available: {$avail}, requested: {$amount}).", 422);
        }

        $db->prepare('UPDATE contacts SET advance_balance = GREATEST(0, advance_balance - :amt) WHERE id = :id')
           ->execute([':amt' => $amount, ':id' => $contactId]);
    }
}

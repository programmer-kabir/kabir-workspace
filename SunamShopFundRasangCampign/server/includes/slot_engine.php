<?php
declare(strict_types=1);

require_once __DIR__ . '/security.php';

/**
 * Marks overdue pending investors (expires_at <= NOW()) and their pending_verification payments as 'expired'.
 * Returns the number of expired investor records.
 */
function expire_overdue_pending_slots(PDO $pdo, bool $logToAudit = false): int
{
    $selectStmt = $pdo->query(
        "SELECT id FROM investors WHERE status = 'pending' AND expires_at <= NOW()"
    );
    $ids = $selectStmt->fetchAll(PDO::FETCH_COLUMN);

    if ($ids === []) {
        return 0;
    }

    $placeholders = implode(',', array_fill(0, count($ids), '?'));

    $updateInvestors = $pdo->prepare(
        "UPDATE investors SET status = 'expired', updated_at = NOW()
         WHERE id IN ({$placeholders}) AND status = 'pending'"
    );
    $updateInvestors->execute($ids);
    $expiredCount = $updateInvestors->rowCount();

    $updatePayments = $pdo->prepare(
        "UPDATE payments SET payment_status = 'expired'
         WHERE investor_id IN ({$placeholders}) AND payment_status = 'pending_verification'"
    );
    $updatePayments->execute($ids);

    if ($logToAudit && $expiredCount > 0) {
        foreach ($ids as $investorId) {
            write_audit_log($pdo, null, 'auto_expire_slot', (int) $investorId, [
                'reason' => '24-hour reservation window elapsed',
            ]);
        }
    }

    return $expiredCount;
}

/**
 * Acquires a pessimistic row lock on settings (id = 1) inside an active transaction,
 * expires any overdue pending slots immediately, and returns live slot counts.
 *
 * @throws LogicException If called outside an active PDO transaction.
 */
function lock_and_sync_slot_state(PDO $pdo): array
{
    if (!$pdo->inTransaction()) {
        throw new LogicException('lock_and_sync_slot_state() must be called inside a transaction.');
    }

    $settingsStmt = $pdo->query(
        'SELECT id, target_amount, total_slots, per_slot_amount, bank_info, bkash_info, registration_status
         FROM settings WHERE id = 1 FOR UPDATE'
    );
    $settings = $settingsStmt->fetch();
    if (!$settings) {
        throw new RuntimeException('System settings row (id=1) is missing.');
    }

    // Free any expired slots before counting or validating unique constraints
    expire_overdue_pending_slots($pdo, false);

    $counts = $pdo->query(
        "SELECT
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_slots,
            SUM(CASE WHEN status = 'pending' AND expires_at > NOW() THEN 1 ELSE 0 END) AS active_pending_slots
         FROM investors"
    )->fetch();

    $totalSlots = (int) $settings['total_slots'];
    $approved = (int) ($counts['approved_slots'] ?? 0);
    $activePending = (int) ($counts['active_pending_slots'] ?? 0);
    $available = max(0, $totalSlots - ($approved + $activePending));

    return [
        'settings'             => $settings,
        'total_slots'          => $totalSlots,
        'approved_slots'       => $approved,
        'active_pending_slots' => $activePending,
        'available_slots'      => $available,
    ];
}

/**
 * Allocates the lowest unused slot number in 1..$totalSlots inside an active locked transaction.
 *
 * @throws LogicException   If called outside a transaction.
 * @throws RuntimeException If all slots are occupied.
 */
function allocate_next_slot_number(PDO $pdo, int $totalSlots = 100): int
{
    if (!$pdo->inTransaction()) {
        throw new LogicException('allocate_next_slot_number() must be called inside a transaction.');
    }

    $usedRows = $pdo->query(
        'SELECT slot_number FROM investors WHERE slot_number IS NOT NULL ORDER BY slot_number ASC'
    )->fetchAll(PDO::FETCH_COLUMN);

    $used = array_flip(array_map('intval', $usedRows));

    for ($n = 1; $n <= $totalSlots; $n++) {
        if (!isset($used[$n])) {
            return $n;
        }
    }

    throw new RuntimeException('All slots are already allocated.');
}

/**
 * Formats integer slot number into SSM-001..SSM-100.
 */
function format_slot_code(int $slotNumber): string
{
    return sprintf('SSM-%03d', $slotNumber);
}

/**
 * Read-only summary of live slots and funding figures for public landing page.
 */
function get_public_slot_summary(PDO $pdo): array
{
    $settings = $pdo->query(
        'SELECT target_amount, total_slots, per_slot_amount, bank_info, bkash_info, registration_status
         FROM settings WHERE id = 1 LIMIT 1'
    )->fetch();

    if (!$settings) {
        throw new RuntimeException('System settings row (id=1) is missing.');
    }

    $counts = $pdo->query(
        "SELECT
            SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved_slots,
            SUM(CASE WHEN status = 'pending' AND expires_at > NOW() THEN 1 ELSE 0 END) AS active_pending_slots,
            SUM(CASE WHEN status = 'lead' THEN 1 ELSE 0 END) AS lead_count
         FROM investors"
    )->fetch();

    $totalSlots = (int) $settings['total_slots'];
    $perSlotAmount = (float) $settings['per_slot_amount'];
    $approved = (int) ($counts['approved_slots'] ?? 0);
    $activePending = (int) ($counts['active_pending_slots'] ?? 0);
    $leadCount = (int) ($counts['lead_count'] ?? 0);
    $available = max(0, $totalSlots - ($approved + $activePending));

    return [
        'target_amount'        => (float) $settings['target_amount'],
        'total_slots'          => $totalSlots,
        'per_slot_amount'      => $perSlotAmount,
        'approved_slots'       => $approved,
        'active_pending_slots' => $activePending,
        'lead_count'           => $leadCount,
        'available_slots'      => $available,
        'confirmed_amount'     => $approved * $perSlotAmount,
        'reserved_amount'      => $activePending * $perSlotAmount,
        'registration_status'  => $settings['registration_status'],
        'is_booking_open'      => ($settings['registration_status'] === 'open' && $available > 0),
        'bank_info'            => json_decode($settings['bank_info'], true) ?: [],
        'bkash_info'           => json_decode($settings['bkash_info'], true) ?: [],
    ];
}

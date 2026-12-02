<?php
declare(strict_types=1);

/**
 * Automated Slot Expiry Cron Script (run every 10 minutes via CLI / cPanel Cron).
 * Usage: php /path/to/server/cron/expire_slots.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI execution only.\n");
}

require_once dirname(__DIR__) . '/includes/db.php';
require_once dirname(__DIR__) . '/includes/slot_engine.php';

try {
    $pdo = get_db();
    $pdo->beginTransaction();
    $expiredCount = expire_overdue_pending_slots($pdo, true);
    $pdo->commit();

    echo sprintf("[%s] Expired %d overdue pending slot(s).\n", date('Y-m-d H:i:s'), $expiredCount);
} catch (Throwable $e) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fwrite(STDERR, '[' . date('Y-m-d H:i:s') . '] Cron error: ' . $e->getMessage() . "\n");
    exit(1);
}

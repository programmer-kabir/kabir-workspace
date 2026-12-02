<?php
declare(strict_types=1);

namespace SunamShop\Core;

use PDO;

/**
 * Immutable Audit Logger for Admin & Business Operations
 */
final class AuditLogger
{
    public static function log(PDO $db, ?int $userId, string $action, array $snapshotData = []): void
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? null;
        $stmt = $db->prepare(
            'INSERT INTO audit_logs (user_id, action, ip_address, snapshot_data) VALUES (?, ?, ?, ?)'
        );
        $stmt->execute([
            $userId,
            $action,
            $ip,
            !empty($snapshotData) ? json_encode($snapshotData, JSON_UNESCAPED_UNICODE) : null,
        ]);
    }
}

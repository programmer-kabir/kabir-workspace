<?php
/**
 * My Cash — Immutable Audit Trail & Idempotency Helper
 */

class AuditService
{
    public static function log(
        PDO $pdo,
        int $userId,
        string $entityType,
        int $entityId,
        string $action,
        ?array $oldData = null,
        ?array $newData = null
    ): void {
        $ip = $_SERVER['REMOTE_ADDR'] ?? null;

        $stmt = $pdo->prepare(
            'INSERT INTO audit_logs (user_id, entity_type, entity_id, action, old_data, new_data, ip_address)
             VALUES (:user_id, :entity_type, :entity_id, :action, :old_data, :new_data, :ip_address)'
        );

        $stmt->execute([
            ':user_id' => $userId,
            ':entity_type' => $entityType,
            ':entity_id' => $entityId,
            ':action' => $action,
            ':old_data' => $oldData !== null ? json_encode($oldData, JSON_UNESCAPED_UNICODE) : null,
            ':new_data' => $newData !== null ? json_encode($newData, JSON_UNESCAPED_UNICODE) : null,
            ':ip_address' => $ip,
        ]);
    }

    public static function extractIdempotencyKey(array $body = []): ?string
    {
        $headerKey = $_SERVER['HTTP_X_IDEMPOTENCY_KEY'] ?? '';
        $bodyKey = $body['idempotency_key'] ?? '';
        $key = trim((string) ($headerKey !== '' ? $headerKey : $bodyKey));
        if ($key === '') {
            return null;
        }
        return substr($key, 0, 64);
    }

    public static function findTransactionByIdempotency(PDO $pdo, int $userId, ?string $key): ?array
    {
        if ($key === null || $key === '') {
            return null;
        }

        $stmt = $pdo->prepare(
            'SELECT * FROM transactions WHERE user_id = :uid AND idempotency_key = :key LIMIT 1'
        );
        $stmt->execute([':uid' => $userId, ':key' => $key]);
        $row = $stmt->fetch();
        return $row ?: null;
    }
}

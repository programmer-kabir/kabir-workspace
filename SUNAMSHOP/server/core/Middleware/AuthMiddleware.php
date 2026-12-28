<?php

declare(strict_types=1);

/**
 * Bearer token authentication middleware for Admin & User guards.
 */
final class AuthMiddleware
{
    public static function requireAuth(string $guardScope = 'admin'): array
    {
        $token = self::extractBearerToken();
        if ($token === null) {
            Response::error('Unauthorized: missing bearer token.', 401);
        }

        $tokenHash = hash('sha256', $token);
        $pdo = Database::connection();

        $stmt = $pdo->prepare(
            'SELECT t.id AS token_id, t.user_id, t.guard_scope, t.expires_at
             FROM personal_access_tokens t
             WHERE t.token_hash = :hash AND t.guard_scope = :scope
             LIMIT 1'
        );
        $stmt->execute([':hash' => $tokenHash, ':scope' => $guardScope]);
        $record = $stmt->fetch();

        if (!$record) {
            Response::error('Unauthorized: invalid token.', 401);
        }

        if (!empty($record['expires_at']) && strtotime($record['expires_at']) < time()) {
            Response::error('Unauthorized: token expired.', 401);
        }

        $user = UserModel::findById((int) $record['user_id']);
        if (!$user || !(int) $user['is_active'] || !(int) $user['allow_login']) {
            Response::error('Forbidden: account inactive or login disabled.', 403);
        }

        $pdo->prepare('UPDATE personal_access_tokens SET last_used_at = NOW() WHERE id = :id')
            ->execute([':id' => $record['token_id']]);

        $user['permissions'] = UserModel::permissionsForRole(
            $user['role_id'] ? (int) $user['role_id'] : null,
            $user['role_name'] ?? null,
            (int) $record['user_id']
        );
        $user['current_token_id'] = (int) $record['token_id'];

        return $user;
    }

    private static function extractBearerToken(): ?string
    {
        $header = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if ($header === '' && function_exists('getallheaders')) {
            $headers = array_change_key_case(getallheaders() ?: [], CASE_LOWER);
            $header = (string) ($headers['authorization'] ?? '');
        }
        if ($header === '' && function_exists('apache_request_headers')) {
            $headers = array_change_key_case(apache_request_headers() ?: [], CASE_LOWER);
            $header = (string) ($headers['authorization'] ?? '');
        }

        if (preg_match('/Bearer\s+(.+)/i', $header, $matches)) {
            return trim($matches[1]);
        }

        return null;
    }
}

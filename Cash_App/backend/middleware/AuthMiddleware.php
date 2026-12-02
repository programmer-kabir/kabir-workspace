<?php
/**
 * My Cash — JWT Auth Middleware (Verifies user_id & token_version)
 */

require_once dirname(__DIR__) . '/helpers/Jwt.php';

class AuthMiddleware
{
    public static function authenticate(PDO $pdo, array $config): array
    {
        $header = $_SERVER['HTTP_AUTHORIZATION']
            ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION']
            ?? '';

        if (!preg_match('/Bearer\s+(.+)/i', $header, $matches)) {
            Response::error('অনুমোদন টোকেন পাওয়া যায়নি (লগইন করুন)', null, 401);
        }

        $token = trim($matches[1]);
        $payload = Jwt::decode($token, $config['jwt']['secret']);
        if ($payload === null || empty($payload['sub'])) {
            Response::error('সেশন মেয়াদ শেষ বা অবৈধ টোকেন', null, 401);
        }

        $stmt = $pdo->prepare(
            'SELECT id, name, identifier, pin_hash, failed_pin_attempts, pin_locked_until,
                    token_version, currency, language, timezone, monthly_income_target, is_active, created_at
             FROM users
             WHERE id = :id LIMIT 1'
        );
        $stmt->execute([':id' => (int) $payload['sub']]);
        $user = $stmt->fetch();

        if (!$user || (int) $user['is_active'] !== 1) {
            Response::error('ইউজার অ্যাকাউন্ট পাওয়া যায়নি বা নিষ্ক্রিয়', null, 401);
        }

        if ((int) ($payload['ver'] ?? 0) !== (int) $user['token_version']) {
            Response::error('আপনার সেশনটি বাতিল করা হয়েছে, অনুগ্রহ করে আবার লগইন করুন', null, 401);
        }

        if (!empty($user['timezone'])) {
            @date_default_timezone_set($user['timezone']);
        }

        return $user;
    }

    public static function formatSafeUser(array $user): array
    {
        return [
            'id' => (int) $user['id'],
            'name' => $user['name'],
            'identifier' => $user['identifier'],
            'currency' => $user['currency'],
            'language' => $user['language'],
            'timezone' => $user['timezone'],
            'monthly_income_target' => (float) $user['monthly_income_target'],
            'has_pin' => !empty($user['pin_hash']),
            'created_at' => $user['created_at'] ?? null,
        ];
    }
}

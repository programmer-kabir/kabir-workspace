<?php
/**
 * My Cash — Auth & User Profile Controller
 */

require_once dirname(__DIR__) . '/helpers/Jwt.php';
require_once dirname(__DIR__) . '/middleware/AuthMiddleware.php';
require_once dirname(__DIR__) . '/services/AuditService.php';

class AuthController
{
    public static function register(PDO $pdo, array $config): never
    {
        $body = Response::getJsonBody();
        $name = trim((string) ($body['name'] ?? ''));
        $identifier = strtolower(trim((string) ($body['identifier'] ?? '')));
        $password = (string) ($body['password'] ?? '');
        $language = ($body['language'] ?? 'bn') === 'en' ? 'en' : 'bn';
        $pin = isset($body['pin']) && $body['pin'] !== '' ? trim((string) $body['pin']) : null;

        if (mb_strlen($name) < 2) {
            Response::error('অনুগ্রহ করে আপনার সঠিক নাম লিখুন (কমপক্ষে ২ অক্ষর)', null, 422);
        }
        if (strlen($identifier) < 5) {
            Response::error('সঠিক মোবাইল নম্বর বা ইমেইল দিন', null, 422);
        }
        if (strlen($password) < 6) {
            Response::error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে', null, 422);
        }
        if ($pin !== null && !preg_match('/^\d{4,6}$/', $pin)) {
            Response::error('পিন অবশ্যই ৪ থেকে ৬ সংখ্যার হতে হবে', null, 422);
        }

        $existsStmt = $pdo->prepare('SELECT id FROM users WHERE identifier = :identifier LIMIT 1');
        $existsStmt->execute([':identifier' => $identifier]);
        if ($existsStmt->fetch()) {
            Response::error('এই মোবাইল নম্বর বা ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে', null, 409);
        }

        $pdo->beginTransaction();
        try {
            $insertUser = $pdo->prepare(
                'INSERT INTO users (name, identifier, password_hash, pin_hash, currency, language, timezone)
                 VALUES (:name, :identifier, :password_hash, :pin_hash, :currency, :language, :timezone)'
            );
            $insertUser->execute([
                ':name' => $name,
                ':identifier' => $identifier,
                ':password_hash' => password_hash($password, PASSWORD_DEFAULT),
                ':pin_hash' => $pin !== null ? password_hash($pin, PASSWORD_DEFAULT) : null,
                ':currency' => 'BDT',
                ':language' => $language,
                ':timezone' => $config['timezone'] ?? 'Asia/Dhaka',
            ]);

            $userId = (int) $pdo->lastInsertId();

            // Create default Cash wallet for every new user
            $insertWallet = $pdo->prepare(
                'INSERT INTO wallets (user_id, name, wallet_type, balance)
                 VALUES (:user_id, :name, :wallet_type, :balance)'
            );
            $insertWallet->execute([
                ':user_id' => $userId,
                ':name' => $language === 'en' ? 'Cash in Hand' : 'হাতের নগদ ক্যাশ',
                ':wallet_type' => 'cash',
                ':balance' => '0.00',
            ]);

            $walletId = (int) $pdo->lastInsertId();
            AuditService::log($pdo, $userId, 'wallets', $walletId, 'create', null, [
                'name' => $language === 'en' ? 'Cash in Hand' : 'হাতের নগদ ক্যাশ',
                'wallet_type' => 'cash',
                'balance' => '0.00',
            ]);

            $pdo->commit();

            $userStmt = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
            $userStmt->execute([':id' => $userId]);
            $user = $userStmt->fetch();

            $token = Jwt::encode(
                ['sub' => $userId, 'ver' => (int) $user['token_version']],
                $config['jwt']['secret'],
                (int) $config['jwt']['ttl_seconds']
            );

            Response::success('অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে', [
                'token' => $token,
                'user' => AuthMiddleware::formatSafeUser($user),
                'needs_onboarding' => true,
            ], 201);
        } catch (Throwable $e) {
            $pdo->rollBack();
            throw $e;
        }
    }

    public static function login(PDO $pdo, array $config): never
    {
        $body = Response::getJsonBody();
        $identifier = strtolower(trim((string) ($body['identifier'] ?? '')));
        $password = (string) ($body['password'] ?? '');

        if ($identifier === '' || $password === '') {
            Response::error('মোবাইল/ইমেইল এবং পাসওয়ার্ড উভয়ই দিন', null, 422);
        }

        $stmt = $pdo->prepare('SELECT * FROM users WHERE identifier = :identifier LIMIT 1');
        $stmt->execute([':identifier' => $identifier]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            Response::error('মোবাইল/ইমেইল বা পাসওয়ার্ড সঠিক নয়', null, 401);
        }

        if ((int) $user['is_active'] !== 1) {
            Response::error('এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে', null, 403);
        }

        $token = Jwt::encode(
            ['sub' => (int) $user['id'], 'ver' => (int) $user['token_version']],
            $config['jwt']['secret'],
            (int) $config['jwt']['ttl_seconds']
        );

        Response::success('সফলভাবে লগইন হয়েছে', [
            'token' => $token,
            'user' => AuthMiddleware::formatSafeUser($user),
        ]);
    }

    public static function logoutAll(PDO $pdo, array $user): never
    {
        $stmt = $pdo->prepare('UPDATE users SET token_version = token_version + 1 WHERE id = :id');
        $stmt->execute([':id' => (int) $user['id']]);

        Response::success('সব ডিভাইস থেকে লগআউট সম্পন্ন হয়েছে');
    }

    public static function pinVerify(PDO $pdo, array $user): never
    {
        if (empty($user['pin_hash'])) {
            Response::success('এই অ্যাকাউন্টে কোনো PIN লক চালু নেই', ['unlocked' => true]);
        }

        if (!empty($user['pin_locked_until']) && strtotime($user['pin_locked_until']) > time()) {
            $remaining = strtotime($user['pin_locked_until']) - time();
            Response::error(
                "অনেকবার ভুল PIN দেওয়ার কারণে অ্যাকাউন্ট সাময়িকভাবে লক আছে। {$remaining} সেকেন্ড পর চেষ্টা করুন।",
                ['locked_seconds' => $remaining],
                429
            );
        }

        $body = Response::getJsonBody();
        $pin = trim((string) ($body['pin'] ?? ''));

        if (!preg_match('/^\d{4,6}$/', $pin)) {
            Response::error('৪ থেকে ৬ সংখ্যার সঠিক PIN দিন', null, 422);
        }

        if (!password_verify($pin, $user['pin_hash'])) {
            $attempts = (int) $user['failed_pin_attempts'] + 1;
            if ($attempts >= 5) {
                $stmt = $pdo->prepare(
                    'UPDATE users SET failed_pin_attempts = :attempts, pin_locked_until = DATE_ADD(NOW(), INTERVAL 5 MINUTE) WHERE id = :id'
                );
                $stmt->execute([':attempts' => $attempts, ':id' => (int) $user['id']]);
                Response::error('পরপর ৫ বার ভুল PIN দেওয়ায় ৫ মিনিটের জন্য লক করা হয়েছে', ['locked_seconds' => 300], 429);
            }

            $stmt = $pdo->prepare('UPDATE users SET failed_pin_attempts = :attempts WHERE id = :id');
            $stmt->execute([':attempts' => $attempts, ':id' => (int) $user['id']]);
            $left = 5 - $attempts;
            Response::error("ভুল PIN! আর {$left} বার চেষ্টা করতে পারবেন", ['attempts_left' => $left], 401);
        }

        $resetStmt = $pdo->prepare('UPDATE users SET failed_pin_attempts = 0, pin_locked_until = NULL WHERE id = :id');
        $resetStmt->execute([':id' => (int) $user['id']]);

        Response::success('PIN যাচাই সফল হয়েছে', ['unlocked' => true]);
    }

    public static function getProfile(array $user): never
    {
        Response::success('প্রোফাইল তথ্য', AuthMiddleware::formatSafeUser($user));
    }

    public static function updateProfile(PDO $pdo, array $config, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];

        $name = isset($body['name']) ? trim((string) $body['name']) : $user['name'];
        $language = isset($body['language']) ? ($body['language'] === 'en' ? 'en' : 'bn') : $user['language'];
        $timezone = isset($body['timezone']) ? trim((string) $body['timezone']) : $user['timezone'];
        $monthlyTarget = isset($body['monthly_income_target'])
            ? number_format(max(0, (float) $body['monthly_income_target']), 2, '.', '')
            : number_format((float) $user['monthly_income_target'], 2, '.', '');

        if (mb_strlen($name) < 2) {
            Response::error('নাম কমপক্ষে ২ অক্ষরের হতে হবে', null, 422);
        }
        if (!in_array($timezone, timezone_identifiers_list(), true)) {
            Response::error('সঠিক টাইমজোন দিন', null, 422);
        }

        $pinHash = $user['pin_hash'];
        $passwordHash = null;
        $newToken = null;

        // Handle PIN update / removal
        if (array_key_exists('pin', $body)) {
            $newPin = $body['pin'];
            if ($newPin === null || $newPin === '') {
                $pinHash = null;
            } elseif (preg_match('/^\d{4,6}$/', (string) $newPin)) {
                $pinHash = password_hash((string) $newPin, PASSWORD_DEFAULT);
            } else {
                Response::error('পিন অবশ্যই ৪ থেকে ৬ সংখ্যার হতে হবে', null, 422);
            }
        }

        // Handle password change
        if (!empty($body['new_password'])) {
            $currentPassword = (string) ($body['current_password'] ?? '');
            $newPassword = (string) $body['new_password'];

            $pwdStmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
            $pwdStmt->execute([':id' => $userId]);
            $currentHash = (string) $pwdStmt->fetchColumn();

            if (!password_verify($currentPassword, $currentHash)) {
                Response::error('বর্তমান পাসওয়ার্ড সঠিক নয়', null, 401);
            }
            if (strlen($newPassword) < 6) {
                Response::error('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে', null, 422);
            }
            $passwordHash = password_hash($newPassword, PASSWORD_DEFAULT);
        }

        $sql = 'UPDATE users SET name = :name, language = :language, timezone = :timezone,
                monthly_income_target = :monthly_target, pin_hash = :pin_hash,
                failed_pin_attempts = 0, pin_locked_until = NULL';
        $params = [
            ':name' => $name,
            ':language' => $language,
            ':timezone' => $timezone,
            ':monthly_target' => $monthlyTarget,
            ':pin_hash' => $pinHash,
            ':id' => $userId,
        ];

        if ($passwordHash !== null) {
            $sql .= ', password_hash = :password_hash, token_version = token_version + 1';
            $params[':password_hash'] = $passwordHash;
        }
        $sql .= ' WHERE id = :id';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        $freshStmt = $pdo->prepare('SELECT * FROM users WHERE id = :id LIMIT 1');
        $freshStmt->execute([':id' => $userId]);
        $updatedUser = $freshStmt->fetch();

        if ($passwordHash !== null) {
            $newToken = Jwt::encode(
                ['sub' => $userId, 'ver' => (int) $updatedUser['token_version']],
                $config['jwt']['secret'],
                (int) $config['jwt']['ttl_seconds']
            );
        }

        $resData = ['user' => AuthMiddleware::formatSafeUser($updatedUser)];
        if ($newToken !== null) {
            $resData['token'] = $newToken;
        }

        Response::success('প্রোফাইল সফলভাবে আপডেট হয়েছে', $resData);
    }
}

<?php

declare(strict_types=1);

class NotificationService
{
    public static function send(
        PDO $pdo,
        int $businessId,
        string $targetRole,
        ?int $targetUserId,
        string $type,
        string $titleBn,
        string $titleEn,
        string $messageBn,
        string $messageEn,
        ?string $link = null
    ): void {
        try {
            $stmt = $pdo->prepare(
                'INSERT INTO notifications (
                    business_id, target_role, target_user_id, type,
                    title_bn, title_en, message_bn, message_en, link
                ) VALUES (
                    :biz, :role, :uid, :type,
                    :tbn, :ten, :mbn, :men, :link
                )'
            );
            $stmt->execute([
                ':biz'  => $businessId,
                ':role' => $targetRole,
                ':uid'  => $targetUserId,
                ':type' => $type,
                ':tbn'  => $titleBn,
                ':ten'  => $titleEn,
                ':mbn'  => $messageBn,
                ':men'  => $messageEn,
                ':link' => $link,
            ]);

            self::triggerPusher($businessId, $targetRole, $targetUserId, [
                'type'       => $type,
                'title_bn'   => $titleBn,
                'title_en'   => $titleEn,
                'message_bn' => $messageBn,
                'message_en' => $messageEn,
                'link'       => $link,
                'created_at' => date('Y-m-d H:i:s'),
            ]);
        } catch (Throwable $e) {
            // Never break main transaction if notifications table is not yet migrated
        }
    }

    private static function triggerPusher(int $businessId, string $targetRole, ?int $targetUserId, array $data): void
    {
        $appId   = (string) Config::get('PUSHER_APP_ID', (string) ($_ENV['PUSHER_APP_ID'] ?? getenv('PUSHER_APP_ID') ?: ''));
        $key     = (string) Config::get('PUSHER_KEY', (string) ($_ENV['PUSHER_KEY'] ?? getenv('PUSHER_KEY') ?: ''));
        $secret  = (string) Config::get('PUSHER_SECRET', (string) ($_ENV['PUSHER_SECRET'] ?? getenv('PUSHER_SECRET') ?: ''));
        $cluster = (string) Config::get('PUSHER_CLUSTER', (string) ($_ENV['PUSHER_CLUSTER'] ?? getenv('PUSHER_CLUSTER') ?: 'ap2'));
        if ($appId === '' || $key === '' || $secret === '' || !function_exists('curl_init')) {
            return;
        }

        $channel = $targetRole === 'admin'
            ? "private-sunamshop-admin-{$businessId}"
            : 'private-sunamshop-user-' . (int) $targetUserId;
        $body = json_encode(['name' => 'notification', 'channel' => $channel, 'data' => json_encode($data)]);
        if ($body === false) {
            return;
        }

        $path = "/apps/{$appId}/events";
        $qs   = 'auth_key=' . $key . '&auth_timestamp=' . time() . '&auth_version=1.0&body_md5=' . md5($body);
        $sig  = hash_hmac('sha256', "POST\n{$path}\n{$qs}", $secret);
        $url  = "https://api-{$cluster}.pusher.com{$path}?{$qs}&auth_signature={$sig}";

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST           => true,
            CURLOPT_POSTFIELDS     => $body,
            CURLOPT_HTTPHEADER     => ['Content-Type: application/json'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT        => 2,
        ]);
        curl_exec($ch);
        curl_close($ch);
    }
}

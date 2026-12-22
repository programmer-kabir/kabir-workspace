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
        } catch (Throwable $e) {
            // Never break main transaction if notifications table is not yet migrated
        }
    }
}

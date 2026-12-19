<?php

declare(strict_types=1);

/**
 * Shared User & RBAC model queries.
 */
final class UserModel
{
    public static function findByLogin(string $login): ?array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.*, r.name AS role_name, r.display_name AS role_display_name
             FROM users u
             LEFT JOIN roles r ON r.id = u.role_id
             WHERE (u.username = :u1 OR u.email = :u2)
             LIMIT 1'
        );
        $stmt->execute([':u1' => $login, ':u2' => $login]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function findById(int $id): ?array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.*, r.name AS role_name, r.display_name AS role_display_name
             FROM users u
             LEFT JOIN roles r ON r.id = u.role_id
             WHERE u.id = :id
             LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public static function permissionsForRole(?int $roleId, ?string $roleName): array
    {
        if ($roleName === 'admin') {
            return ['*'];
        }
        if (!$roleId) {
            return [];
        }

        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT p.name
             FROM role_has_permissions rhp
             INNER JOIN permissions p ON p.id = rhp.permission_id
             WHERE rhp.role_id = :role_id'
        );
        $stmt->execute([':role_id' => $roleId]);
        return array_column($stmt->fetchAll(), 'name');
    }

    public static function businessContext(int $businessId): array
    {
        $pdo = Database::connection();

        $bizStmt = $pdo->prepare('SELECT * FROM businesses WHERE id = :id LIMIT 1');
        $bizStmt->execute([':id' => $businessId]);
        $business = $bizStmt->fetch() ?: null;

        $locStmt = $pdo->prepare('SELECT id, location_id, name, landmark, city, country FROM business_locations WHERE business_id = :id AND is_active = 1');
        $locStmt->execute([':id' => $businessId]);
        $locations = $locStmt->fetchAll();

        if ($business) {
            $sysStmt = $pdo->prepare(
                'SELECT settings_json FROM business_settings WHERE business_id = :id AND setting_group = "system" LIMIT 1'
            );
            $sysStmt->execute([':id' => $businessId]);
            $sysRaw = $sysStmt->fetchColumn();
            $sysCfg = is_string($sysRaw) ? (json_decode($sysRaw, true) ?? []) : [];
            if (!empty($sysCfg['theme_config']) && is_array($sysCfg['theme_config'])) {
                $business['theme_config'] = $sysCfg['theme_config'];
            }
        }

        return [
            'business'  => $business,
            'locations' => $locations,
        ];
    }

    public static function sanitize(array $user): array
    {
        unset($user['password']);
        foreach (['location_ids_json', 'more_info_json', 'bank_details_json', 'hrm_details_json'] as $jsonCol) {
            if (isset($user[$jsonCol]) && is_string($user[$jsonCol])) {
                $user[$jsonCol] = json_decode($user[$jsonCol], true) ?? [];
            }
        }
        return $user;
    }
}

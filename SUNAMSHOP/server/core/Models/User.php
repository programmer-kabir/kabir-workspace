<?php

declare(strict_types=1);

/**
 * Shared User & RBAC model queries.
 */
final class UserModel
{
    public static function attachRoles(PDO $pdo, array $row): array
    {
        $stmt = $pdo->prepare(
            "SELECT r.id, r.name, r.display_name
             FROM user_roles ur
             INNER JOIN roles r ON r.id = ur.role_id
             WHERE ur.user_id = :uid
             ORDER BY
               CASE
                 WHEN r.name = 'admin' THEN 1
                 WHEN r.name = 'cashier' THEN 2
                 WHEN r.name NOT IN ('investor', 'customer') THEN 3
                 WHEN r.name = 'investor' THEN 4
                 ELSE 5
               END,
               ur.id ASC"
        );
        $stmt->execute([':uid' => (int) $row['id']]);
        $roles = $stmt->fetchAll(PDO::FETCH_ASSOC) ?: [];
        $row['roles'] = $roles;
        $row['role_ids'] = array_map(static fn(array $r): int => (int) $r['id'], $roles);
        $row['role_names'] = array_map(static fn(array $r): string => (string) $r['name'], $roles);
        $row['role_id'] = isset($roles[0]) ? (int) $roles[0]['id'] : null;
        $row['role_name'] = isset($roles[0]) ? (string) $roles[0]['name'] : null;
        $row['role_display_name'] = isset($roles[0]) ? (string) ($roles[0]['display_name'] ?? $roles[0]['name']) : null;
        return $row;
    }

    public static function findByLogin(string $login): ?array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.*, sp.cmmsn_percent, sp.max_sales_discount_percent, sp.selected_contacts,
                    sp.location_ids_json, sp.more_info_json, sp.bank_details_json, sp.hrm_details_json
             FROM users u
             LEFT JOIN staff_profiles sp ON sp.user_id = u.id
             WHERE (u.username = :u1 OR u.email = :u2 OR u.phone = :u3)
             LIMIT 1'
        );
        $stmt->execute([':u1' => $login, ':u2' => $login, ':u3' => $login]);
        $row = $stmt->fetch();
        return $row ? self::attachRoles($pdo, $row) : null;
    }

    public static function findById(int $id): ?array
    {
        $pdo = Database::connection();
        $stmt = $pdo->prepare(
            'SELECT u.*, sp.cmmsn_percent, sp.max_sales_discount_percent, sp.selected_contacts,
                    sp.location_ids_json, sp.more_info_json, sp.bank_details_json, sp.hrm_details_json
             FROM users u
             LEFT JOIN staff_profiles sp ON sp.user_id = u.id
             WHERE u.id = :id
             LIMIT 1'
        );
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();
        return $row ? self::attachRoles($pdo, $row) : null;
    }

    public static function permissionsForRole(?int $roleId, ?string $roleName, ?int $userId = null): array
    {
        if ($roleName === 'admin') {
            return ['*'];
        }
        $pdo = Database::connection();
        if ($userId !== null) {
            $rStmt = $pdo->prepare(
                'SELECT r.name FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = :uid'
            );
            $rStmt->execute([':uid' => $userId]);
            $roleNames = array_column($rStmt->fetchAll(), 'name');
            if (in_array('admin', $roleNames, true)) {
                return ['*'];
            }
            $stmt = $pdo->prepare(
                'SELECT DISTINCT p.name
                 FROM user_roles ur
                 INNER JOIN role_has_permissions rhp ON rhp.role_id = ur.role_id
                 INNER JOIN permissions p ON p.id = rhp.permission_id
                 WHERE ur.user_id = :uid'
            );
            $stmt->execute([':uid' => $userId]);
            return array_column($stmt->fetchAll(), 'name');
        }
        if (!$roleId) {
            return [];
        }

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

    /**
     * Guarantee the user always holds the `customer` role in `user_roles`.
     */
    public static function ensureCustomerRole(PDO $pdo, int $userId, int $businessId = 1): void
    {
        if ($userId <= 0) {
            return;
        }
        $rStmt = $pdo->prepare("SELECT id FROM roles WHERE name = 'customer' AND business_id = :biz LIMIT 1");
        $rStmt->execute([':biz' => $businessId]);
        $custRoleId = (int) ($rStmt->fetchColumn() ?: 0);
        if ($custRoleId <= 0) {
            $custRoleId = (int) ($pdo->query("SELECT id FROM roles WHERE name = 'customer' LIMIT 1")->fetchColumn() ?: 0);
        }
        if ($custRoleId > 0) {
            $pdo->prepare('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (:uid, :rid)')
                ->execute([':uid' => $userId, ':rid' => $custRoleId]);
        }
    }

    /**
     * Guarantee the user has a linked `customer` row in `contacts` (reuses/links an unlinked match by mobile/email).
     */
    public static function ensureCustomerContact(PDO $pdo, int $userId, array $hint = []): int
    {
        if ($userId <= 0) {
            return 0;
        }

        $uStmt = $pdo->prepare('SELECT id, business_id, prefix, first_name, last_name, phone, email FROM users WHERE id = :id LIMIT 1');
        $uStmt->execute([':id' => $userId]);
        $u = $uStmt->fetch(PDO::FETCH_ASSOC);
        if (!$u) {
            return 0;
        }

        $bizId  = (int) ($u['business_id'] ?: 1);
        $mobile = trim((string) ($hint['mobile'] ?? $hint['phone'] ?? $u['phone'] ?? ''));
        $email  = trim((string) ($hint['email'] ?? $u['email'] ?? ''));
        $addr   = trim((string) ($hint['address'] ?? ''));
        $prefix = trim((string) ($u['prefix'] ?? ''));
        $first  = trim((string) ($hint['first_name'] ?? $u['first_name'] ?? 'Customer'));
        $last   = trim((string) ($hint['last_name'] ?? $u['last_name'] ?? ''));
        $full   = trim(implode(' ', array_filter([$prefix, $first, $last])));
        if ($full === '') {
            $full = $first !== '' ? $first : 'Customer';
        }

        // 1. Already linked to this user?
        $cStmt = $pdo->prepare('SELECT id, type, address_line_1, email, mobile FROM contacts WHERE business_id = :biz AND user_id = :uid LIMIT 1');
        $cStmt->execute([':biz' => $bizId, ':uid' => $userId]);
        $existing = $cStmt->fetch(PDO::FETCH_ASSOC);
        if ($existing) {
            $newType = $existing['type'] === 'supplier' ? 'both' : $existing['type'];
            if ($newType !== $existing['type'] || ($existing['mobile'] === null && $mobile !== '') || ($existing['email'] === null && $email !== '')) {
                $pdo->prepare(
                    'UPDATE contacts
                     SET type = :type,
                         mobile = COALESCE(NULLIF(mobile, ""), :mobile),
                         email = COALESCE(NULLIF(email, ""), :email),
                         address_line_1 = COALESCE(NULLIF(address_line_1, ""), :addr)
                     WHERE id = :id'
                )->execute([
                    ':type'   => $newType,
                    ':mobile' => $mobile !== '' ? $mobile : null,
                    ':email'  => $email !== '' ? $email : null,
                    ':addr'   => $addr !== '' ? $addr : null,
                    ':id'     => (int) $existing['id'],
                ]);
            }
            return (int) $existing['id'];
        }

        // 2. Match existing unlinked (or orphaned user_id) contact by mobile or email
        if ($mobile !== '' || $email !== '') {
            $matchClauses = [];
            $matchParams = [':biz' => $bizId];
            if ($mobile !== '') {
                $matchClauses[] = 'c.mobile = :m';
                $matchParams[':m'] = $mobile;
            }
            if ($email !== '') {
                $matchClauses[] = 'c.email = :e';
                $matchParams[':e'] = $email;
            }
            $mStmt = $pdo->prepare(
                'SELECT c.id, c.type
                 FROM contacts c
                 LEFT JOIN users ou ON ou.id = c.user_id
                 WHERE c.business_id = :biz
                   AND (c.user_id IS NULL OR ou.id IS NULL)
                   AND (' . implode(' OR ', $matchClauses) . ')
                 LIMIT 1'
            );
            $mStmt->execute($matchParams);
            $matched = $mStmt->fetch(PDO::FETCH_ASSOC);
            if ($matched) {
                $newType = $matched['type'] === 'supplier' ? 'both' : $matched['type'];
                $pdo->prepare('UPDATE contacts SET user_id = :uid, type = :type WHERE id = :id')
                    ->execute([':uid' => $userId, ':type' => $newType, ':id' => (int) $matched['id']]);
                return (int) $matched['id'];
            }
        }

        // 3. Create new customer contact with next unique COxxxx code
        $maxStmt = $pdo->prepare(
            "SELECT MAX(CAST(SUBSTRING(contact_id, 3) AS UNSIGNED))
             FROM contacts
             WHERE business_id = :biz AND contact_id REGEXP '^CO[0-9]+$'"
        );
        $maxStmt->execute([':biz' => $bizId]);
        $nextNum = ((int) $maxStmt->fetchColumn()) + 1;
        do {
            $contactCode = 'CO' . str_pad((string) $nextNum, 4, '0', STR_PAD_LEFT);
            $chk = $pdo->prepare('SELECT id FROM contacts WHERE business_id = :biz AND contact_id = :cid LIMIT 1');
            $chk->execute([':biz' => $bizId, ':cid' => $contactCode]);
            if (!$chk->fetch()) {
                break;
            }
            $nextNum++;
        } while (true);

        $ins = $pdo->prepare(
            "INSERT INTO contacts (
                business_id, user_id, type, contact_id, prefix, first_name, last_name, name,
                email, mobile, address_line_1, is_active, created_by
             ) VALUES (
                :biz, :uid, 'customer', :cid, :prefix, :fn, :ln, :name,
                :email, :mobile, :addr, 1, :created_by
             )"
        );
        $ins->execute([
            ':biz'        => $bizId,
            ':uid'        => $userId,
            ':cid'        => $contactCode,
            ':prefix'     => $prefix !== '' ? $prefix : null,
            ':fn'         => $first,
            ':ln'         => $last !== '' ? $last : null,
            ':name'       => $full,
            ':email'      => $email !== '' ? $email : null,
            ':mobile'     => $mobile !== '' ? $mobile : null,
            ':addr'       => $addr !== '' ? $addr : null,
            ':created_by' => isset($hint['created_by']) ? (int) $hint['created_by'] : null,
        ]);

        return (int) $pdo->lastInsertId();
    }

    /**
     * Guarantee every user in the system has both the `customer` role and a linked `contacts` customer profile.
     */
    public static function ensureCustomerAccess(PDO $pdo, int $userId, array $hint = []): int
    {
        $bizId = isset($hint['business_id']) ? (int) $hint['business_id'] : 1;
        self::ensureCustomerRole($pdo, $userId, $bizId);
        return self::ensureCustomerContact($pdo, $userId, $hint);
    }
}

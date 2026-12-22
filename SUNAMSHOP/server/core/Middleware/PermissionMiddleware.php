<?php

declare(strict_types=1);

/**
 * Extensible RBAC permission guard (Admin has '*', Cashier/custom roles check exact keys).
 */
final class PermissionMiddleware
{
    public static function requirePermission(array $user, string $permission): void
    {
        $perms = $user['permissions'] ?? [];
        if (in_array('*', $perms, true) || in_array($permission, $perms, true)) {
            return;
        }

        Response::error("Forbidden: missing permission '{$permission}'.", 403);
    }

    public static function requireAnyPermission(array $user, array $permissions): void
    {
        $perms = $user['permissions'] ?? [];
        if (in_array('*', $perms, true)) {
            return;
        }
        foreach ($permissions as $permission) {
            if (in_array($permission, $perms, true)) {
                return;
            }
        }

        Response::error('Forbidden: missing required permission (' . implode(' or ', $permissions) . ').', 403);
    }
}

<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;

final class AdminSystemController
{
    public function settings(Request $request): void
    {
        $db = Database::getConnection();
        $rows = $db->query('SELECT * FROM settings ORDER BY id ASC')->fetchAll();
        Response::success($rows, 'Store settings retrieved successfully.');
    }

    public function updateSettings(Request $request): void
    {
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;
        $updates = $request->input('settings', []);
        if (!is_array($updates) || empty($updates)) {
            Response::error('সেটিংস ডাটা আবশ্যক।', 422);
            return;
        }

        $db = Database::getConnection();
        $stmt = $db->prepare('UPDATE settings SET setting_value = ? WHERE setting_key = ?');
        foreach ($updates as $key => $val) {
            $stmt->execute([(string)$val, (string)$key]);
        }

        AuditLogger::log($db, $adminId, 'SETTINGS_UPDATED', $updates);
        Response::success(null, 'স্টোর সেটিংস সংরক্ষণ করা হয়েছে।');
    }

    public function auditLogs(Request $request): void
    {
        $limit = min(200, max(1, (int)$request->getQuery('limit', 50)));
        $db = Database::getConnection();
        $stmt = $db->query(
            "SELECT al.*, u.full_name as actor_name, u.phone as actor_phone
             FROM audit_logs al
             LEFT JOIN users u ON al.user_id = u.id
             ORDER BY al.id DESC
             LIMIT $limit"
        );
        Response::success($stmt->fetchAll(), 'Audit logs retrieved successfully.');
    }
}

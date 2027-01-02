<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'settings.manage');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$input      = Response::requestJson();
$code       = trim((string) ($input['access_code'] ?? ''));

$expectedCode = (string) Config::get('MODULE_ACCESS_CODE', '1234');
if ($code === '' || !hash_equals($expectedCode, $code)) {
    Response::error('Invalid module access code.', 403);
}

$unlockedUntil = time() + 600; // 10 minutes
$pdo->prepare(
    'INSERT INTO business_settings (business_id, setting_group, settings_json)
     VALUES (:biz, "modules_access", :json)
     ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json)'
)->execute([
    ':biz'  => $businessId,
    ':json' => json_encode(['unlocked_until' => $unlockedUntil]),
]);

Response::json([
    'modules_unlocked' => true,
    'unlocked_until'   => $unlockedUntil,
    'message'          => 'Modules unlocked for 10 minutes.',
]);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'customer.view');

$input      = Response::requestJson();
$contactIds = array_values(array_filter(array_map('intval', (array) ($input['contact_ids'] ?? []))));
$message    = trim((string) ($input['message'] ?? ''));

if (empty($contactIds) || $message === '') {
    Response::error('Select contacts and enter SMS message.', 422);
}

$pdo = Database::connection();
$pdo->prepare(
    'INSERT INTO activity_logs (business_id, user_id, subject_type, action, description, properties_json)
     VALUES (:biz, :uid, :subj, "promotional_sms", :desc, :props)'
)->execute([
    ':biz'   => $authUser['business_id'],
    ':uid'   => $authUser['id'],
    ':subj'  => 'App\\Contact',
    ':desc'  => 'Queued promotional SMS for ' . count($contactIds) . ' contact(s)',
    ':props' => json_encode(['contact_ids' => $contactIds, 'message' => $message], JSON_UNESCAPED_UNICODE),
]);

Response::json([
    'queued_count' => count($contactIds),
    'message'      => 'Promotional SMS queued.',
]);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$businessId = (int) $authUser['business_id'];

$socketId    = trim((string) ($_POST['socket_id'] ?? ''));
$channelName = trim((string) ($_POST['channel_name'] ?? ''));

if ($socketId === '' || $channelName === '') {
    $json        = Response::requestJson();
    $socketId    = $socketId !== '' ? $socketId : trim((string) ($json['socket_id'] ?? ''));
    $channelName = $channelName !== '' ? $channelName : trim((string) ($json['channel_name'] ?? ''));
}

$expectedChannel = "private-sunamshop-admin-{$businessId}";
if ($socketId === '' || $channelName !== $expectedChannel) {
    Response::error('Forbidden channel subscription.', 403);
}

$key    = (string) Config::get('PUSHER_KEY', (string) ($_ENV['PUSHER_KEY'] ?? getenv('PUSHER_KEY') ?: ''));
$secret = (string) Config::get('PUSHER_SECRET', (string) ($_ENV['PUSHER_SECRET'] ?? getenv('PUSHER_SECRET') ?: ''));
if ($key === '' || $secret === '') {
    Response::error('Realtime service is not configured.', 503);
}

$sig = hash_hmac('sha256', "{$socketId}:{$channelName}", $secret);
header('Content-Type: application/json; charset=utf-8');
echo json_encode(['auth' => "{$key}:{$sig}"]);
exit;

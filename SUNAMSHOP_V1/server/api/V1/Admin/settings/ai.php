<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$businessId = (int) $authUser['business_id'];
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();

function parseApiKeys(?string $raw): array
{
    $raw = trim((string) $raw);
    if ($raw === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (is_array($decoded)) {
        return array_values(array_unique(array_filter(array_map('trim', $decoded))));
    }
    // Fallback for plain string or newline/comma-separated keys
    $parts = preg_split('/[\r\n,]+/', $raw) ?: [];
    return array_values(array_unique(array_filter(array_map('trim', $parts))));
}

function maskApiKey(string $key): string
{
    $len = strlen($key);
    if ($len <= 10) {
        return str_repeat('*', max(4, $len));
    }
    return substr($key, 0, 6) . str_repeat('*', min(12, $len - 10)) . substr($key, -4);
}

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['settings.manage', 'investor.view', 'investor.manage']);

    $stmt = $pdo->prepare('SELECT provider, model_name, api_key, is_enabled, updated_at FROM ai_settings WHERE business_id = :biz LIMIT 1');
    $stmt->execute([':biz' => $businessId]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);

    $keys     = parseApiKeys($row['api_key'] ?? '');
    $previews = array_map(static fn(string $k, int $i): array => [
        'index'   => $i,
        'preview' => maskApiKey($k),
    ], $keys, array_keys($keys));

    Response::json([
        'provider'        => $row['provider'] ?? 'gemini',
        'model_name'      => $row['model_name'] ?? 'gemini-3.5-flash-lite',
        'is_enabled'      => (bool) ($row['is_enabled'] ?? false),
        'has_api_key'     => !empty($keys),
        'key_count'       => count($keys),
        'api_keys'        => $previews,
        'api_key_preview' => $previews[0]['preview'] ?? '',
        'updated_at'      => $row['updated_at'] ?? null,
    ]);
}

if ($method === 'POST' || $method === 'PUT') {
    PermissionMiddleware::requirePermission($authUser, 'settings.manage');

    $input     = Response::requestJson();
    $provider  = trim((string) ($input['provider'] ?? 'gemini')) ?: 'gemini';
    $modelName = trim((string) ($input['model_name'] ?? 'gemini-3.5-flash-lite')) ?: 'gemini-3.5-flash-lite';
    $isEnabled = !empty($input['is_enabled']) ? 1 : 0;

    $existingStmt = $pdo->prepare('SELECT api_key FROM ai_settings WHERE business_id = :biz LIMIT 1');
    $existingStmt->execute([':biz' => $businessId]);
    $keys = parseApiKeys((string) ($existingStmt->fetchColumn() ?: ''));

    // Remove a single key by index if requested
    if (isset($input['remove_index']) && is_numeric($input['remove_index'])) {
        $rmIdx = (int) $input['remove_index'];
        if (isset($keys[$rmIdx])) {
            array_splice($keys, $rmIdx, 1);
        }
    }

    // Clear all keys if requested
    if (!empty($input['clear_api_key'])) {
        $keys = [];
    }

    // Append new keys (supports multi-line textarea `api_keys_text` or single `api_key`)
    $rawNew = (string) ($input['api_keys_text'] ?? $input['api_key'] ?? '');
    if (trim($rawNew) !== '') {
        $added = parseApiKeys($rawNew);
        $keys  = array_values(array_unique(array_merge($keys, $added)));
    }

    $storedJson = !empty($keys) ? json_encode($keys, JSON_UNESCAPED_SLASHES) : null;

    $pdo->prepare(
        'INSERT INTO ai_settings (business_id, provider, model_name, api_key, is_enabled)
         VALUES (:biz, :prov1, :mod1, :key1, :en1)
         ON DUPLICATE KEY UPDATE
           provider = :prov2,
           model_name = :mod2,
           api_key = :key2,
           is_enabled = :en2'
    )->execute([
        ':biz'   => $businessId,
        ':prov1' => $provider,
        ':prov2' => $provider,
        ':mod1'  => $modelName,
        ':mod2'  => $modelName,
        ':key1'  => $storedJson,
        ':key2'  => $storedJson,
        ':en1'   => $isEnabled,
        ':en2'   => $isEnabled,
    ]);

    $previews = array_map(static fn(string $k, int $i): array => [
        'index'   => $i,
        'preview' => maskApiKey($k),
    ], $keys, array_keys($keys));

    Response::json([
        'message'    => 'AI settings saved to database.',
        'provider'   => $provider,
        'model_name' => $modelName,
        'is_enabled' => (bool) $isEnabled,
        'has_api_key'=> !empty($keys),
        'key_count'  => count($keys),
        'api_keys'   => $previews,
    ]);
}

Response::error('Method not allowed.', 405);

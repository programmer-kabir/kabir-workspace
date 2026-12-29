<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$businessId = (int) $authUser['business_id'];
PermissionMiddleware::requireAnyPermission($authUser, ['investor.manage', 'settings.manage']);

$pdo  = Database::connection();
$stmt = $pdo->prepare('SELECT provider, model_name, api_key, is_enabled FROM ai_settings WHERE business_id = :biz LIMIT 1');
$stmt->execute([':biz' => $businessId]);
$ai = $stmt->fetch(PDO::FETCH_ASSOC);

$rawKeys = trim((string) ($ai['api_key'] ?? ''));
$keys    = [];
if ($rawKeys !== '') {
    $decoded = json_decode($rawKeys, true);
    if (is_array($decoded)) {
        $keys = array_values(array_filter(array_map('trim', $decoded)));
    } else {
        $keys = array_values(array_filter(array_map('trim', preg_split('/[\r\n,]+/', $rawKeys) ?: [])));
    }
}

if (!$ai || !(int) $ai['is_enabled'] || empty($keys)) {
    Response::error('AI scanning is not enabled or no API key is configured in AI Settings.', 422);
}

if (empty($_FILES['image']) || ($_FILES['image']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    Response::error('Please upload an image file (NID, Passport, or Document).', 422);
}

$maxBytes = 5 * 1024 * 1024;
$size     = (int) ($_FILES['image']['size'] ?? 0);
if ($size <= 0 || $size > $maxBytes) {
    Response::error('Image size must be between 1 byte and 5 MB.', 422);
}

$tmpPath = $_FILES['image']['tmp_name'];
$finfo   = finfo_open(FILEINFO_MIME_TYPE);
$mime    = $finfo ? finfo_file($finfo, $tmpPath) : 'image/jpeg';
if ($finfo) {
    finfo_close($finfo);
}

if (!in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
    Response::error('Only JPG, PNG, or WEBP images are supported for AI scan.', 422);
}

$base64 = base64_encode((string) file_get_contents($tmpPath));
$model  = preg_replace('/[^a-zA-Z0-9._-]/', '', (string) $ai['model_name']) ?: 'gemini-2.5-flash';

$prompt = "You are reading a Bangladeshi NID card, Passport, or identity document image (even if it is rotated or slightly tilted). "
        . "Extract these fields as JSON with exact keys: "
        . "doc_type (nid|passport|other), full_name (string), guardian_name (father or husband name, string), "
        . "nid_number (digits only, or passport number, string), address (string), "
        . "is_readable (boolean), rotation_hint (0|90|180|270), notes (short string). "
        . "If any field is not visible in the image, return an empty string for that field.";

$payload = json_encode([
    'contents' => [
        [
            'parts' => [
                ['text' => $prompt],
                [
                    'inlineData' => [
                        'mimeType' => $mime,
                        'data'     => $base64,
                    ],
                ],
            ],
        ],
    ],
    'generationConfig' => [
        'responseMimeType' => 'application/json',
        'temperature'      => 0.1,
    ],
]);

$lastError = 'AI request failed.';
$respData  = null;
$keyUsed   = 0;

// Try configured API keys in order; automatically fall back on quota/rate-limit/key errors
foreach ($keys as $idx => $apiKey) {
    $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";
    $ch  = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_POST           => true,
        CURLOPT_HTTPHEADER     => ['Content-Type: application/json', 'x-goog-api-key: ' . $apiKey],
        CURLOPT_POSTFIELDS     => $payload,
        CURLOPT_TIMEOUT        => 30,
    ]);
    $rawResp  = curl_exec($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $curlErr  = curl_error($ch);
    curl_close($ch);

    if ($curlErr !== '') {
        $lastError = "AI network error: {$curlErr}";
        continue;
    }

    $decoded = json_decode((string) $rawResp, true);
    if ($httpCode >= 200 && $httpCode < 300) {
        $respData = $decoded;
        $keyUsed  = $idx + 1;
        break;
    }

    $lastError = $decoded['error']['message'] ?? "AI API returned HTTP {$httpCode}";
}

if ($respData === null) {
    Response::error($lastError, 422);
}

$text   = $respData['candidates'][0]['content']['parts'][0]['text'] ?? '{}';
$parsed = json_decode((string) $text, true);
if (!is_array($parsed)) {
    $parsed = ['notes' => (string) $text];
}

Response::json([
    'model'     => $model,
    'key_used'  => $keyUsed,
    'extracted' => [
        'doc_type'      => (string) ($parsed['doc_type'] ?? 'other'),
        'full_name'     => (string) ($parsed['full_name'] ?? ''),
        'guardian_name' => (string) ($parsed['guardian_name'] ?? ''),
        'nid_number'    => (string) ($parsed['nid_number'] ?? ''),
        'address'       => (string) ($parsed['address'] ?? ''),
        'is_readable'   => (bool) ($parsed['is_readable'] ?? true),
        'rotation_hint' => (int) ($parsed['rotation_hint'] ?? 0),
        'notes'         => (string) ($parsed['notes'] ?? ''),
    ],
]);

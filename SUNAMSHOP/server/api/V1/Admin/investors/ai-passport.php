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
    Response::error('AI is not enabled or no API key is configured in AI Settings.', 422);
}

if (empty($_FILES['image']) || ($_FILES['image']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    Response::error('Please upload a portrait photo first.', 422);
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
    Response::error('Only JPG, PNG, or WEBP images are supported.', 422);
}

$base64 = base64_encode((string) file_get_contents($tmpPath));

$imageModels = [
    'gemini-2.5-flash-image',
    'gemini-3.1-flash-lite-image',
    'gemini-3.1-flash-image',
    'gemini-nano-banana-2.1',
    'gemini-3-pro-image',
];
$configuredModel = preg_replace('/[^a-zA-Z0-9._-]/', '', (string) $ai['model_name']);
if (in_array($configuredModel, $imageModels, true)) {
    $candidateModels = array_values(array_unique(array_merge([$configuredModel], $imageModels)));
} else {
    $candidateModels = $imageModels;
}

$prompt = "Convert this person's photo into a clean, sharp, studio-quality official passport-size photograph (vertical 3:4 portrait framing, centered head and shoulders facing straight forward) on a pure solid white (#FFFFFF) background. "
        . "Strictly preserve the exact face, facial features, skin tone, hair, and identity of the person without altering their face. "
        . "Detect whether the person is male or female: "
        . "if male, dress him in a neat, formal dark navy/charcoal suit coat, crisp white collared shirt, and matching formal tie; "
        . "if female, dress her in neat, modest official formal attire suitable for an official ID/passport photo (such as a formal dark blazer over a crisp collared blouse or neat formal official wear). "
        . "Ensure even, natural studio lighting with zero shadows on the pure white background.";

$lastError = 'AI passport generation failed.';
$outImage  = null;
$outMime   = 'image/png';
$usedModel = '';
$keyUsed   = 0;

foreach ($keys as $idx => $apiKey) {
    foreach ($candidateModels as $model) {
        // 1. Try generateContent endpoint with IMAGE modality
        $gcPayload = json_encode([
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
                'responseModalities' => ['IMAGE'],
            ],
        ]);

        $ch = curl_init("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent");
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST           => true,
            CURLOPT_HTTPHEADER     => ['Content-Type: application/json', 'x-goog-api-key: ' . $apiKey],
            CURLOPT_POSTFIELDS     => $gcPayload,
            CURLOPT_TIMEOUT        => 60,
        ]);
        $rawResp  = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr  = curl_error($ch);
        curl_close($ch);

        if ($curlErr === '' && $httpCode >= 200 && $httpCode < 300) {
            $decoded = json_decode((string) $rawResp, true);
            foreach ((array) ($decoded['candidates'][0]['content']['parts'] ?? []) as $part) {
                $inline = $part['inlineData'] ?? $part['inline_data'] ?? null;
                if (is_array($inline) && !empty($inline['data'])) {
                    $outImage  = (string) $inline['data'];
                    $outMime   = (string) ($inline['mimeType'] ?? $inline['mime_type'] ?? 'image/png');
                    $usedModel = $model;
                    $keyUsed   = $idx + 1;
                    break 3;
                }
            }
        } elseif ($rawResp) {
            $decoded   = json_decode((string) $rawResp, true);
            $lastError = $decoded['error']['message'] ?? "AI API returned HTTP {$httpCode}";
        }
    }
}

if ($outImage === null) {
    if (stripos($lastError, 'Free Tier') !== false || stripos($lastError, 'limit: 0') !== false) {
        $lastError = 'Google AI Free Tier-এ Image Generation লিমিট 0 থাকে। AI Studio (aistudio.google.com)-এ Billing চালু করে Paid/Tier-1 API Key ব্যবহার করুন (অথবা NID Scan-এর জন্য Free Tier কাজ করবে)।';
    }
    Response::error($lastError, 422);
}

Response::json([
    'model'        => $usedModel,
    'key_used'     => $keyUsed,
    'mime_type'    => $outMime,
    'image_base64' => $outImage,
]);

<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

/**
 * Converts Bengali numerals (০-৯) to ASCII digits (0-9) and strips non-digits.
 */
function normalize_nid_digits(string $raw): string
{
    $bn = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
    $en = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    $converted = str_replace($bn, $en, $raw);
    return preg_replace('/\D+/', '', $converted) ?? '';
}

/**
 * Validates an uploaded image file and converts it into a Gemini inlineData part.
 *
 * @throws RuntimeException
 */
function build_gemini_image_part(array $file): array
{
    if (($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
        throw new RuntimeException('ছবি আপলোড সম্পন্ন হয়নি।');
    }

    $tmpPath = (string) ($file['tmp_name'] ?? '');
    if ($tmpPath === '' || !is_uploaded_file($tmpPath)) {
        throw new RuntimeException('অবৈধ ফাইল রেফারেন্স।');
    }

    $size = (int) ($file['size'] ?? 0);
    if ($size <= 0 || $size > 4194304) {
        throw new RuntimeException('প্রতিটি NID ছবির সাইজ ৪ মেগাবাইটের কম হতে হবে।');
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($tmpPath);
    if (!is_string($mime) || !in_array($mime, ['image/jpeg', 'image/png', 'image/webp'], true)) {
        throw new RuntimeException('শুধুমাত্র JPG, PNG অথবা WEBP ছবি ব্যবহার করুন।');
    }

    $bytes = file_get_contents($tmpPath);
    if ($bytes === false || $bytes === '') {
        throw new RuntimeException('ছবি পড়া যায়নি।');
    }

    return [
        'inlineData' => [
            'mimeType' => $mime,
            'data'     => base64_encode($bytes),
        ],
    ];
}

try {
    $pdo = get_db();
    require_admin_session_record($pdo, true); // Super Admin only
    enforce_rate_limit($pdo, 'admin_nid_ocr', 30, 600);

    $settingsRow = $pdo->query(
        'SELECT gemini_api_key, gemini_model FROM settings WHERE id = 1 LIMIT 1'
    )->fetch();

    $apiKey = trim((string) ($settingsRow['gemini_api_key'] ?? ''));
    if ($apiKey === '') {
        json_error('ডাটাবেসের settings টেবিলে (gemini_api_key) Gemini API key সেট করা নেই।', 503);
    }

    $model = trim((string) ($settingsRow['gemini_model'] ?? ''));
    if ($model === '') {
        $model = 'gemini-3.5-flash-lite';
    }

    $parts = [];
    $hasFront = !empty($_FILES['nid_front']) && ($_FILES['nid_front']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;
    $hasBack = !empty($_FILES['nid_back']) && ($_FILES['nid_back']['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_NO_FILE;

    if (!$hasFront && !$hasBack) {
        json_error('তথ্য পড়ার জন্য অন্তত NID ফ্রন্ট অথবা ব্যাক ছবি নির্বাচন করুন।', 422);
    }

    try {
        if ($hasFront) {
            $parts[] = ['text' => 'Image 1 is the FRONT side of a Bangladeshi National ID (NID) card:'];
            $parts[] = build_gemini_image_part($_FILES['nid_front']);
        }
        if ($hasBack) {
            $parts[] = ['text' => 'Image 2 is the BACK side of a Bangladeshi National ID (NID) card:'];
            $parts[] = build_gemini_image_part($_FILES['nid_back']);
        }
    } catch (RuntimeException $fileErr) {
        json_error($fileErr->getMessage(), 422);
    }

    $parts[] = [
        'text' => 'Extract accurate fields from the Bangladeshi NID card image(s). '
            . 'Return empty string "" for any field not clearly visible. '
            . 'For full_name: extract the cardholder name (prefer Bengali name if clearly legible, otherwise English name). '
            . 'For guardian_name: extract Father (পিতা) or Husband (স্বামী) name from the front side. '
            . 'For nid_number: extract only the 10, 13, or 17 digit NID number converted to English ASCII digits (0-9). '
            . 'For address: extract the full permanent address (ঠিকানা) from the back side as a clean single-line string.',
    ];

    $payload = json_encode([
        'contents' => [
            ['parts' => $parts],
        ],
        'generationConfig' => [
            'responseMimeType' => 'application/json',
            'responseSchema'   => [
                'type'       => 'OBJECT',
                'properties' => [
                    'full_name'     => ['type' => 'STRING'],
                    'guardian_name' => ['type' => 'STRING'],
                    'nid_number'    => ['type' => 'STRING'],
                    'address'       => ['type' => 'STRING'],
                ],
                'required' => ['full_name', 'guardian_name', 'nid_number', 'address'],
            ],
        ],
    ], JSON_UNESCAPED_UNICODE);

    $endpoint = sprintf(
        'https://generativelanguage.googleapis.com/v1beta/models/%s:generateContent',
        rawurlencode($model)
    );

    $ch = curl_init($endpoint);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, $payload);
    curl_setopt($ch, CURLOPT_TIMEOUT, 30);
    curl_setopt($ch, CURLOPT_HTTPHEADER, [
        'Content-Type: application/json',
        'x-goog-api-key: ' . $apiKey,
    ]);

    $rawResp = curl_exec($ch);
    $curlErr = curl_error($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($rawResp === false || $curlErr !== '') {
        error_log('Gemini cURL error: ' . $curlErr);
        json_error('Gemini সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট সংযোগ যাচাই করুন।', 502);
    }

    $respData = json_decode($rawResp, true);
    if ($httpCode < 200 || $httpCode >= 300) {
        $apiMsg = $respData['error']['message'] ?? 'Gemini API error';
        error_log("Gemini HTTP {$httpCode}: {$apiMsg}");
        json_error('Gemini API থেকে তথ্য পড়া যায়নি: ' . $apiMsg, 502);
    }

    $jsonText = $respData['candidates'][0]['content']['parts'][0]['text'] ?? '';
    $extracted = json_decode($jsonText, true);
    if (!is_array($extracted)) {
        json_error('NID ছবি থেকে স্পষ্ট তথ্য পাওয়া যায়নি। অনুগ্রহ করে আরও স্পষ্ট ছবি দিন বা হাতে লিখুন।', 422);
    }

    $cleanNid = normalize_nid_digits((string) ($extracted['nid_number'] ?? ''));

    json_response([
        'ok'        => true,
        'extracted' => [
            'full_name'     => trim((string) ($extracted['full_name'] ?? '')),
            'guardian_name' => trim((string) ($extracted['guardian_name'] ?? '')),
            'nid_number'    => $cleanNid,
            'address'       => trim(preg_replace('/\s+/', ' ', (string) ($extracted['address'] ?? '')) ?? ''),
        ],
        'message'   => 'NID থেকে তথ্য পড়া হয়েছে। অনুগ্রহ করে মিলিয়ে দেখুন এবং প্রয়োজনে এডিট করুন।',
    ]);
} catch (Throwable $e) {
    error_log('extract_nid error: ' . $e->getMessage());
    json_error('NID তথ্য এক্সট্র্যাক্ট করতে সমস্যা হয়েছে।', 500);
}

<?php
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/security.php';

use chillerlan\QRCode\Common\EccLevel;
use chillerlan\QRCode\Output\QROutputInterface;
use chillerlan\QRCode\QRCode;
use chillerlan\QRCode\QROptions;
use Mpdf\Config\ConfigVariables;
use Mpdf\Config\FontVariables;
use Mpdf\Mpdf;

/**
 * Builds the official anti-counterfeit QR verification URL.
 */
function build_verify_url(string $slotCode, string $verificationHash): string
{
    return APP_URL . '/verify.php?code=' . rawurlencode($slotCode) . '&hash=' . rawurlencode($verificationHash);
}

/**
 * Generates raw PNG binary for a QR code using local chillerlan/php-qrcode (no external API).
 */
function generate_qr_png_binary(string $data, int $scale = 6): string
{
    $options = new QROptions([
        'outputType'    => QROutputInterface::GDIMAGE_PNG,
        'outputBase64'  => false,
        'eccLevel'      => EccLevel::M,
        'scale'         => $scale,
        'quietzoneSize' => 2,
    ]);

    return (new QRCode($options))->render($data);
}

/**
 * Generates a base64 PNG data URI for embedding QR codes inside mPDF HTML templates.
 */
function generate_qr_data_uri(string $data, int $scale = 6): string
{
    return 'data:image/png;base64,' . base64_encode(generate_qr_png_binary($data, $scale));
}

/**
 * Resolves available Bengali Unicode TTF fonts inside FONTS_PATH.
 * Prioritizes SolaimanLipi / Nikosh if provided, falling back to HindSiliguri.
 */
function resolve_bengali_font_files(): array
{
    $candidates = [
        ['regular' => 'SolaimanLipi.ttf', 'bold' => 'SolaimanLipi.ttf'],
        ['regular' => 'Nikosh.ttf', 'bold' => 'Nikosh.ttf'],
        ['regular' => 'HindSiliguri-Regular.ttf', 'bold' => 'HindSiliguri-Bold.ttf'],
    ];

    foreach ($candidates as $pair) {
        $regPath = FONTS_PATH . DIRECTORY_SEPARATOR . $pair['regular'];
        $boldPath = FONTS_PATH . DIRECTORY_SEPARATOR . $pair['bold'];
        if (is_file($regPath)) {
            return [
                'regular_name' => $pair['regular'],
                'bold_name'    => is_file($boldPath) ? $pair['bold'] : $pair['regular'],
                'regular_path' => $regPath,
                'bold_path'    => is_file($boldPath) ? $boldPath : $regPath,
            ];
        }
    }

    throw new RuntimeException('No Bengali TTF font found in server/resources/fonts/.');
}

/**
 * Creates a configured mPDF instance with writable tempDir and Bengali OpenType shaping (useOTL).
 */
function create_mpdf_instance(array $overrides = []): Mpdf
{
    $tmpDir = MPDF_TMP_PATH;
    if (!is_dir($tmpDir)) {
        @mkdir($tmpDir, 0775, true);
    }
    if (!is_dir($tmpDir) || !is_writable($tmpDir)) {
        $tmpDir = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'sunamshop_mpdf_tmp';
        if (!is_dir($tmpDir) && !@mkdir($tmpDir, 0775, true) && !is_dir($tmpDir)) {
            throw new RuntimeException('Unable to initialize mPDF temporary directory.');
        }
    }

    $fonts = resolve_bengali_font_files();
    $defaultConfig = (new ConfigVariables())->getDefaults();
    $defaultFontConfig = (new FontVariables())->getDefaults();

    $config = array_merge([
        'mode'             => 'utf-8',
        'format'           => 'A4',
        'tempDir'          => $tmpDir,
        'fontDir'          => array_merge($defaultConfig['fontDir'], [FONTS_PATH]),
        'fontdata'         => $defaultFontConfig['fontdata'] + [
            'bengali' => [
                'R'      => $fonts['regular_name'],
                'B'      => $fonts['bold_name'],
                'useOTL' => 0xFF,
            ],
        ],
        'default_font'     => 'bengali',
        'autoScriptToLang' => false,
        'autoLangToFont'   => false,
    ], $overrides);

    return new Mpdf($config);
}

/**
 * Fetches an approved investor record along with their verified payment & admin metadata.
 */
function fetch_approved_investor_for_document(PDO $pdo, int $investorId): array
{
    $stmt = $pdo->prepare(
        "SELECT i.*,
                a.name AS approved_by_name,
                a.designation AS approved_by_designation,
                p.amount AS paid_amount,
                p.payment_method,
                p.transaction_id,
                p.verified_at
         FROM investors i
         LEFT JOIN admins a ON a.id = i.approved_by
         LEFT JOIN payments p ON p.investor_id = i.id AND p.payment_status = 'verified'
         WHERE i.id = :id AND i.status = 'approved'
         ORDER BY p.id DESC
         LIMIT 1"
    );
    $stmt->execute([':id' => $investorId]);
    $row = $stmt->fetch();

    if (!$row || empty($row['slot_code']) || empty($row['verification_hash'])) {
        json_error('শুধুমাত্র অনুমোদিত (Approved) ইনভেস্টররাই এই অফিশিয়াল ডকুমেন্ট ডাউনলোড করতে পারবেন।', 403);
    }

    return $row;
}

/**
 * Loads the investor's sanitized signature PNG from private_storage as a base64 data URI.
 */
function load_signature_data_uri(string $signatureFile): string
{
    $safeName = basename($signatureFile);
    $path = SIGNATURES_PATH . DIRECTORY_SEPARATOR . $safeName;
    if (!is_file($path)) {
        return '';
    }
    $bytes = file_get_contents($path);
    if ($bytes === false) {
        return '';
    }
    return 'data:image/png;base64,' . base64_encode($bytes);
}

/**
 * Lightweight visual-order reorderer for Bengali pre-base vowel signs when rendered via PHP GD (no HarfBuzz).
 */
function gd_reorder_bengali_text(string $text): string
{
    $expanded = str_replace(["\u{09CB}", "\u{09CC}"], ["\u{09C7}\u{09BE}", "\u{09C7}\u{09D7}"], $text);
    // Move pre-base vowel signs (ি 09BF, ে 09C7, ৈ 09C8) before base consonant/conjunct cluster
    $cluster = '(?:[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}](?:\x{09CD}[\x{0995}-\x{09B9}\x{09DC}-\x{09DF}\x{200C}\x{200D}]*)*)';
    return (string) preg_replace('/(' . $cluster . ')([\x{09BF}\x{09C7}\x{09C8}])/u', '$2$1', $expanded);
}

/**
 * Renders a 1000x600 digital Membership Card PNG via PHP GD with embedded QR code.
 */
function render_membership_card_png(array $investor, string $verifyUrl): string
{
    $w = 1000;
    $h = 600;
    $card = imagecreatetruecolor($w, $h);

    $bgDark = imagecolorallocate($card, 6, 46, 36);
    $bgAccent = imagecolorallocate($card, 10, 72, 55);
    $gold = imagecolorallocate($card, 245, 196, 81);
    $emerald = imagecolorallocate($card, 52, 211, 153);
    $white = imagecolorallocate($card, 255, 255, 255);
    $muted = imagecolorallocate($card, 180, 210, 198);
    $qrBoxBg = imagecolorallocate($card, 255, 255, 255);

    imagefilledrectangle($card, 0, 0, $w, $h, $bgDark);
    imagefilledrectangle($card, 0, 0, $w, 125, $bgAccent);
    imagefilledrectangle($card, 0, 122, $w, 127, $gold);

    $fonts = resolve_bengali_font_files();
    $fontRegular = $fonts['regular_path'];
    $fontBold = $fonts['bold_path'];

    // Header
    imagettftext($card, 26, 0, 48, 58, $white, $fontBold, 'SUNAMSHOP.COM');
    imagettftext($card, 14, 0, 48, 92, $gold, $fontRegular, 'SUPPLYLINK BANGLADESH LTD.  |  FOUNDER INVESTOR CARD');

    // Badge on top right
    imagettftext($card, 18, 0, 710, 68, $emerald, $fontBold, '2% LIFETIME DISCOUNT');

    // Member Details
    imagettftext($card, 14, 0, 48, 185, $muted, $fontRegular, 'FOUNDER SLOT ID');
    imagettftext($card, 34, 0, 48, 232, $gold, $fontBold, (string) $investor['slot_code']);

    imagettftext($card, 14, 0, 48, 290, $muted, $fontRegular, 'INVESTOR NAME');
    $displayName = mb_strimwidth((string) $investor['full_name'], 0, 32, '...');
    imagettftext($card, 22, 0, 48, 328, $white, $fontBold, gd_reorder_bengali_text($displayName));

    imagettftext($card, 14, 0, 48, 382, $muted, $fontRegular, 'INVESTMENT & SHARE');
    imagettftext($card, 18, 0, 48, 418, $white, $fontBold, 'BDT 20,000  •  0.6% Net Profit Share');

    imagettftext($card, 14, 0, 48, 470, $muted, $fontRegular, 'MOBILE & STATUS');
    imagettftext($card, 16, 0, 48, 504, $emerald, $fontBold, (string) $investor['phone'] . '  •  VERIFIED & ACTIVE');

    // Footer Note
    imagettftext($card, 12, 0, 48, 560, $muted, $fontRegular, 'Scan QR code at Sunamshop.com counter to verify 2% flat discount eligibility.');

    // QR Box on Right
    $qrX = 685;
    $qrY = 175;
    $qrSize = 265;
    imagefilledrectangle($card, $qrX - 15, $qrY - 15, $qrX + $qrSize + 15, $qrY + $qrSize + 55, $qrBoxBg);

    $qrBinary = generate_qr_png_binary($verifyUrl, 8);
    $qrImg = @imagecreatefromstring($qrBinary);
    if ($qrImg) {
        imagecopyresampled(
            $card,
            $qrImg,
            $qrX,
            $qrY,
            0,
            0,
            $qrSize,
            $qrSize,
            imagesx($qrImg),
            imagesy($qrImg)
        );
        imagedestroy($qrImg);
    }

    $darkText = imagecolorallocate($card, 15, 23, 42);
    imagettftext($card, 13, 0, $qrX + 42, $qrY + $qrSize + 34, $darkText, $fontBold, 'SCAN TO VERIFY');

    ob_start();
    imagepng($card, null, 6);
    $pngBytes = (string) ob_get_clean();
    imagedestroy($card);

    return $pngBytes;
}

/**
 * Verifies a public QR code & cryptographic hash with timing-safe comparison.
 * Returns safe public membership fields only when approved and hash matches; null otherwise.
 */
function verify_membership_token(PDO $pdo, string $code, string $hash): ?array
{
    $code = strtoupper(trim($code));
    $hash = strtolower(trim($hash));

    if (preg_match('/^SSM-\d{3}$/', $code) !== 1 || preg_match('/^[a-f0-9]{64}$/', $hash) !== 1) {
        return null;
    }

    $stmt = $pdo->prepare(
        'SELECT i.slot_code, i.full_name, i.verification_hash, i.status, i.approved_at, s.per_slot_amount
         FROM investors i
         JOIN settings s ON s.id = 1
         WHERE i.slot_code = :code
         LIMIT 1'
    );
    $stmt->execute([':code' => $code]);
    $row = $stmt->fetch();

    if (
        !$row ||
        $row['status'] !== 'approved' ||
        empty($row['verification_hash']) ||
        !hash_equals((string) $row['verification_hash'], $hash)
    ) {
        return null;
    }

    return [
        'slot_code'    => (string) $row['slot_code'],
        'full_name'    => (string) $row['full_name'],
        'amount'       => (float) $row['per_slot_amount'],
        'discount'     => '২% ফ্ল্যাট ডিসকাউন্ট (আজীবন)',
        'status_label' => 'VERIFIED & ACTIVE',
        'approved_at'  => (string) ($row['approved_at'] ?? ''),
    ];
}

/**
 * Streams a generated PDF binary with inline preview or direct file download (?download=1).
 */
function stream_generated_pdf(string $pdfBytes, string $filename): never
{
    $disposition = (($_GET['download'] ?? '') === '1') ? 'attachment' : 'inline';
    header('Content-Type: application/pdf');
    header('Content-Disposition: ' . $disposition . '; filename="' . $filename . '"');
    header('Content-Length: ' . strlen($pdfBytes));
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    echo $pdfBytes;
    exit;
}

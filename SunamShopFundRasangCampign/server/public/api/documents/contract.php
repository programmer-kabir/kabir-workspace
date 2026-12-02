<?php
declare(strict_types=1);

@ini_set('display_errors', '0');

require_once dirname(__DIR__, 3) . '/includes/documents.php';

send_cors_headers();
require_method('GET');

try {
    $investorId = require_investor_auth();
    $pdo = get_db();
    $investor = fetch_approved_investor_for_document($pdo, $investorId);

    $lang = ($_GET['lang'] ?? 'bn') === 'en' ? 'en' : 'bn';
    $stampMode = ($_GET['stamp'] ?? 'digital') === 'physical' ? 'physical' : 'digital';

    $verifyUrl = build_verify_url((string) $investor['slot_code'], (string) $investor['verification_hash']);
    $qrDataUri = generate_qr_data_uri($verifyUrl, 5);
    $signatureDataUri = load_signature_data_uri((string) $investor['signature_file']);

    $templateFile = TEMPLATES_PATH . DIRECTORY_SEPARATOR . ($lang === 'en' ? 'contract_en.php' : 'contract_bn.php');
    ob_start();
    include $templateFile;
    $html = (string) ob_get_clean();

    $mpdf = create_mpdf_instance([
        'format' => 'A4',
    ]);
    $mpdf->SetTitle("Sunamshop Agreement - {$investor['slot_code']}");
    $mpdf->WriteHTML($html);

    $filename = sprintf('Sunamshop-Agreement-%s-%s.pdf', $investor['slot_code'], $lang);
    $pdfBytes = $mpdf->Output($filename, \Mpdf\Output\Destination::STRING_RETURN);

    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . $filename . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    echo $pdfBytes;
} catch (Throwable $e) {
    error_log('Contract PDF error: ' . $e->getMessage());
    json_error('চুক্তিপত্র তৈরি করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।', 500);
}

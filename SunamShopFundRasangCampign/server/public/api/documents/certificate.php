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

    $verifyUrl = build_verify_url((string) $investor['slot_code'], (string) $investor['verification_hash']);
    $qrDataUri = generate_qr_data_uri($verifyUrl, 6);

    ob_start();
    include TEMPLATES_PATH . DIRECTORY_SEPARATOR . 'certificate.php';
    $html = (string) ob_get_clean();

    $mpdf = create_mpdf_instance([
        'format' => 'A4-L',
    ]);
    $mpdf->SetTitle("Sunamshop Investment Certificate - {$investor['slot_code']}");
    $mpdf->WriteHTML($html);

    $filename = sprintf('Sunamshop-Certificate-%s.pdf', $investor['slot_code']);
    $pdfBytes = $mpdf->Output($filename, \Mpdf\Output\Destination::STRING_RETURN);

    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . $filename . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    echo $pdfBytes;
} catch (Throwable $e) {
    error_log('Certificate PDF error: ' . $e->getMessage());
    json_error('সার্টিফিকেট তৈরি করতে সমস্যা হয়েছে।', 500);
}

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

    $format = ($_GET['format'] ?? 'png') === 'pdf' ? 'pdf' : 'png';
    $verifyUrl = build_verify_url((string) $investor['slot_code'], (string) $investor['verification_hash']);

    if ($format === 'png') {
        $pngBytes = render_membership_card_png($investor, $verifyUrl);
        $filename = sprintf('Sunamshop-Card-%s.png', $investor['slot_code']);

        header('Content-Type: image/png');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');
        echo $pngBytes;
        exit;
    }

    $qrDataUri = generate_qr_data_uri($verifyUrl, 6);
    ob_start();
    include TEMPLATES_PATH . DIRECTORY_SEPARATOR . 'card_pdf.php';
    $html = (string) ob_get_clean();

    $mpdf = create_mpdf_instance([
        'format' => [145, 92],
    ]);
    $mpdf->SetTitle("Sunamshop Membership Card - {$investor['slot_code']}");
    $mpdf->WriteHTML($html);

    $filename = sprintf('Sunamshop-Card-%s.pdf', $investor['slot_code']);
    $pdfBytes = $mpdf->Output($filename, \Mpdf\Output\Destination::STRING_RETURN);

    header('Content-Type: application/pdf');
    header('Content-Disposition: inline; filename="' . $filename . '"');
    header('X-Content-Type-Options: nosniff');
    header('Cache-Control: private, no-store');
    echo $pdfBytes;
} catch (Throwable $e) {
    error_log('Membership card error: ' . $e->getMessage());
    json_error('মেম্বারশিপ কার্ড তৈরি করতে সমস্যা হয়েছে।', 500);
}

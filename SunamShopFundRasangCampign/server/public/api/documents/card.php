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

    $rawFormat = (string) ($_GET['format'] ?? 'png');
    $format = in_array($rawFormat, ['pdf', 'qr', 'png'], true) ? $rawFormat : 'png';
    $verifyUrl = build_verify_url((string) $investor['slot_code'], (string) $investor['verification_hash']);

    if ($format === 'qr') {
        $qrBytes = generate_qr_png_binary($verifyUrl, 10);
        header('Content-Type: image/png');
        header('Content-Length: ' . strlen($qrBytes));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');
        echo $qrBytes;
        exit;
    }

    if ($format === 'png') {
        $pngBytes = render_membership_card_png($investor, $verifyUrl);
        $filename = sprintf('Sunamshop-Card-%s.png', $investor['slot_code']);

        header('Content-Type: image/png');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('Content-Length: ' . strlen($pngBytes));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');
        echo $pngBytes;
        exit;
    }

    $qrDataUri = generate_qr_data_uri($verifyUrl, 8);
    ob_start();
    include TEMPLATES_PATH . DIRECTORY_SEPARATOR . 'card_pdf.php';
    $html = (string) ob_get_clean();

    $mpdf = create_mpdf_instance([
        'format'        => [145, 87],
        'margin_left'   => 0,
        'margin_right'  => 0,
        'margin_top'    => 0,
        'margin_bottom' => 0,
        'margin_header' => 0,
        'margin_footer' => 0,
    ]);
    $mpdf->SetTitle("Sunamshop Membership Card - {$investor['slot_code']}");
    $mpdf->WriteHTML($html);

    $filename = sprintf('Sunamshop-Card-%s.pdf', $investor['slot_code']);
    $pdfBytes = $mpdf->Output($filename, \Mpdf\Output\Destination::STRING_RETURN);

    stream_generated_pdf($pdfBytes, $filename);
} catch (Throwable $e) {
    error_log('Membership card error: ' . $e->getMessage());
    json_error('মেম্বারশিপ কার্ড তৈরি করতে সমস্যা হয়েছে।', 500);
}

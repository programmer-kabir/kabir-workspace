<?php

declare(strict_types=1);

@ini_set('display_errors', '0');

InvestorService::requireMethod('GET');

try {
    $investorId = InvestorService::requireInvestorAuth();
    $pdo = Database::connection();
    $investor = InvestorService::fetchApprovedInvestorForDocument($pdo, $investorId);

    $rawFormat = (string) ($_GET['format'] ?? 'png');
    $format = in_array($rawFormat, ['pdf', 'qr', 'png'], true) ? $rawFormat : 'png';
    $verifyUrl = InvestorService::buildVerifyUrl((string) $investor['slot_code'], (string) $investor['verification_hash']);

    if ($format === 'qr') {
        if (extension_loaded('gd')) {
            $qrBytes = InvestorService::generateQrPngBinary($verifyUrl, 10);
            header('Content-Type: image/png');
        } else {
            $qrBytes = InvestorService::generateQrSvgBinary($verifyUrl, 10);
            header('Content-Type: image/svg+xml; charset=utf-8');
        }
        header('Content-Length: ' . strlen($qrBytes));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');
        echo $qrBytes;
        exit;
    }

    if ($format === 'png') {
        if (extension_loaded('gd')) {
            $cardBytes = InvestorService::renderMembershipCardPng($investor, $verifyUrl);
            $filename  = sprintf('Sunamshop-Card-%s.png', $investor['slot_code']);
            $mime      = 'image/png';
        } else {
            $cardBytes = InvestorService::renderMembershipCardSvg($investor, $verifyUrl);
            $filename  = sprintf('Sunamshop-Card-%s.svg', $investor['slot_code']);
            $mime      = 'image/svg+xml; charset=utf-8';
        }

        header('Content-Type: ' . $mime);
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        header('Content-Length: ' . strlen($cardBytes));
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, no-store');
        echo $cardBytes;
        exit;
    }

    $qrDataUri = InvestorService::generateQrDataUri($verifyUrl, 8);
    ob_start();
    include InvestorService::templatesPath() . DIRECTORY_SEPARATOR . 'card_pdf.php';
    $html = (string) ob_get_clean();

    $mpdf = InvestorService::createMpdfInstance([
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

    InvestorService::streamGeneratedPdf($pdfBytes, $filename);
} catch (Throwable $e) {
    error_log('Membership card error: ' . $e->getMessage());
    InvestorService::jsonError('মেম্বারশিপ কার্ড তৈরি করতে সমস্যা হয়েছে।', 500);
}

<?php

declare(strict_types=1);

@ini_set('display_errors', '0');

InvestorService::requireMethod('GET');

try {
    $investorId = InvestorService::requireInvestorAuth();
    $pdo = Database::connection();
    $investor = InvestorService::fetchApprovedInvestorForDocument($pdo, $investorId, true);

    $verifyUrl = InvestorService::buildVerifyUrl((string) $investor['slot_code'], (string) $investor['verification_hash']);
    $qrDataUri = InvestorService::generateQrDataUri($verifyUrl, 6);

    ob_start();
    include InvestorService::templatesPath() . DIRECTORY_SEPARATOR . 'certificate.php';
    $html = (string) ob_get_clean();

    $mpdf = InvestorService::createMpdfInstance([
        'format' => 'A4-L',
    ]);
    $mpdf->SetTitle("Sunamshop Investment Certificate - {$investor['slot_code']}");
    $mpdf->WriteHTML($html);

    $filename = sprintf('Sunamshop-Certificate-%s.pdf', $investor['slot_code']);
    $pdfBytes = $mpdf->Output($filename, \Mpdf\Output\Destination::STRING_RETURN);

    InvestorService::streamGeneratedPdf($pdfBytes, $filename);
} catch (Throwable $e) {
    error_log('Certificate PDF error: ' . $e->getMessage());
    InvestorService::jsonError('সার্টিফিকেট তৈরি করতে সমস্যা হয়েছে।', 500);
}

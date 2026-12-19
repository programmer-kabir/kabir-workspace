<?php

declare(strict_types=1);

@ini_set('display_errors', '0');

InvestorService::requireMethod('GET');

try {
    $investorId = InvestorService::requireInvestorAuth();
    $pdo = Database::connection();
    $investor = InvestorService::fetchApprovedInvestorForDocument($pdo, $investorId, true);

    $lang = ($_GET['lang'] ?? 'bn') === 'en' ? 'en' : 'bn';
    $stampMode = ($_GET['stamp'] ?? 'digital') === 'physical' ? 'physical' : 'digital';

    $verifyUrl = InvestorService::buildVerifyUrl((string) $investor['slot_code'], (string) $investor['verification_hash']);
    $qrDataUri = InvestorService::generateQrDataUri($verifyUrl, 5);
    $signatureDataUri = InvestorService::loadSignatureDataUri((string) $investor['signature_file']);

    $templateFile = InvestorService::templatesPath() . DIRECTORY_SEPARATOR . ($lang === 'en' ? 'contract_en.php' : 'contract_bn.php');
    ob_start();
    include $templateFile;
    $html = (string) ob_get_clean();

    $mpdf = InvestorService::createMpdfInstance([
        'format' => 'A4',
    ]);
    $mpdf->SetTitle("Sunamshop Agreement - {$investor['slot_code']}");
    $mpdf->WriteHTML($html);

    $filename = sprintf('Sunamshop-Agreement-%s-%s.pdf', $investor['slot_code'], $lang);
    $pdfBytes = $mpdf->Output($filename, \Mpdf\Output\Destination::STRING_RETURN);

    InvestorService::streamGeneratedPdf($pdfBytes, $filename);
} catch (Throwable $e) {
    error_log('Contract PDF error: ' . $e->getMessage());
    InvestorService::jsonError('চুক্তিপত্র তৈরি করতে সমস্যা হয়েছে।', 500);
}

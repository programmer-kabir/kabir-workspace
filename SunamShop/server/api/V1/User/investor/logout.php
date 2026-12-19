<?php

declare(strict_types=1);

InvestorService::requireMethod('POST');
InvestorService::verifyCsrfToken();

InvestorService::initInvestorSession();
unset($_SESSION['investor_id']);

InvestorService::jsonResponse([
    'ok'      => true,
    'message' => 'সফলভাবে লগআউট হয়েছেন।',
]);

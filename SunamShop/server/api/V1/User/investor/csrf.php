<?php

declare(strict_types=1);

InvestorService::requireMethod('GET');
InvestorService::jsonResponse([
    'ok'         => true,
    'csrf_token' => InvestorService::getCsrfToken(),
]);

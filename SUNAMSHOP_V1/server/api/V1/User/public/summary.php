<?php

declare(strict_types=1);

InvestorService::requireMethod('GET');

try {
    $pdo = Database::connection();
    InvestorService::enforceRateLimit($pdo, 'public_summary', 60, 60);
    InvestorService::expireOverduePendingSlots($pdo, false);
    $summary = InvestorService::getPublicSlotSummary($pdo);

    InvestorService::jsonResponse([
        'ok'           => true,
        'summary'      => $summary,
        'site_content' => InvestorService::loadSiteContent($pdo),
        'csrf_token'   => InvestorService::getCsrfToken(),
    ]);
} catch (Throwable $e) {
    error_log('Public summary error: ' . $e->getMessage());
    InvestorService::jsonError('Unable to load fundraising summary right now.', 500);
}

<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/db.php';
require_once dirname(__DIR__, 3) . '/includes/slot_engine.php';
require_once dirname(__DIR__, 3) . '/includes/site_content.php';

send_cors_headers();
require_method('GET');

try {
    $pdo = get_db();
    $summary = get_public_slot_summary($pdo);

    json_response([
        'ok'           => true,
        'summary'      => $summary,
        'site_content' => load_site_content($pdo),
        'csrf_token'   => get_csrf_token(),
    ]);
} catch (Throwable $e) {
    error_log('Public summary error: ' . $e->getMessage());
    json_error('Unable to load fundraising summary right now.', 500);
}

<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/includes/security.php';

send_cors_headers();
require_method('GET');

json_response([
    'ok'         => true,
    'csrf_token' => get_csrf_token(),
]);

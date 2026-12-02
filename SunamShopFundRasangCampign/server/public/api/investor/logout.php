<?php
declare(strict_types=1);

require_once dirname(__DIR__, 3) . '/includes/security.php';

send_cors_headers();
require_method('POST');
verify_csrf_token();

init_secure_session();
unset($_SESSION['investor_id'], $_SESSION['pin_reset_investor_id']);
session_regenerate_id(true);

json_response([
    'ok'         => true,
    'csrf_token' => get_csrf_token(),
]);

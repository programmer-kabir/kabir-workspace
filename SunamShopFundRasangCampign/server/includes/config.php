<?php
declare(strict_types=1);

/**
 * Core Server Bootstrap & Configuration
 * Loads .env variables, enforces Asia/Dhaka timezone, defines paths, and hardens PHP sessions.
 */

define('SERVER_ROOT', dirname(__DIR__));
define('PUBLIC_PATH', SERVER_ROOT . DIRECTORY_SEPARATOR . 'public');
define('PRIVATE_STORAGE_PATH', SERVER_ROOT . DIRECTORY_SEPARATOR . 'private_storage');
define('KYC_DOCS_PATH', PRIVATE_STORAGE_PATH . DIRECTORY_SEPARATOR . 'kyc_docs');
define('SIGNATURES_PATH', PRIVATE_STORAGE_PATH . DIRECTORY_SEPARATOR . 'signatures');
define('MPDF_TMP_PATH', PRIVATE_STORAGE_PATH . DIRECTORY_SEPARATOR . 'mpdf_tmp');
define('TEMPLATES_PATH', SERVER_ROOT . DIRECTORY_SEPARATOR . 'templates');
define('FONTS_PATH', SERVER_ROOT . DIRECTORY_SEPARATOR . 'resources' . DIRECTORY_SEPARATOR . 'fonts');

/**
 * Lightweight .env parser (avoids external runtime dependency).
 */
function load_env_file(string $path): void
{
    if (!is_file($path) || !is_readable($path)) {
        return;
    }

    $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if ($lines === false) {
        return;
    }

    foreach ($lines as $line) {
        $trimmed = trim($line);
        if ($trimmed === '' || str_starts_with($trimmed, '#')) {
            continue;
        }
        $pos = strpos($trimmed, '=');
        if ($pos === false) {
            continue;
        }
        $name = trim(substr($trimmed, 0, $pos));
        $value = trim(substr($trimmed, $pos + 1));

        if (strlen($value) >= 2) {
            $first = $value[0];
            $last = $value[strlen($value) - 1];
            if (($first === '"' && $last === '"') || ($first === "'" && $last === "'")) {
                $value = substr($value, 1, -1);
            }
        }

        if ($name !== '' && getenv($name) === false) {
            putenv("{$name}={$value}");
            $_ENV[$name] = $value;
        }
    }
}

load_env_file(SERVER_ROOT . DIRECTORY_SEPARATOR . '.env');

function env_val(string $key, string $default = ''): string
{
    $val = getenv($key);
    return $val === false ? $default : $val;
}

define('APP_ENV', env_val('APP_ENV', 'local'));
define('APP_NAME', env_val('APP_NAME', 'Sunamshop.com Investor Portal'));
define('APP_URL', rtrim(env_val('APP_URL', 'http://localhost:8000'), '/'));
define('APP_SECRET', env_val('APP_SECRET', 'dev_insecure_change_in_production'));

// Enforce Asia/Dhaka timezone consistently across PHP
date_default_timezone_set(env_val('APP_TIMEZONE', 'Asia/Dhaka'));

// Composer autoloader (loaded if server/vendor/ exists)
$autoloadPath = SERVER_ROOT . DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR . 'autoload.php';
if (is_file($autoloadPath)) {
    require_once $autoloadPath;
}

/**
 * Start a hardened PHP session (safe for HTTPS production & HTTP localhost dev).
 */
function init_secure_session(): void
{
    if (PHP_SAPI === 'cli' || session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['SERVER_PORT'] ?? null) === '443')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');

    $cookieSecure = (APP_ENV === 'production') ? true : $isHttps;

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');

    session_name('SUNAMSHOP_SESSID');
    $cookieDomain = env_val('SESSION_COOKIE_DOMAIN', '');
    $sameSite = env_val('SESSION_COOKIE_SAMESITE', 'Lax');
    if (!in_array($sameSite, ['Lax', 'Strict', 'None'], true)) {
        $sameSite = 'Lax';
    }
    if ($sameSite === 'None') {
        $cookieSecure = true;
    }

    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'domain'   => $cookieDomain,
        'secure'   => $cookieSecure,
        'httponly' => true,
        'samesite' => $sameSite,
    ]);

    session_start();
}

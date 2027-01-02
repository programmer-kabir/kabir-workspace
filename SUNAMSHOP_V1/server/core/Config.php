<?php

declare(strict_types=1);

/**
 * Central configuration loader for SunamShop unified PHP server (XAMPP friendly).
 */
final class Config
{
    private static ?array $env = null;

    public static function load(): array
    {
        if (self::$env !== null) {
            return self::$env;
        }

        $defaults = [
            'APP_ENV'          => 'local',
            'APP_DEBUG'        => 'true',
            'DB_HOST'          => '127.0.0.1',
            'DB_PORT'          => '3306',
            'DB_DATABASE'      => 'sunamshop_db',
            'DB_USERNAME'      => 'root',
            'DB_PASSWORD'      => '',
            'APP_TIMEZONE'     => 'Asia/Dhaka',
            'TOKEN_TTL_HOURS'  => '24',
            'MAX_UPLOAD_BYTES' => '20971520',
        ];

        $envFile = dirname(__DIR__) . '/.env';
        if (is_file($envFile)) {
            $lines = file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) ?: [];
            foreach ($lines as $line) {
                $trimmed = trim($line);
                if ($trimmed === '' || str_starts_with($trimmed, '#')) {
                    continue;
                }
                $parts = explode('=', $trimmed, 2);
                if (count($parts) === 2) {
                    $defaults[trim($parts[0])] = trim($parts[1], " \t\n\r\0\x0B\"'");
                }
            }
        }

        self::$env = $defaults;
        date_default_timezone_set($defaults['APP_TIMEZONE']);

        return self::$env;
    }

    public static function get(string $key, mixed $default = null): mixed
    {
        $all = self::load();
        return $all[$key] ?? $default;
    }
}

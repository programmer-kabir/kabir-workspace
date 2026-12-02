<?php
/**
 * My Cash — Environment Configuration
 * Copy/update values for production deployment.
 */

return [
    'app_name' => 'My Cash',
    'app_env' => getenv('APP_ENV') ?: 'local',
    'timezone' => 'Asia/Dhaka',

    'db' => [
        'host' => getenv('DB_HOST') ?: '127.0.0.1',
        'port' => getenv('DB_PORT') ?: '3306',
        'name' => getenv('DB_NAME') ?: 'my_cash_db',
        'user' => getenv('DB_USER') ?: 'root',
        'pass' => getenv('DB_PASS') ?: '',
        'charset' => 'utf8mb4',
    ],

    'jwt' => [
        'secret' => getenv('JWT_SECRET') ?: 'my_cash_dev_secret_change_in_production_2026',
        'ttl_seconds' => 60 * 60 * 24 * 7, // 7 days
    ],

    'cors' => [
        'allowed_origins' => [
            'http://localhost:3000',
            'http://127.0.0.1:3000',
            'http://localhost:5173',
            'http://127.0.0.1:5173',
            'http://localhost:4173',
            'capacitor://localhost',
            'http://localhost',
        ],
    ],

    'upload' => [
        'receipts_dir' => dirname(__DIR__) . '/storage/uploads/receipts',
        'max_bytes' => 5 * 1024 * 1024, // 5 MB
    ],
];

<?php
declare(strict_types=1);

/**
 * CLI-only script to seed initial Super Admin account.
 * Usage: php server/database/seed_admins.php
 */

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("CLI access only.\n");
}

require_once dirname(__DIR__) . '/includes/config.php';
require_once dirname(__DIR__) . '/includes/db.php';

$pdo = get_db();

$defaultAdmins = [
    [
        'name'        => 'Sunamshop Super Admin',
        'designation' => 'Chairman & Managing Director',
        'email'       => 'sunamshop@gmail.com',
        'password'    => env_val('SEED_SUPER_ADMIN_PASS', '123456'),
    ],
];

$stmt = $pdo->prepare(
    "INSERT INTO admins (name, designation, email, role, is_active, password_hash)
     VALUES (:name, :designation, :email, 'super_admin', 1, :password_hash)
     ON DUPLICATE KEY UPDATE
       name = VALUES(name),
       designation = VALUES(designation),
       role = 'super_admin',
       is_active = 1,
       password_hash = VALUES(password_hash)"
);

foreach ($defaultAdmins as $admin) {
    $stmt->execute([
        ':name'          => $admin['name'],
        ':designation'   => $admin['designation'],
        ':email'         => $admin['email'],
        ':password_hash' => password_hash($admin['password'], PASSWORD_DEFAULT),
    ]);
    echo "Seeded admin: {$admin['email']} ({$admin['designation']})\n";
}

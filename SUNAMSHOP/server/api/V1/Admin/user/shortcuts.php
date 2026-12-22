<?php

declare(strict_types=1);

$authUser = AuthMiddleware::requireAuth();
$userId   = (int) $authUser['id'];
$method   = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo      = Database::connection();

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT action_key, shortcut_key FROM user_keyboard_shortcuts WHERE user_id = :id'
    );
    $stmt->execute([':id' => $userId]);

    $shortcuts = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $shortcuts[$row['action_key']] = $row['shortcut_key'];
    }

    Response::json(['shortcuts' => $shortcuts]);
}

if ($method === 'PUT' || $method === 'POST') {
    $body = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($body) || !isset($body['shortcuts']) || !is_array($body['shortcuts'])) {
        Response::error('Invalid shortcuts payload.', 422);
    }

    $sanitized = [];
    foreach ($body['shortcuts'] as $action => $combo) {
        if (!is_string($action) || !is_string($combo)) {
            continue;
        }
        $actionKey = preg_replace('/[^a-zA-Z0-9_.-]/', '', $action);
        $comboVal  = trim(substr($combo, 0, 40));
        if ($actionKey !== '' && $comboVal !== '') {
            $sanitized[$actionKey] = $comboVal;
        }
    }

    $upsertStmt = $pdo->prepare(
        'INSERT INTO user_keyboard_shortcuts (user_id, action_key, shortcut_key)
         VALUES (:id, :akey, :skey1)
         ON DUPLICATE KEY UPDATE shortcut_key = :skey2'
    );

    foreach ($sanitized as $actionKey => $comboVal) {
        $upsertStmt->execute([
            ':id'    => $userId,
            ':akey'  => $actionKey,
            ':skey1' => $comboVal,
            ':skey2' => $comboVal,
        ]);
    }

    Response::json([
        'message'   => 'Keyboard shortcuts saved.',
        'shortcuts' => $sanitized,
    ]);
}

Response::error('Method not allowed.', 405);

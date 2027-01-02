<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT * FROM invoice_schemes WHERE business_id = :biz ORDER BY is_default DESC, id ASC');
    $stmt->execute([':biz' => $businessId]);
    Response::json(['schemes' => $stmt->fetchAll()]);
}

if ($method === 'POST') {
    $input     = Response::requestJson();
    $name      = trim((string) ($input['name'] ?? ''));
    $type      = ($input['scheme_type'] ?? 'blank') === 'year' ? 'year' : 'blank';
    $prefix    = trim((string) ($input['prefix'] ?? ''));
    $startNum  = max(0, (int) ($input['start_number'] ?? 0));
    $digits    = max(4, min(10, (int) ($input['total_digits'] ?? 4)));
    $isDefault = !empty($input['is_default']) ? 1 : 0;

    if ($name === '') {
        Response::error('Scheme name is required.', 422);
    }

    $id = Database::transaction(function (PDO $db) use ($businessId, $name, $type, $prefix, $startNum, $digits, $isDefault): int {
        if ($isDefault) {
            $db->prepare('UPDATE invoice_schemes SET is_default = 0 WHERE business_id = :biz')
               ->execute([':biz' => $businessId]);
        }
        $db->prepare(
            'INSERT INTO invoice_schemes (business_id, name, scheme_type, prefix, start_number, total_digits, is_default)
             VALUES (:biz, :name, :stype, :pfx, :snum, :dig, :def)'
        )->execute([
            ':biz'   => $businessId,
            ':name'  => $name,
            ':stype' => $type,
            ':pfx'   => $prefix,
            ':snum'  => $startNum,
            ':dig'   => $digits,
            ':def'   => $isDefault,
        ]);
        return (int) $db->lastInsertId();
    });

    Response::json(['id' => $id], 201);
}

if ($method === 'PUT') {
    $input     = Response::requestJson();
    $id        = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name      = trim((string) ($input['name'] ?? ''));
    $type      = ($input['scheme_type'] ?? 'blank') === 'year' ? 'year' : 'blank';
    $prefix    = trim((string) ($input['prefix'] ?? ''));
    $startNum  = max(0, (int) ($input['start_number'] ?? 0));
    $digits    = max(4, min(10, (int) ($input['total_digits'] ?? 4)));
    $isDefault = !empty($input['is_default']) ? 1 : 0;

    if ($id <= 0 || $name === '') {
        Response::error('Scheme ID and name are required.', 422);
    }

    Database::transaction(function (PDO $db) use ($id, $businessId, $name, $type, $prefix, $startNum, $digits, $isDefault): void {
        if ($isDefault) {
            $db->prepare('UPDATE invoice_schemes SET is_default = 0 WHERE business_id = :biz')
               ->execute([':biz' => $businessId]);
        }
        $db->prepare(
            'UPDATE invoice_schemes SET
                name = :name, scheme_type = :stype, prefix = :pfx,
                start_number = :snum, total_digits = :dig, is_default = :def
             WHERE id = :id AND business_id = :biz'
        )->execute([
            ':name'  => $name,
            ':stype' => $type,
            ':pfx'   => $prefix,
            ':snum'  => $startNum,
            ':dig'   => $digits,
            ':def'   => $isDefault,
            ':id'    => $id,
            ':biz'   => $businessId,
        ]);
    });

    Response::json(['message' => 'Invoice scheme updated.']);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $chk = $pdo->prepare('SELECT is_default FROM invoice_schemes WHERE id = :id AND business_id = :biz LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    $row = $chk->fetch();
    if (!$row) {
        Response::error('Scheme not found.', 404);
    }
    if ((int) $row['is_default'] === 1) {
        Response::error('Cannot delete the default invoice scheme.', 422);
    }
    $pdo->prepare('DELETE FROM invoice_schemes WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Invoice scheme deleted.']);
}

Response::error('Method not allowed.', 405);

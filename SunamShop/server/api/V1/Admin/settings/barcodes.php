<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT * FROM barcode_settings WHERE business_id = :biz OR business_id IS NULL ORDER BY is_default DESC, id ASC');
    $stmt->execute([':biz' => $businessId]);
    Response::json(['barcodes' => $stmt->fetchAll()]);
}

if ($method === 'POST' || $method === 'PUT') {
    $input     = Response::requestJson();
    $id        = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name      = trim((string) ($input['name'] ?? ''));
    $isDefault = !empty($input['is_default']) ? 1 : 0;

    if ($name === '') {
        Response::error('Sticker sheet setting name is required.', 422);
    }

    $savedId = Database::transaction(function (PDO $db) use ($id, $businessId, $name, $isDefault, $input): int {
        if ($isDefault) {
            $db->prepare('UPDATE barcode_settings SET is_default = 0 WHERE business_id = :biz')
               ->execute([':biz' => $businessId]);
        }

        $params = [
            ':name'     => $name,
            ':desc'     => trim((string) ($input['description'] ?? '')),
            ':w'        => (float) ($input['width'] ?? 1.5),
            ':h'        => (float) ($input['height'] ?? 1.0),
            ':pw'       => (float) ($input['paper_width'] ?? 8.5),
            ':ph'       => !empty($input['is_continuous']) ? null : (float) ($input['paper_height'] ?? 11.0),
            ':tm'       => (float) ($input['top_margin'] ?? 0.5),
            ':lm'       => (float) ($input['left_margin'] ?? 0.125),
            ':rd'       => (float) ($input['row_distance'] ?? 0.0),
            ':cd'       => (float) ($input['col_distance'] ?? 0.15),
            ':per_row'  => max(1, (int) ($input['stickers_in_one_row'] ?? 4)),
            ':per_sh'   => !empty($input['is_continuous']) ? null : max(1, (int) ($input['stickers_in_one_sheet'] ?? 40)),
            ':cont'     => !empty($input['is_continuous']) ? 1 : 0,
            ':def'      => $isDefault,
        ];

        if ($id > 0) {
            $db->prepare(
                'UPDATE barcode_settings SET
                    name = :name, description = :desc, width = :w, height = :h,
                    paper_width = :pw, paper_height = :ph, top_margin = :tm, left_margin = :lm,
                    row_distance = :rd, col_distance = :cd, stickers_in_one_row = :per_row,
                    stickers_in_one_sheet = :per_sh, is_continuous = :cont, is_default = :def
                 WHERE id = :id AND business_id = :biz'
            )->execute(array_merge($params, [':id' => $id, ':biz' => $businessId]));
            return $id;
        }

        $db->prepare(
            'INSERT INTO barcode_settings (
                business_id, name, description, width, height, paper_width, paper_height,
                top_margin, left_margin, row_distance, col_distance,
                stickers_in_one_row, stickers_in_one_sheet, is_continuous, is_default
             ) VALUES (
                :biz, :name, :desc, :w, :h, :pw, :ph,
                :tm, :lm, :rd, :cd,
                :per_row, :per_sh, :cont, :def
             )'
        )->execute(array_merge($params, [':biz' => $businessId]));
        return (int) $db->lastInsertId();
    });

    Response::json(['id' => $savedId, 'message' => 'Barcode setting saved.'], $id > 0 ? 200 : 201);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM barcode_settings WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Barcode setting deleted.']);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

$allowedDesigns = ['classic', 'elegant', 'detailed', 'columnize_taxes', 'slim', 'slim2'];

if ($method === 'GET') {
    $id = (int) ($_GET['id'] ?? 0);
    if ($id > 0) {
        $stmt = $pdo->prepare('SELECT * FROM invoice_layouts WHERE id = :id AND business_id = :biz LIMIT 1');
        $stmt->execute([':id' => $id, ':biz' => $businessId]);
        $row = $stmt->fetch();
        if (!$row) {
            Response::error('Invoice layout not found.', 404);
        }
        $row['settings'] = is_string($row['settings_json'])
            ? (json_decode($row['settings_json'], true) ?? [])
            : [];
        Response::json(['layout' => $row]);
    }

    $stmt = $pdo->prepare('SELECT * FROM invoice_layouts WHERE business_id = :biz ORDER BY is_default DESC, id ASC');
    $stmt->execute([':biz' => $businessId]);
    $rows = array_map(function (array $r): array {
        $r['settings'] = is_string($r['settings_json']) ? (json_decode($r['settings_json'], true) ?? []) : [];
        return $r;
    }, $stmt->fetchAll());
    Response::json(['layouts' => $rows]);
}

if ($method === 'POST' || $method === 'PUT') {
    $input = Response::requestJson();
    if (!empty($_POST['payload']) && is_string($_POST['payload'])) {
        $decoded = json_decode($_POST['payload'], true);
        if (is_array($decoded)) $input = $decoded;
    }

    $id        = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name      = trim((string) ($input['name'] ?? ''));
    $design    = in_array($input['design'] ?? '', $allowedDesigns, true) ? $input['design'] : 'classic';
    $isDefault = !empty($input['is_default']) ? 1 : 0;

    if ($name === '') {
        Response::error('Layout name is required.', 422);
    }

    $logoPath = null;
    if (!empty($_FILES['logo']['tmp_name'])) {
        if ((int) $_FILES['logo']['size'] > 1048576) {
            Response::error('Invoice layout logo/watermark exceeds 1 MB limit.', 422);
        }
        $ext = strtolower(pathinfo((string) $_FILES['logo']['name'], PATHINFO_EXTENSION));
        if (in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true)) {
            $dir = dirname(__DIR__, 4) . '/public/uploads/logos';
            if (!is_dir($dir)) mkdir($dir, 0755, true);
            $fname = 'layout_' . time() . '_' . bin2hex(random_bytes(3)) . '.' . $ext;
            if (move_uploaded_file($_FILES['logo']['tmp_name'], $dir . '/' . $fname)) {
                $logoPath = 'uploads/logos/' . $fname;
            }
        }
    }

    $savedId = Database::transaction(function (PDO $db) use ($id, $businessId, $name, $design, $isDefault, $input, $logoPath): int {
        if ($isDefault) {
            $db->prepare('UPDATE invoice_layouts SET is_default = 0 WHERE business_id = :biz')
               ->execute([':biz' => $businessId]);
        }

        $params = [
            ':name'     => $name,
            ':design'   => $design,
            ':header'   => (string) ($input['header_text'] ?? ''),
            ':footer'   => (string) ($input['footer_text'] ?? ''),
            ':slogo'    => !empty($input['show_logo']) ? 1 : 0,
            ':sbiz'     => !empty($input['show_business_name']) ? 1 : 0,
            ':sloc'     => isset($input['show_location_name']) ? (!empty($input['show_location_name']) ? 1 : 0) : 1,
            ':scust'    => isset($input['show_customer']) ? (!empty($input['show_customer']) ? 1 : 0) : 1,
            ':spay'     => isset($input['show_payment_info']) ? (!empty($input['show_payment_info']) ? 1 : 0) : 1,
            ':sqr'      => !empty($input['show_qr_code']) ? 1 : 0,
            ':sjson'    => json_encode((array) ($input['settings'] ?? []), JSON_UNESCAPED_UNICODE),
            ':def'      => $isDefault,
        ];

        if ($id > 0) {
            $db->prepare(
                'UPDATE invoice_layouts SET
                    name = :name, design = :design, header_text = :header, footer_text = :footer,
                    logo = COALESCE(:logo, logo), show_logo = :slogo, show_business_name = :sbiz,
                    show_location_name = :sloc, show_customer = :scust, show_payment_info = :spay,
                    show_qr_code = :sqr, settings_json = :sjson, is_default = :def
                 WHERE id = :id AND business_id = :biz'
            )->execute(array_merge($params, [':logo' => $logoPath, ':id' => $id, ':biz' => $businessId]));
            return $id;
        }

        $db->prepare(
            'INSERT INTO invoice_layouts (
                business_id, name, design, header_text, footer_text, logo,
                show_logo, show_business_name, show_location_name, show_customer,
                show_payment_info, show_qr_code, settings_json, is_default
             ) VALUES (
                :biz, :name, :design, :header, :footer, :logo,
                :slogo, :sbiz, :sloc, :scust, :spay, :sqr, :sjson, :def
             )'
        )->execute(array_merge($params, [':biz' => $businessId, ':logo' => $logoPath]));
        return (int) $db->lastInsertId();
    });

    Response::json(['id' => $savedId, 'message' => 'Invoice layout saved.'], $id > 0 ? 200 : 201);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $chk = $pdo->prepare('SELECT is_default FROM invoice_layouts WHERE id = :id AND business_id = :biz LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    $row = $chk->fetch();
    if (!$row) {
        Response::error('Invoice layout not found.', 404);
    }
    if ((int) $row['is_default'] === 1) {
        Response::error('Cannot delete the default invoice layout.', 422);
    }
    $pdo->prepare('DELETE FROM invoice_layouts WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Invoice layout deleted.']);
}

Response::error('Method not allowed.', 405);

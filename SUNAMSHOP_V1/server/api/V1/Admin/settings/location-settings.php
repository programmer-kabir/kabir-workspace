<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

$id = (int) ($_GET['id'] ?? 0);

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT id, location_id, name, receipt_settings_json, invoice_layout_id, invoice_scheme_id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    $loc = $stmt->fetch();
    if (!$loc) {
        Response::error('Business location not found.', 404);
    }

    $loc['receipt_settings_json'] = is_string($loc['receipt_settings_json'])
        ? (json_decode($loc['receipt_settings_json'], true) ?? [])
        : [];

    $schemes = $pdo->prepare('SELECT id, name FROM invoice_schemes WHERE business_id = :biz ORDER BY id ASC');
    $schemes->execute([':biz' => $businessId]);

    $layouts = $pdo->prepare('SELECT id, name FROM invoice_layouts WHERE business_id = :biz ORDER BY id ASC');
    $layouts->execute([':biz' => $businessId]);

    Response::json([
        'location'        => $loc,
        'invoice_schemes' => $schemes->fetchAll(),
        'invoice_layouts' => $layouts->fetchAll(),
    ]);
}

if ($method === 'PUT' || $method === 'POST') {
    $input = Response::requestJson();
    $targetId = $id ?: (int) ($input['id'] ?? 0);

    $stmt = $pdo->prepare('SELECT id FROM business_locations WHERE id = :id AND business_id = :biz LIMIT 1');
    $stmt->execute([':id' => $targetId, ':biz' => $businessId]);
    if (!$stmt->fetch()) {
        Response::error('Business location not found.', 404);
    }

    $receiptSettings = [
        'auto_print'        => !empty($input['auto_print']) ? 1 : 0,
        'printer_type'      => ($input['printer_type'] ?? 'browser') === 'printer' ? 'printer' : 'browser',
        'invoice_layout_id' => !empty($input['invoice_layout_id']) ? (int) $input['invoice_layout_id'] : 1,
        'invoice_scheme_id' => !empty($input['invoice_scheme_id']) ? (int) $input['invoice_scheme_id'] : 1,
    ];

    $pdo->prepare(
        'UPDATE business_locations
         SET receipt_settings_json = :json,
             invoice_layout_id = :lid,
             invoice_scheme_id = :sid
         WHERE id = :id'
    )->execute([
        ':json' => json_encode($receiptSettings),
        ':lid'  => $receiptSettings['invoice_layout_id'],
        ':sid'  => $receiptSettings['invoice_scheme_id'],
        ':id'   => $targetId,
    ]);

    Response::json([
        'message'          => 'Location receipt settings updated successfully.',
        'receipt_settings' => $receiptSettings,
    ]);
}

Response::error('Method not allowed.', 405);

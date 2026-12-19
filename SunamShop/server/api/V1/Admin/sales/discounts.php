<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'sell.create', 'sell.update', 'settings.manage']);

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        'SELECT d.*,
                b.name AS brand_name,
                c.name AS category_name,
                bl.name AS location_name
         FROM discounts d
         LEFT JOIN brands b ON b.id = d.brand_id
         LEFT JOIN categories c ON c.id = d.category_id
         LEFT JOIN business_locations bl ON bl.id = d.location_id
         WHERE d.business_id = :biz
         ORDER BY d.priority DESC, d.id DESC'
    );
    $stmt->execute([':biz' => $businessId]);
    $rows = $stmt->fetchAll();

    $prodNameMap = [];
    $pStmt = $pdo->prepare('SELECT id, name FROM products WHERE business_id = :biz');
    $pStmt->execute([':biz' => $businessId]);
    foreach ($pStmt->fetchAll() as $pr) {
        $prodNameMap[(int) $pr['id']] = $pr['name'];
    }

    foreach ($rows as &$r) {
        $pids = is_string($r['product_ids_json'] ?? null)
            ? array_values(array_map('intval', json_decode($r['product_ids_json'], true) ?? []))
            : [];
        $r['product_ids']   = $pids;
        $r['product_names'] = array_values(array_filter(array_map(fn (int $pid) => $prodNameMap[$pid] ?? null, $pids)));
    }
    unset($r);

    Response::json(['discounts' => $rows]);
}

if ($method === 'POST') {
    $input = Response::requestJson();

    // Bulk deactivate selected discounts
    if (($input['action'] ?? '') === 'deactivate_selected') {
        $ids = array_values(array_unique(array_filter(array_map('intval', (array) ($input['ids'] ?? [])))));
        if (empty($ids)) {
            Response::error('Select at least one discount.', 422);
        }
        $placeholders = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $pdo->prepare("UPDATE discounts SET is_active = 0 WHERE business_id = ? AND id IN ({$placeholders})");
        $stmt->execute(array_merge([$businessId], $ids));
        Response::json(['affected' => $stmt->rowCount()]);
    }

    $name     = trim((string) ($input['name'] ?? ''));
    $locId    = !empty($input['location_id']) ? (int) $input['location_id'] : null;
    $discType = ($input['discount_type'] ?? 'percentage') === 'fixed' ? 'fixed' : 'percentage';
    $discAmt  = max(0.0, (float) ($input['discount_amount'] ?? 0));
    if ($name === '' || !$locId) {
        Response::error('Discount name and branch are required.', 422);
    }

    $pids = array_values(array_unique(array_filter(array_map('intval', (array) ($input['product_ids'] ?? [])))));
    $pdo->prepare(
        'INSERT INTO discounts (
            business_id, name, product_ids_json, brand_id, category_id, location_id,
            priority, discount_type, discount_amount, starts_at, ends_at,
            is_active, spg, applicable_in_cg
         ) VALUES (
            :biz, :name, :pids, :brand, :cat, :lid,
            :prio, :dtype, :damt, :sa, :ea,
            :active, :spg, :cg
         )'
    )->execute([
        ':biz'    => $businessId,
        ':name'   => $name,
        ':pids'   => !empty($pids) ? json_encode($pids) : null,
        ':brand'  => !empty($input['brand_id']) ? (int) $input['brand_id'] : null,
        ':cat'    => !empty($input['category_id']) ? (int) $input['category_id'] : null,
        ':lid'    => $locId,
        ':prio'   => (int) ($input['priority'] ?? 0),
        ':dtype'  => $discType,
        ':damt'   => $discAmt,
        ':sa'     => !empty($input['starts_at']) ? str_replace('T', ' ', trim((string) $input['starts_at'])) : null,
        ':ea'     => !empty($input['ends_at']) ? str_replace('T', ' ', trim((string) $input['ends_at'])) : null,
        ':active' => isset($input['is_active']) ? (!empty($input['is_active']) ? 1 : 0) : 1,
        ':spg'    => trim((string) ($input['spg'] ?? '')) ?: null,
        ':cg'     => !empty($input['applicable_in_cg']) ? 1 : 0,
    ]);

    Response::json(['id' => (int) $pdo->lastInsertId()], 201);
}

if ($method === 'PUT') {
    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name  = trim((string) ($input['name'] ?? ''));
    if ($id <= 0 || $name === '') {
        Response::error('Discount ID and name are required.', 422);
    }

    $pids = array_values(array_unique(array_filter(array_map('intval', (array) ($input['product_ids'] ?? [])))));
    $pdo->prepare(
        'UPDATE discounts SET
            name = :name, product_ids_json = :pids, brand_id = :brand, category_id = :cat,
            location_id = :lid, priority = :prio, discount_type = :dtype, discount_amount = :damt,
            starts_at = :sa, ends_at = :ea, is_active = :active, spg = :spg, applicable_in_cg = :cg
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':name'   => $name,
        ':pids'   => !empty($pids) ? json_encode($pids) : null,
        ':brand'  => !empty($input['brand_id']) ? (int) $input['brand_id'] : null,
        ':cat'    => !empty($input['category_id']) ? (int) $input['category_id'] : null,
        ':lid'    => !empty($input['location_id']) ? (int) $input['location_id'] : null,
        ':prio'   => (int) ($input['priority'] ?? 0),
        ':dtype'  => ($input['discount_type'] ?? 'percentage') === 'fixed' ? 'fixed' : 'percentage',
        ':damt'   => max(0.0, (float) ($input['discount_amount'] ?? 0)),
        ':sa'     => !empty($input['starts_at']) ? str_replace('T', ' ', trim((string) $input['starts_at'])) : null,
        ':ea'     => !empty($input['ends_at']) ? str_replace('T', ' ', trim((string) $input['ends_at'])) : null,
        ':active' => !empty($input['is_active']) ? 1 : 0,
        ':spg'    => trim((string) ($input['spg'] ?? '')) ?: null,
        ':cg'     => !empty($input['applicable_in_cg']) ? 1 : 0,
        ':id'     => $id,
        ':biz'    => $businessId,
    ]);

    Response::json(['message' => 'Discount updated.']);
}

if ($method === 'DELETE') {
    $id = (int) ($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM discounts WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Discount deleted.']);
}

Response::error('Method not allowed.', 405);

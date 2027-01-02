<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, [
        'tax_rate.manage', 'product.view', 'product.create', 'product.update',
        'purchase.create', 'sell.create', 'sell.view', 'pos.create', 'pos.view',
        'expense.manage', 'report.view',
    ]);
    $stmt = $pdo->prepare('SELECT * FROM tax_rates WHERE business_id = :biz ORDER BY id ASC');
    $stmt->execute([':biz' => $businessId]);
    $all = $stmt->fetchAll();

    $byId = [];
    foreach ($all as $t) {
        $byId[(int) $t['id']] = $t['name'] . ' (' . (float) $t['amount'] . '%)';
    }

    $rates  = [];
    $groups = [];
    foreach ($all as $row) {
        $subIds = is_string($row['sub_tax_ids_json'])
            ? (json_decode($row['sub_tax_ids_json'], true) ?? [])
            : [];
        $row['sub_tax_ids'] = array_map('intval', $subIds);
        $row['sub_tax_names'] = array_values(array_filter(array_map(fn($sid) => $byId[$sid] ?? null, $row['sub_tax_ids'])));

        if ((int) $row['is_tax_group'] === 1) {
            $groups[] = $row;
        } else {
            $rates[] = $row;
        }
    }

    Response::json([
        'tax_rates'  => $rates,
        'tax_groups' => $groups,
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($authUser, 'tax_rate.manage');
    $input      = Response::requestJson();
    $name       = trim((string) ($input['name'] ?? ''));
    $isGroup    = !empty($input['is_tax_group']) ? 1 : 0;
    $subTaxIds  = array_values(array_unique(array_map('intval', (array) ($input['sub_tax_ids'] ?? []))));
    $amount     = (float) ($input['amount'] ?? 0);

    if ($name === '') {
        Response::error('Tax name is required.', 422);
    }

    if ($isGroup) {
        $subTaxIds = array_values(array_filter($subTaxIds, static fn(int $sid): bool => $sid > 0));
        if (empty($subTaxIds)) {
            Response::error('Select at least one sub tax.', 422);
        }
        $placeholders = implode(',', array_fill(0, count($subTaxIds), '?'));
        $sumStmt = $pdo->prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS total FROM tax_rates WHERE business_id = ? AND is_tax_group = 0 AND id IN ({$placeholders})");
        $sumStmt->execute(array_merge([$businessId], $subTaxIds));
        $agg = $sumStmt->fetch(PDO::FETCH_ASSOC) ?: ['cnt' => 0, 'total' => 0];
        if ((int) $agg['cnt'] !== count($subTaxIds)) {
            Response::error('One or more selected sub taxes are invalid or are tax groups.', 422);
        }
        $amount = (float) $agg['total'];
    }

    $pdo->prepare(
        'INSERT INTO tax_rates (business_id, name, amount, is_tax_group, for_tax_group, sub_tax_ids_json)
         VALUES (:biz, :name, :amt, :is_grp, :for_grp, :subs)'
    )->execute([
        ':biz'     => $businessId,
        ':name'    => $name,
        ':amt'     => $amount,
        ':is_grp'  => $isGroup,
        ':for_grp' => !empty($input['for_tax_group']) ? 1 : 0,
        ':subs'    => $isGroup ? json_encode($subTaxIds) : null,
    ]);

    Response::json(['id' => (int) $pdo->lastInsertId()], 201);
}

if ($method === 'PUT') {
    PermissionMiddleware::requirePermission($authUser, 'tax_rate.manage');
    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name  = trim((string) ($input['name'] ?? ''));

    if ($id <= 0 || $name === '') {
        Response::error('ID and name are required.', 422);
    }

    $exStmt = $pdo->prepare('SELECT * FROM tax_rates WHERE id = :id AND business_id = :biz LIMIT 1');
    $exStmt->execute([':id' => $id, ':biz' => $businessId]);
    $existing = $exStmt->fetch(PDO::FETCH_ASSOC);
    if (!$existing) {
        Response::error('Tax rate not found.', 404);
    }

    $isGroup = array_key_exists('is_tax_group', $input)
        ? (!empty($input['is_tax_group']) ? 1 : 0)
        : (int) $existing['is_tax_group'];
    $forGroup = array_key_exists('for_tax_group', $input)
        ? (!empty($input['for_tax_group']) ? 1 : 0)
        : (int) $existing['for_tax_group'];
    $amount = array_key_exists('amount', $input)
        ? (float) $input['amount']
        : (float) $existing['amount'];

    $subTaxIds = [];
    if ($isGroup) {
        $rawSubs = array_key_exists('sub_tax_ids', $input)
            ? (array) ($input['sub_tax_ids'] ?? [])
            : (is_string($existing['sub_tax_ids_json'] ?? null) ? (json_decode($existing['sub_tax_ids_json'], true) ?? []) : []);
        $subTaxIds = array_values(array_unique(array_filter(array_map('intval', $rawSubs), static fn(int $sid): bool => $sid > 0 && $sid !== $id)));
        if (empty($subTaxIds)) {
            Response::error('Select at least one valid sub tax (cannot reference itself).', 422);
        }
        $placeholders = implode(',', array_fill(0, count($subTaxIds), '?'));
        $sumStmt = $pdo->prepare("SELECT COUNT(*) AS cnt, COALESCE(SUM(amount), 0) AS total FROM tax_rates WHERE business_id = ? AND is_tax_group = 0 AND id IN ({$placeholders})");
        $sumStmt->execute(array_merge([$businessId], $subTaxIds));
        $agg = $sumStmt->fetch(PDO::FETCH_ASSOC) ?: ['cnt' => 0, 'total' => 0];
        if ((int) $agg['cnt'] !== count($subTaxIds)) {
            Response::error('One or more selected sub taxes are invalid or are tax groups.', 422);
        }
        $amount = (float) $agg['total'];
    }

    $pdo->prepare(
        'UPDATE tax_rates
         SET name = :name, amount = :amt, is_tax_group = :is_grp, for_tax_group = :for_grp, sub_tax_ids_json = :subs
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':name'    => $name,
        ':amt'     => $amount,
        ':is_grp'  => $isGroup,
        ':for_grp' => $forGroup,
        ':subs'    => $isGroup ? json_encode($subTaxIds) : null,
        ':id'      => $id,
        ':biz'     => $businessId,
    ]);

    Response::json(['message' => 'Tax rate updated.']);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'tax_rate.manage');
    $id = (int) ($_GET['id'] ?? 0);
    $stmt = $pdo->prepare('DELETE FROM tax_rates WHERE id = :id AND business_id = :biz');
    $stmt->execute([':id' => $id, ':biz' => $businessId]);
    if ($stmt->rowCount() === 0) {
        Response::error('Tax rate not found.', 404);
    }
    Response::json(['message' => 'Tax rate deleted.']);
}

Response::error('Method not allowed.', 405);

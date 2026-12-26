<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['product.view', 'product.create', 'product.update']);
    $tStmt = $pdo->prepare('SELECT * FROM variation_templates WHERE business_id = :biz ORDER BY id ASC');
    $tStmt->execute([':biz' => $businessId]);
    $templates = $tStmt->fetchAll();

    $byTemplate = [];
    if (!empty($templates)) {
        $tIds = array_map(static fn (array $row): int => (int) $row['id'], $templates);
        $ph = implode(',', array_fill(0, count($tIds), '?'));
        $vStmt = $pdo->prepare("SELECT * FROM variation_template_values WHERE variation_template_id IN ({$ph}) ORDER BY id ASC");
        $vStmt->execute($tIds);
        foreach ($vStmt->fetchAll() as $v) {
            $byTemplate[(int) $v['variation_template_id']][] = $v;
        }
    }

    foreach ($templates as &$t) {
        $t['values'] = $byTemplate[(int) $t['id']] ?? [];
    }

    Response::json(['variations' => $templates]);
}

if ($method === 'POST') {
    PermissionMiddleware::requirePermission($authUser, 'product.create');
    $input  = Response::requestJson();
    $name   = trim((string) ($input['name'] ?? ''));
    $values = array_values(array_filter(array_map('trim', (array) ($input['values'] ?? []))));

    if ($name === '') {
        Response::error('Variation name is required.', 422);
    }

    $id = Database::transaction(function (PDO $db) use ($businessId, $name, $values): int {
        $db->prepare('INSERT INTO variation_templates (business_id, name) VALUES (:biz, :name)')
           ->execute([':biz' => $businessId, ':name' => $name]);
        $tid = (int) $db->lastInsertId();

        $ins = $db->prepare('INSERT INTO variation_template_values (variation_template_id, name) VALUES (:tid, :val)');
        foreach ($values as $val) {
            $ins->execute([':tid' => $tid, ':val' => $val]);
        }
        return $tid;
    });

    Response::json(['id' => $id], 201);
}

if ($method === 'PUT') {
    PermissionMiddleware::requirePermission($authUser, 'product.update');
    $input  = Response::requestJson();
    $id     = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $name   = trim((string) ($input['name'] ?? ''));
    $values = array_values(array_filter(array_map('trim', (array) ($input['values'] ?? []))));

    if ($id <= 0 || $name === '') {
        Response::error('ID and name are required.', 422);
    }

    Database::transaction(function (PDO $db) use ($id, $businessId, $name, $values): void {
        $chk = $db->prepare('SELECT id FROM variation_templates WHERE id = :id AND business_id = :biz LIMIT 1');
        $chk->execute([':id' => $id, ':biz' => $businessId]);
        if (!$chk->fetch()) {
            Response::error('Variation template not found.', 404);
        }

        $db->prepare('UPDATE variation_templates SET name = :name WHERE id = :id AND business_id = :biz')
           ->execute([':name' => $name, ':id' => $id, ':biz' => $businessId]);
        $db->prepare('DELETE FROM variation_template_values WHERE variation_template_id = :tid')
           ->execute([':tid' => $id]);

        $ins = $db->prepare('INSERT INTO variation_template_values (variation_template_id, name) VALUES (:tid, :val)');
        foreach ($values as $val) {
            $ins->execute([':tid' => $id, ':val' => $val]);
        }
    });

    Response::json(['message' => 'Variation template updated.']);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requirePermission($authUser, 'product.delete');
    $id = (int) ($_GET['id'] ?? 0);
    $pdo->prepare('DELETE FROM variation_templates WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Variation template deleted.']);
}

Response::error('Method not allowed.', 405);

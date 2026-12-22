<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'selling_price_group.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET' && isset($_GET['export'])) {
    $groups = $pdo->prepare('SELECT id, name FROM selling_price_groups WHERE business_id = :biz ORDER BY id ASC');
    $groups->execute([':biz' => $businessId]);
    $groupList = $groups->fetchAll();

    $headers = ['product_name', 'sku'];
    foreach ($groupList as $g) {
        $headers[] = $g['name'];
    }

    $vars = $pdo->prepare(
        'SELECT p.name AS product_name, v.id AS variation_id, v.sub_sku
         FROM variations v
         INNER JOIN products p ON p.id = v.product_id
         WHERE p.business_id = :biz
         ORDER BY p.id ASC'
    );
    $vars->execute([':biz' => $businessId]);

    $priceMap = [];
    foreach ($pdo->query('SELECT variation_id, price_group_id, price_inc_tax FROM variation_group_prices')->fetchAll() as $gp) {
        $priceMap[(int) $gp['variation_id']][(int) $gp['price_group_id']] = $gp['price_inc_tax'];
    }

    $rows = [];
    foreach ($vars->fetchAll() as $v) {
        $row = [$v['product_name'], $v['sub_sku']];
        foreach ($groupList as $g) {
            $row[] = $priceMap[(int) $v['variation_id']][(int) $g['id']] ?? '';
        }
        $rows[] = $row;
    }

    CsvHelper::sendCsvDownload('selling_price_group_prices.csv', $headers, $rows);
}

if ($method === 'POST') {
    $rows = CsvHelper::parseUploadedRows();
    $groups = $pdo->prepare('SELECT id, name FROM selling_price_groups WHERE business_id = :biz');
    $groups->execute([':biz' => $businessId]);
    $groupByName = [];
    foreach ($groups->fetchAll() as $g) {
        $groupByName[strtolower(trim($g['name']))] = (int) $g['id'];
    }

    $updated = 0;
    $upsert = $pdo->prepare(
        'INSERT INTO variation_group_prices (variation_id, price_group_id, price_inc_tax)
         VALUES (:vid, :gid, :price)
         ON DUPLICATE KEY UPDATE price_inc_tax = VALUES(price_inc_tax)'
    );

    foreach ($rows as $r) {
        $sku = trim((string) ($r['sku'] ?? ''));
        if ($sku === '') continue;

        $vStmt = $pdo->prepare(
            'SELECT v.id FROM variations v INNER JOIN products p ON p.id = v.product_id
             WHERE p.business_id = :biz AND v.sub_sku = :sku LIMIT 1'
        );
        $vStmt->execute([':biz' => $businessId, ':sku' => $sku]);
        $vid = (int) ($vStmt->fetchColumn() ?: 0);
        if (!$vid) continue;

        foreach ($groupByName as $gKey => $gid) {
            if (isset($r[$gKey]) && $r[$gKey] !== '') {
                $upsert->execute([':vid' => $vid, ':gid' => $gid, ':price' => (float) $r[$gKey]]);
                $updated++;
            }
        }
    }

    Response::json(['updated' => $updated]);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'sell.create', 'sell.update', 'settings.manage']);

if (!OfferService::tablesReady($pdo)) {
    if ($method === 'GET') {
        Response::json(['offers' => [], 'migration_pending' => true]);
    }
    Response::error('Offer tables are not created yet. Please run phase7_offers.sql in phpMyAdmin first.', 503);
}

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        "SELECT b.*,
                gp.name AS get_product_name, gp.sku AS get_product_sku,
                gv.name AS get_variation_name, gv.sell_price_inc_tax AS get_variation_price
         FROM bxgy_offers b
         LEFT JOIN products gp ON gp.id = b.get_product_id
         LEFT JOIN variations gv ON gv.id = b.get_variation_id
         WHERE b.business_id = :biz
         ORDER BY b.is_active DESC, b.priority DESC, b.id DESC"
    );
    $stmt->execute([':biz' => $businessId]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $prodMap = [];
    $pStmt = $pdo->prepare('SELECT id, name, sku FROM products WHERE business_id = :biz');
    $pStmt->execute([':biz' => $businessId]);
    foreach ($pStmt->fetchAll(PDO::FETCH_ASSOC) as $p) {
        $prodMap[(int) $p['id']] = $p['name'] . ' (' . $p['sku'] . ')';
    }

    $varMap = [];
    $vStmt = $pdo->prepare(
        'SELECT v.id, p.name, v.name AS vname, p.sku
         FROM variations v INNER JOIN products p ON p.id = v.product_id
         WHERE p.business_id = :biz'
    );
    $vStmt->execute([':biz' => $businessId]);
    foreach ($vStmt->fetchAll(PDO::FETCH_ASSOC) as $v) {
        $vn = strtoupper(trim((string) $v['vname']));
        $label = $v['name'] . ($vn !== '' && $vn !== 'DUMMY' && $vn !== 'SINGLE' ? " ({$v['vname']})" : '') . " [{$v['sku']}]";
        $varMap[(int) $v['id']] = $label;
    }

    $catMap = [];
    $cStmt = $pdo->prepare('SELECT id, name FROM categories WHERE business_id = :biz');
    $cStmt->execute([':biz' => $businessId]);
    foreach ($cStmt->fetchAll(PDO::FETCH_ASSOC) as $c) {
        $catMap[(int) $c['id']] = $c['name'];
    }

    foreach ($rows as &$r) {
        $r['id']                     = (int) $r['id'];
        $r['buy_target_id']          = (int) $r['buy_target_id'];
        $r['buy_qty']                = (float) $r['buy_qty'];
        $r['get_product_id']         = $r['get_product_id'] !== null ? (int) $r['get_product_id'] : null;
        $r['get_variation_id']       = $r['get_variation_id'] !== null ? (int) $r['get_variation_id'] : null;
        $r['get_qty']                = (float) $r['get_qty'];
        $r['max_gift_qty_per_order'] = $r['max_gift_qty_per_order'] !== null ? (float) $r['max_gift_qty_per_order'] : null;
        $r['priority']               = (int) $r['priority'];
        $r['is_active']              = (int) $r['is_active'];
        $r['buy_target_label'] = match ($r['buy_scope']) {
            'variation' => $varMap[$r['buy_target_id']] ?? ('Variation #' . $r['buy_target_id']),
            'category'  => $catMap[$r['buy_target_id']] ?? ('Category #' . $r['buy_target_id']),
            default     => $prodMap[$r['buy_target_id']] ?? ('Product #' . $r['buy_target_id']),
        };
        $r['get_target_label'] = $r['get_mode'] === 'same_item'
            ? 'Same qualifying item'
            : ($varMap[(int) ($r['get_variation_id'] ?? 0)] ?? ($r['get_product_name'] ?? '—'));
    }
    unset($r);

    Response::json(['offers' => $rows, 'migration_pending' => false]);
}

function validateBxgyPayload(PDO $pdo, int $businessId, array $input): array
{
    $nameBn = trim((string) ($input['name_bn'] ?? ''));
    $nameEn = trim((string) ($input['name_en'] ?? ''));
    if ($nameBn === '' && $nameEn === '') {
        Response::error('Offer name is required.', 422);
    }

    $buyScope = (string) ($input['buy_scope'] ?? 'product');
    if (!in_array($buyScope, ['product', 'variation', 'category'], true)) {
        $buyScope = 'product';
    }
    $buyTargetId = (int) ($input['buy_target_id'] ?? 0);
    if ($buyTargetId <= 0) {
        Response::error('Please select a qualifying buy product / variation / category.', 422);
    }

    // Tenant ownership check on buy target
    if ($buyScope === 'product') {
        $c = $pdo->prepare('SELECT id FROM products WHERE id = :id AND business_id = :biz LIMIT 1');
        $c->execute([':id' => $buyTargetId, ':biz' => $businessId]);
        if (!$c->fetchColumn()) {
            Response::error('Selected buy product not found.', 422);
        }
    } elseif ($buyScope === 'variation') {
        $c = $pdo->prepare('SELECT v.id FROM variations v INNER JOIN products p ON p.id = v.product_id WHERE v.id = :id AND p.business_id = :biz LIMIT 1');
        $c->execute([':id' => $buyTargetId, ':biz' => $businessId]);
        if (!$c->fetchColumn()) {
            Response::error('Selected buy variation not found.', 422);
        }
    } else {
        $c = $pdo->prepare('SELECT id FROM categories WHERE id = :id AND business_id = :biz LIMIT 1');
        $c->execute([':id' => $buyTargetId, ':biz' => $businessId]);
        if (!$c->fetchColumn()) {
            Response::error('Selected buy category not found.', 422);
        }
    }

    $buyQty = max(0.01, round((float) ($input['buy_qty'] ?? 0), 2));
    $getQty = max(0.01, round((float) ($input['get_qty'] ?? 0), 2));
    $getMode = ($input['get_mode'] ?? 'same_item') === 'specific_variation' ? 'specific_variation' : 'same_item';
    $getProdId = null;
    $getVarId  = null;

    if ($getMode === 'specific_variation') {
        $getVarId = (int) ($input['get_variation_id'] ?? 0);
        if ($getVarId <= 0) {
            Response::error('Please select a free gift product variation.', 422);
        }
        $g = $pdo->prepare('SELECT v.product_id FROM variations v INNER JOIN products p ON p.id = v.product_id WHERE v.id = :vid AND p.business_id = :biz LIMIT 1');
        $g->execute([':vid' => $getVarId, ':biz' => $businessId]);
        $foundPid = $g->fetchColumn();
        if (!$foundPid) {
            Response::error('Selected free gift variation not found.', 422);
        }
        $getProdId = (int) $foundPid;
    }

    $maxGift = isset($input['max_gift_qty_per_order']) && $input['max_gift_qty_per_order'] !== '' && $input['max_gift_qty_per_order'] !== null
        ? max(0.01, round((float) $input['max_gift_qty_per_order'], 2))
        : null;

    return [
        ':tbn'     => $nameBn !== '' ? $nameBn : $nameEn,
        ':ten'     => $nameEn !== '' ? $nameEn : null,
        ':bscope'  => $buyScope,
        ':btarget' => $buyTargetId,
        ':bqty'    => $buyQty,
        ':gmode'   => $getMode,
        ':gpid'    => $getProdId,
        ':gvid'    => $getVarId,
        ':gqty'    => $getQty,
        ':maxg'    => $maxGift,
        ':prio'    => (int) ($input['priority'] ?? 0),
        ':sa'      => OfferService::normalizeDateTime($input['starts_at'] ?? null),
        ':ea'      => OfferService::normalizeDateTime($input['ends_at'] ?? null),
        ':act'     => array_key_exists('is_active', $input) ? (!empty($input['is_active']) ? 1 : 0) : 1,
    ];
}

if ($method === 'POST') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'settings.manage']);
    $input = Response::requestJson();

    if (($input['action'] ?? '') === 'toggle') {
        $id = (int) ($input['id'] ?? 0);
        if ($id <= 0) {
            Response::error('Offer ID is required.', 422);
        }
        $nextActive = !empty($input['is_active']) ? 1 : 0;
        $pdo->prepare('UPDATE bxgy_offers SET is_active = :act WHERE id = :id AND business_id = :biz')
            ->execute([':act' => $nextActive, ':id' => $id, ':biz' => $businessId]);
        Response::json(['message' => 'Offer status updated.', 'is_active' => $nextActive]);
    }

    $params = validateBxgyPayload($pdo, $businessId, $input);
    $params[':biz'] = $businessId;
    $params[':uid'] = (int) $authUser['id'];

    $pdo->prepare(
        'INSERT INTO bxgy_offers (
            business_id, name_bn, name_en, buy_scope, buy_target_id, buy_qty,
            get_mode, get_product_id, get_variation_id, get_qty, max_gift_qty_per_order,
            priority, starts_at, ends_at, is_active, created_by
         ) VALUES (
            :biz, :tbn, :ten, :bscope, :btarget, :bqty,
            :gmode, :gpid, :gvid, :gqty, :maxg,
            :prio, :sa, :ea, :act, :uid
         )'
    )->execute($params);

    Response::json(['id' => (int) $pdo->lastInsertId()], 201);
}

if ($method === 'PUT') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'settings.manage']);
    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    if ($id <= 0) {
        Response::error('Offer ID is required.', 422);
    }

    $params = validateBxgyPayload($pdo, $businessId, $input);
    $params[':id']  = $id;
    $params[':biz'] = $businessId;

    $pdo->prepare(
        'UPDATE bxgy_offers SET
            name_bn = :tbn, name_en = :ten, buy_scope = :bscope, buy_target_id = :btarget,
            buy_qty = :bqty, get_mode = :gmode, get_product_id = :gpid, get_variation_id = :gvid,
            get_qty = :gqty, max_gift_qty_per_order = :maxg, priority = :prio,
            starts_at = :sa, ends_at = :ea, is_active = :act
         WHERE id = :id AND business_id = :biz'
    )->execute($params);

    Response::json(['message' => 'Buy X Get Y offer updated.']);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'settings.manage']);
    $id = (int) ($_GET['id'] ?? 0);
    if ($id <= 0) {
        Response::error('Offer ID is required.', 422);
    }
    $pdo->prepare('DELETE FROM bxgy_offers WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Offer deleted.']);
}

Response::error('Method not allowed.', 405);

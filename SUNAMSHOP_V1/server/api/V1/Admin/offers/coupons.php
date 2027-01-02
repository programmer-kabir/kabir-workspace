<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requireAnyPermission($authUser, ['sell.view', 'sell.create', 'sell.update', 'settings.manage']);

if (!OfferService::tablesReady($pdo)) {
    if ($method === 'GET') {
        Response::json([
            'coupons'           => [],
            'migration_pending' => true,
            'summary'           => ['total' => 0, 'active' => 0, 'total_redemptions' => 0, 'total_discount' => 0.0],
        ]);
    }
    Response::error('Offer tables are not created yet. Please run phase7_offers.sql in phpMyAdmin first.', 503);
}

if ($method === 'GET') {
    $stmt = $pdo->prepare(
        "SELECT c.*,
                COALESCE((SELECT COUNT(*) FROM coupon_redemptions cr WHERE cr.coupon_id = c.id AND cr.status IN ('reserved','redeemed')), 0) AS active_redemptions,
                COALESCE((SELECT SUM(cr.discount_amount) FROM coupon_redemptions cr WHERE cr.coupon_id = c.id AND cr.status IN ('reserved','redeemed')), 0) AS total_discount_given
         FROM coupons c
         WHERE c.business_id = :biz
         ORDER BY c.is_active DESC, c.id DESC"
    );
    $stmt->execute([':biz' => $businessId]);
    $rows = $stmt->fetchAll(PDO::FETCH_ASSOC);

    $activeCount = 0;
    $totalRedemp = 0;
    $totalDisc   = 0.0;
    foreach ($rows as &$r) {
        $r['id']                  = (int) $r['id'];
        $r['discount_value']      = round((float) $r['discount_value'], 2);
        $r['max_discount_amount'] = $r['max_discount_amount'] !== null ? round((float) $r['max_discount_amount'], 2) : null;
        $r['min_order_amount']    = round((float) $r['min_order_amount'], 2);
        $r['usage_limit_total']   = $r['usage_limit_total'] !== null ? (int) $r['usage_limit_total'] : null;
        $r['usage_limit_per_user'] = $r['usage_limit_per_user'] !== null ? (int) $r['usage_limit_per_user'] : null;
        $r['used_count']          = (int) $r['used_count'];
        $r['first_order_only']    = (int) $r['first_order_only'];
        $r['is_active']           = (int) $r['is_active'];
        $r['active_redemptions']  = (int) $r['active_redemptions'];
        $r['total_discount_given'] = round((float) $r['total_discount_given'], 2);
        $r['applies_to_ids']      = is_string($r['applies_to_ids_json'] ?? null)
            ? array_values(array_map('intval', json_decode($r['applies_to_ids_json'], true) ?? []))
            : [];
        if ($r['is_active'] === 1) {
            $activeCount++;
        }
        $totalRedemp += $r['active_redemptions'];
        $totalDisc   += $r['total_discount_given'];
    }
    unset($r);

    Response::json([
        'coupons'           => $rows,
        'migration_pending' => false,
        'summary'           => [
            'total'             => count($rows),
            'active'            => $activeCount,
            'total_redemptions' => $totalRedemp,
            'total_discount'    => round($totalDisc, 2),
        ],
    ]);
}

if ($method === 'POST') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'settings.manage']);
    $input = Response::requestJson();

    if (($input['action'] ?? '') === 'toggle') {
        $id = (int) ($input['id'] ?? 0);
        if ($id <= 0) {
            Response::error('Coupon ID is required.', 422);
        }
        $nextActive = !empty($input['is_active']) ? 1 : 0;
        $stmt = $pdo->prepare('UPDATE coupons SET is_active = :act WHERE id = :id AND business_id = :biz');
        $stmt->execute([':act' => $nextActive, ':id' => $id, ':biz' => $businessId]);
        if ($stmt->rowCount() === 0) {
            $chk = $pdo->prepare('SELECT id FROM coupons WHERE id = :id AND business_id = :biz LIMIT 1');
            $chk->execute([':id' => $id, ':biz' => $businessId]);
            if (!$chk->fetchColumn()) {
                Response::error('Coupon not found.', 404);
            }
        }
        Response::json(['message' => 'Coupon status updated.', 'is_active' => $nextActive]);
    }

    $code    = OfferService::normalizeCouponCode((string) ($input['code'] ?? ''));
    $titleBn = trim((string) ($input['title_bn'] ?? ''));
    $titleEn = trim((string) ($input['title_en'] ?? ''));
    $dType   = (string) ($input['discount_type'] ?? 'fixed');
    if (!in_array($dType, ['percentage', 'fixed', 'free_shipping'], true)) {
        $dType = 'fixed';
    }
    $dVal    = $dType === 'free_shipping' ? 0.0 : max(0.0, round((float) ($input['discount_value'] ?? 0), 2));
    if ($dType === 'percentage' && $dVal > 100.0) {
        $dVal = 100.0;
    }

    if ($code === '' || !preg_match('/^[A-Z0-9_-]{3,40}$/', $code)) {
        Response::error('Coupon code must be 3–40 letters, numbers, hyphens, or underscores.', 422);
    }
    if ($titleBn === '' && $titleEn === '') {
        Response::error('Coupon title is required.', 422);
    }
    if ($dType !== 'free_shipping' && $dVal <= 0) {
        Response::error('Discount value must be greater than zero.', 422);
    }

    $dup = $pdo->prepare('SELECT id FROM coupons WHERE business_id = :biz AND code = :code LIMIT 1');
    $dup->execute([':biz' => $businessId, ':code' => $code]);
    if ($dup->fetchColumn()) {
        Response::error("Coupon code '{$code}' already exists.", 409);
    }

    $scopeType = (string) ($input['applies_to_type'] ?? 'all');
    if (!in_array($scopeType, ['all', 'category', 'product'], true)) {
        $scopeType = 'all';
    }
    $scopeIds = array_values(array_unique(array_filter(array_map('intval', (array) ($input['applies_to_ids'] ?? [])))));

    $maxCap   = isset($input['max_discount_amount']) && $input['max_discount_amount'] !== '' && $input['max_discount_amount'] !== null
        ? max(0.0, round((float) $input['max_discount_amount'], 2))
        : null;
    $limTotal = isset($input['usage_limit_total']) && $input['usage_limit_total'] !== '' && $input['usage_limit_total'] !== null
        ? max(1, (int) $input['usage_limit_total'])
        : null;
    $limUser  = isset($input['usage_limit_per_user']) && $input['usage_limit_per_user'] !== '' && $input['usage_limit_per_user'] !== null
        ? max(1, (int) $input['usage_limit_per_user'])
        : null;

    $pdo->prepare(
        'INSERT INTO coupons (
            business_id, code, title_bn, title_en, discount_type, discount_value,
            max_discount_amount, min_order_amount, usage_limit_total, usage_limit_per_user,
            first_order_only, applies_to_type, applies_to_ids_json,
            starts_at, ends_at, is_active, created_by
         ) VALUES (
            :biz, :code, :tbn, :ten, :dtype, :dval,
            :mcap, :min_ord, :ltot, :lusr,
            :fo, :stype, :sids,
            :sa, :ea, :act, :uid
         )'
    )->execute([
        ':biz'     => $businessId,
        ':code'    => $code,
        ':tbn'     => $titleBn !== '' ? $titleBn : $titleEn,
        ':ten'     => $titleEn !== '' ? $titleEn : null,
        ':dtype'   => $dType,
        ':dval'    => $dVal,
        ':mcap'    => $dType === 'percentage' ? $maxCap : null,
        ':min_ord' => max(0.0, round((float) ($input['min_order_amount'] ?? 0), 2)),
        ':ltot'    => $limTotal,
        ':lusr'    => $limUser,
        ':fo'      => !empty($input['first_order_only']) ? 1 : 0,
        ':stype'   => $scopeType,
        ':sids'    => ($scopeType !== 'all' && !empty($scopeIds)) ? json_encode($scopeIds) : null,
        ':sa'      => OfferService::normalizeDateTime($input['starts_at'] ?? null),
        ':ea'      => OfferService::normalizeDateTime($input['ends_at'] ?? null),
        ':act'     => array_key_exists('is_active', $input) ? (!empty($input['is_active']) ? 1 : 0) : 1,
        ':uid'     => (int) $authUser['id'],
    ]);

    Response::json(['id' => (int) $pdo->lastInsertId(), 'code' => $code], 201);
}

if ($method === 'PUT') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'settings.manage']);
    $input   = Response::requestJson();
    $id      = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $code    = OfferService::normalizeCouponCode((string) ($input['code'] ?? ''));
    $titleBn = trim((string) ($input['title_bn'] ?? ''));
    $titleEn = trim((string) ($input['title_en'] ?? ''));

    if ($id <= 0 || $code === '' || !preg_match('/^[A-Z0-9_-]{3,40}$/', $code)) {
        Response::error('Valid coupon ID and code (3–40 chars) are required.', 422);
    }
    if ($titleBn === '' && $titleEn === '') {
        Response::error('Coupon title is required.', 422);
    }

    $dup = $pdo->prepare('SELECT id FROM coupons WHERE business_id = :biz AND code = :code AND id != :id LIMIT 1');
    $dup->execute([':biz' => $businessId, ':code' => $code, ':id' => $id]);
    if ($dup->fetchColumn()) {
        Response::error("Coupon code '{$code}' already exists.", 409);
    }

    $dType = (string) ($input['discount_type'] ?? 'fixed');
    if (!in_array($dType, ['percentage', 'fixed', 'free_shipping'], true)) {
        $dType = 'fixed';
    }
    $dVal = $dType === 'free_shipping' ? 0.0 : max(0.0, round((float) ($input['discount_value'] ?? 0), 2));
    if ($dType === 'percentage' && $dVal > 100.0) {
        $dVal = 100.0;
    }
    if ($dType !== 'free_shipping' && $dVal <= 0) {
        Response::error('Discount value must be greater than zero.', 422);
    }

    $scopeType = (string) ($input['applies_to_type'] ?? 'all');
    if (!in_array($scopeType, ['all', 'category', 'product'], true)) {
        $scopeType = 'all';
    }
    $scopeIds = array_values(array_unique(array_filter(array_map('intval', (array) ($input['applies_to_ids'] ?? [])))));

    $maxCap   = isset($input['max_discount_amount']) && $input['max_discount_amount'] !== '' && $input['max_discount_amount'] !== null
        ? max(0.0, round((float) $input['max_discount_amount'], 2))
        : null;
    $limTotal = isset($input['usage_limit_total']) && $input['usage_limit_total'] !== '' && $input['usage_limit_total'] !== null
        ? max(1, (int) $input['usage_limit_total'])
        : null;
    $limUser  = isset($input['usage_limit_per_user']) && $input['usage_limit_per_user'] !== '' && $input['usage_limit_per_user'] !== null
        ? max(1, (int) $input['usage_limit_per_user'])
        : null;

    $pdo->prepare(
        'UPDATE coupons SET
            code = :code, title_bn = :tbn, title_en = :ten,
            discount_type = :dtype, discount_value = :dval, max_discount_amount = :mcap,
            min_order_amount = :min_ord, usage_limit_total = :ltot, usage_limit_per_user = :lusr,
            first_order_only = :fo, applies_to_type = :stype, applies_to_ids_json = :sids,
            starts_at = :sa, ends_at = :ea, is_active = :act
         WHERE id = :id AND business_id = :biz'
    )->execute([
        ':code'    => $code,
        ':tbn'     => $titleBn !== '' ? $titleBn : $titleEn,
        ':ten'     => $titleEn !== '' ? $titleEn : null,
        ':dtype'   => $dType,
        ':dval'    => $dVal,
        ':mcap'    => $dType === 'percentage' ? $maxCap : null,
        ':min_ord' => max(0.0, round((float) ($input['min_order_amount'] ?? 0), 2)),
        ':ltot'    => $limTotal,
        ':lusr'    => $limUser,
        ':fo'      => !empty($input['first_order_only']) ? 1 : 0,
        ':stype'   => $scopeType,
        ':sids'    => ($scopeType !== 'all' && !empty($scopeIds)) ? json_encode($scopeIds) : null,
        ':sa'      => OfferService::normalizeDateTime($input['starts_at'] ?? null),
        ':ea'      => OfferService::normalizeDateTime($input['ends_at'] ?? null),
        ':act'     => !empty($input['is_active']) ? 1 : 0,
        ':id'      => $id,
        ':biz'     => $businessId,
    ]);

    Response::json(['message' => 'Coupon updated.']);
}

if ($method === 'DELETE') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update', 'settings.manage']);
    $id = (int) ($_GET['id'] ?? 0);
    if ($id <= 0) {
        Response::error('Coupon ID is required.', 422);
    }
    if (OfferService::hasRedemptions($pdo, $businessId, $id)) {
        Response::error('This coupon has order history. Please deactivate it instead of deleting.', 409);
    }
    $pdo->prepare('DELETE FROM coupons WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    Response::json(['message' => 'Coupon deleted.']);
}

Response::error('Method not allowed.', 405);

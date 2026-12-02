<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use PDO;
use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Auth;
use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;

final class AdminDeliveryController
{
    // ---------------------------------------------------------
    // 1. Delivery Zones & Areas Management
    // ---------------------------------------------------------

    public function zones(Request $request): void
    {
        $db = Database::getConnection();
        $zones = $db->query(
            'SELECT id, zone_name_bn, zone_name_en, slug, delivery_charge, min_order_amount,
                    estimated_delivery_time, display_order, is_active, created_at
             FROM delivery_zones
             ORDER BY display_order ASC, id ASC'
        )->fetchAll();

        $areas = $db->query(
            'SELECT id, delivery_zone_id, area_name_bn, area_name_en, postal_code, is_active, created_at
             FROM delivery_zone_areas
             ORDER BY area_name_bn ASC, id ASC'
        )->fetchAll();

        $areasByZone = [];
        foreach ($areas as $area) {
            $areasByZone[(int)$area['delivery_zone_id']][] = $area;
        }

        foreach ($zones as &$zone) {
            $zone['areas'] = $areasByZone[(int)$zone['id']] ?? [];
        }

        Response::success($zones, 'All delivery zones and areas retrieved.');
    }

    public function storeZone(Request $request): void
    {
        $body = $request->getBody();
        $nameBn = trim((string)($body['zone_name_bn'] ?? ''));
        $nameEn = trim((string)($body['zone_name_en'] ?? ''));
        $slug   = trim((string)($body['slug'] ?? ''));
        $charge = (float)($body['delivery_charge'] ?? -1);
        $minAmt = (float)($body['min_order_amount'] ?? 0);
        $eta    = trim((string)($body['estimated_delivery_time'] ?? '৪৫-৬০ মিনিট'));
        $order  = (int)($body['display_order'] ?? 0);
        $active = isset($body['is_active']) ? (int)(bool)$body['is_active'] : 1;
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($nameBn === '' || $nameEn === '' || $charge < 0) {
            Response::error('জোনের বাংলা ও ইংরেজি নাম এবং বৈধ ডেলিভারি চার্জ আবশ্যক।', 422);
            return;
        }

        if ($slug === '') {
            $slug = strtolower(trim(preg_replace('/[^a-zA-Z0-9]+/', '-', $nameEn), '-'));
            if ($slug === '') {
                $slug = 'zone-' . time();
            }
        }

        $db = Database::getConnection();
        $dup = $db->prepare('SELECT id FROM delivery_zones WHERE slug = ? LIMIT 1');
        $dup->execute([$slug]);
        if ($dup->fetch()) {
            $slug .= '-' . random_int(10, 99);
        }

        $stmt = $db->prepare(
            'INSERT INTO delivery_zones (zone_name_bn, zone_name_en, slug, delivery_charge, min_order_amount, estimated_delivery_time, display_order, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $nameBn,
            $nameEn,
            $slug,
            number_format($charge, 2, '.', ''),
            number_format(max(0, $minAmt), 2, '.', ''),
            $eta,
            $order,
            $active,
        ]);

        $zoneId = (int)$db->lastInsertId();
        AuditLogger::log($db, $adminId, 'DELIVERY_ZONE_CREATE', [
            'zone_id' => $zoneId,
            'zone_name_bn' => $nameBn,
            'delivery_charge' => $charge,
        ]);

        Response::success(['id' => $zoneId, 'slug' => $slug], 'নতুন ডেলিভারি জোন যুক্ত হয়েছে।', 201);
    }

    public function updateZone(Request $request, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        $body = $request->getBody();
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        $db = Database::getConnection();
        $stmt = $db->prepare('SELECT * FROM delivery_zones WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $existing = $stmt->fetch();

        if (!$existing) {
            Response::notFound('ডেলিভারি জোন খুঁজে পাওয়া যায়নি।');
            return;
        }

        $nameBn = isset($body['zone_name_bn']) ? trim((string)$body['zone_name_bn']) : $existing['zone_name_bn'];
        $nameEn = isset($body['zone_name_en']) ? trim((string)$body['zone_name_en']) : $existing['zone_name_en'];
        $charge = isset($body['delivery_charge']) ? (float)$body['delivery_charge'] : (float)$existing['delivery_charge'];
        $minAmt = isset($body['min_order_amount']) ? (float)$body['min_order_amount'] : (float)$existing['min_order_amount'];
        $eta    = isset($body['estimated_delivery_time']) ? trim((string)$body['estimated_delivery_time']) : $existing['estimated_delivery_time'];
        $order  = isset($body['display_order']) ? (int)$body['display_order'] : (int)$existing['display_order'];
        $active = isset($body['is_active']) ? (int)(bool)$body['is_active'] : (int)$existing['is_active'];

        if ($charge < 0 || $minAmt < 0) {
            Response::error('চার্জ ও সর্বনিম্ন অর্ডার শূন্য বা ধনাত্মক হতে হবে।', 422);
            return;
        }

        $db->prepare(
            'UPDATE delivery_zones
             SET zone_name_bn = ?, zone_name_en = ?, delivery_charge = ?, min_order_amount = ?,
                 estimated_delivery_time = ?, display_order = ?, is_active = ?
             WHERE id = ?'
        )->execute([
            $nameBn,
            $nameEn,
            number_format($charge, 2, '.', ''),
            number_format($minAmt, 2, '.', ''),
            $eta,
            $order,
            $active,
            $id,
        ]);

        AuditLogger::log($db, $adminId, 'DELIVERY_ZONE_UPDATE', [
            'zone_id' => $id,
            'delivery_charge' => $charge,
            'min_order_amount' => $minAmt,
            'is_active' => $active,
        ]);

        Response::success(['id' => $id], 'ডেলিভারি জোন সফলভাবে আপডেট হয়েছে।');
    }

    public function storeArea(Request $request): void
    {
        $body = $request->getBody();
        $zoneId   = (int)($body['delivery_zone_id'] ?? 0);
        $areaBn   = trim((string)($body['area_name_bn'] ?? ''));
        $areaEn   = trim((string)($body['area_name_en'] ?? ''));
        $postal   = trim((string)($body['postal_code'] ?? '3000')) ?: '3000';
        $active   = isset($body['is_active']) ? (int)(bool)$body['is_active'] : 1;
        $adminId  = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($zoneId <= 0 || $areaBn === '' || $areaEn === '') {
            Response::error('জোন, এবং এলাকার বাংলা ও ইংরেজি নাম আবশ্যক।', 422);
            return;
        }

        $db = Database::getConnection();
        $zoneCheck = $db->prepare('SELECT id FROM delivery_zones WHERE id = ? LIMIT 1');
        $zoneCheck->execute([$zoneId]);
        if (!$zoneCheck->fetch()) {
            Response::notFound('নির্বাচিত জোনটি পাওয়া যায়নি।');
            return;
        }

        $stmt = $db->prepare(
            'INSERT INTO delivery_zone_areas (delivery_zone_id, area_name_bn, area_name_en, postal_code, is_active)
             VALUES (?, ?, ?, ?, ?)'
        );
        $stmt->execute([$zoneId, $areaBn, $areaEn, $postal, $active]);
        $areaId = (int)$db->lastInsertId();

        AuditLogger::log($db, $adminId, 'DELIVERY_AREA_CREATE', [
            'area_id' => $areaId,
            'delivery_zone_id' => $zoneId,
            'area_name_bn' => $areaBn,
        ]);

        Response::success(['id' => $areaId], 'নতুন পাড়া/এলাকা সফলভাবে যুক্ত হয়েছে।', 201);
    }

    public function updateArea(Request $request, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        $body = $request->getBody();
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        $db = Database::getConnection();
        $stmt = $db->prepare('SELECT * FROM delivery_zone_areas WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $existing = $stmt->fetch();

        if (!$existing) {
            Response::notFound('এলাকাটি খুঁজে পাওয়া যায়নি।');
            return;
        }

        $areaBn = isset($body['area_name_bn']) ? trim((string)$body['area_name_bn']) : $existing['area_name_bn'];
        $areaEn = isset($body['area_name_en']) ? trim((string)$body['area_name_en']) : $existing['area_name_en'];
        $postal = isset($body['postal_code']) ? trim((string)$body['postal_code']) : $existing['postal_code'];
        $active = isset($body['is_active']) ? (int)(bool)$body['is_active'] : (int)$existing['is_active'];

        $db->prepare(
            'UPDATE delivery_zone_areas SET area_name_bn = ?, area_name_en = ?, postal_code = ?, is_active = ? WHERE id = ?'
        )->execute([$areaBn, $areaEn, $postal, $active, $id]);

        AuditLogger::log($db, $adminId, 'DELIVERY_AREA_UPDATE', ['area_id' => $id, 'is_active' => $active]);
        Response::success(['id' => $id], 'এলাকার তথ্য আপডেট করা হয়েছে।');
    }

    public function deleteArea(Request $request, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;
        $db = Database::getConnection();

        $stmt = $db->prepare('DELETE FROM delivery_zone_areas WHERE id = ?');
        $stmt->execute([$id]);

        if ($stmt->rowCount() === 0) {
            Response::notFound('এলাকাটি খুঁজে পাওয়া যায়নি।');
            return;
        }

        AuditLogger::log($db, $adminId, 'DELIVERY_AREA_DELETE', ['area_id' => $id]);
        Response::success(['id' => $id], 'এলাকাটি মুছে ফেলা হয়েছে।');
    }

    // ---------------------------------------------------------
    // 2. Delivery Riders Management
    // ---------------------------------------------------------

    public function riders(Request $request): void
    {
        $db = Database::getConnection();
        $sql = 'SELECT u.id, u.phone, u.full_name, u.email, u.status, u.created_at,
                       COUNT(CASE WHEN d.status IN ("ASSIGNED","PICKED_UP","IN_TRANSIT") THEN 1 END) AS active_deliveries_count,
                       COUNT(CASE WHEN d.status = "DELIVERED" THEN 1 END) AS completed_deliveries_count,
                       COALESCE(SUM(CASE WHEN d.status = "DELIVERED" THEN d.cash_collected ELSE 0 END), 0.00) AS total_cash_collected,
                       COALESCE(SUM(CASE WHEN d.status = "DELIVERED" THEN d.cash_settled ELSE 0 END), 0.00) AS total_cash_settled,
                       COALESCE(SUM(CASE WHEN d.status = "DELIVERED" THEN (d.cash_collected - d.cash_settled) ELSE 0 END), 0.00) AS pending_cash_due
                FROM users u
                LEFT JOIN deliveries d ON d.rider_user_id = u.id
                WHERE u.role_id = 4 AND u.deleted_at IS NULL
                GROUP BY u.id
                ORDER BY u.id ASC';

        $riders = $db->query($sql)->fetchAll();
        Response::success($riders, 'Delivery riders retrieved successfully.');
    }

    public function storeRider(Request $request): void
    {
        $body = $request->getBody();
        $phone = trim((string)($body['phone'] ?? ''));
        $fullName = trim((string)($body['full_name'] ?? ''));
        $password = (string)($body['password'] ?? '');
        $email = trim((string)($body['email'] ?? ''));
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($phone === '' || $fullName === '' || $password === '') {
            Response::error('রাইডারের নাম, মোবাইল নম্বর এবং পাসওয়ার্ড আবশ্যক।', 422);
            return;
        }

        if (!preg_match('/^(\+?88)?01[3-9]\d{8}$/', $phone)) {
            Response::error('সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX)।', 422);
            return;
        }

        if (strlen($password) < 6) {
            Response::error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।', 422);
            return;
        }

        $standardPhone = substr(preg_replace('/^\+?88/', '', $phone), -11);
        $db = Database::getConnection();

        $dup = $db->prepare('SELECT id FROM users WHERE phone = ? LIMIT 1');
        $dup->execute([$standardPhone]);
        if ($dup->fetch()) {
            Response::error('এই মোবাইল নম্বর দিয়ে আগেই অ্যাকাউন্ট খোলা আছে।', 409);
            return;
        }

        $hash = Auth::hashPassword($password);
        $db->prepare(
            'INSERT INTO users (role_id, phone, full_name, email, password_hash, status, is_phone_verified)
             VALUES (4, ?, ?, ?, ?, "ACTIVE", 1)'
        )->execute([$standardPhone, $fullName, $email !== '' ? $email : null, $hash]);

        $riderId = (int)$db->lastInsertId();
        AuditLogger::log($db, $adminId, 'RIDER_CREATE', [
            'rider_id' => $riderId,
            'phone' => $standardPhone,
            'full_name' => $fullName,
        ]);

        Response::success(['id' => $riderId, 'phone' => $standardPhone, 'full_name' => $fullName], 'নতুন ডেলিভারি রাইডার যুক্ত হয়েছে।', 201);
    }

    public function updateRiderStatus(Request $request, array $params): void
    {
        $riderId = (int)($params['id'] ?? 0);
        $status = strtoupper(trim((string)$request->input('status', '')));
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if (!in_array($status, ['ACTIVE', 'SUSPENDED'], true)) {
            Response::error('বৈধ স্ট্যাটাস দিন (ACTIVE অথবা SUSPENDED)।', 422);
            return;
        }

        $db = Database::getConnection();
        $stmt = $db->prepare('UPDATE users SET status = ? WHERE id = ? AND role_id = 4 AND deleted_at IS NULL');
        $stmt->execute([$status, $riderId]);

        if ($stmt->rowCount() === 0) {
            Response::notFound('রাইডার খুঁজে পাওয়া যায়নি।');
            return;
        }

        AuditLogger::log($db, $adminId, 'RIDER_STATUS_CHANGE', ['rider_id' => $riderId, 'status' => $status]);
        Response::success(['id' => $riderId, 'status' => $status], 'রাইডারের স্ট্যাটাস আপডেট করা হয়েছে।');
    }

    // ---------------------------------------------------------
    // 3. Delivery Dispatch & COD Reconciliation
    // ---------------------------------------------------------

    public function deliveries(Request $request): void
    {
        $db = Database::getConnection();
        $status = strtoupper(trim((string)$request->getQuery('status', '')));
        $riderId = (int)$request->getQuery('rider_user_id', 0);
        $unsettledOnly = (int)$request->getQuery('unsettled_only', 0) === 1;

        $conditions = ['1=1'];
        $params = [];

        if ($status !== '' && $status !== 'ALL') {
            $conditions[] = 'd.status = ?';
            $params[] = $status;
        }
        if ($riderId > 0) {
            $conditions[] = 'd.rider_user_id = ?';
            $params[] = $riderId;
        }
        if ($unsettledOnly) {
            $conditions[] = 'd.status = "DELIVERED" AND d.cash_collected > d.cash_settled';
        }

        $where = implode(' AND ', $conditions);

        $sql = "SELECT d.*,
                       (d.cash_collected - d.cash_settled) AS cash_due,
                       o.order_number, o.customer_name, o.customer_phone, o.delivery_address,
                       o.order_status, o.payment_method, o.payment_status,
                       COALESCE(o.final_adjusted_amount, o.total_amount) AS order_total,
                       dz.zone_name_bn,
                       r.full_name AS rider_name, r.phone AS rider_phone
                FROM deliveries d
                JOIN orders o ON d.order_id = o.id
                JOIN delivery_zones dz ON o.delivery_zone_id = dz.id
                LEFT JOIN users r ON d.rider_user_id = r.id
                WHERE $where
                ORDER BY d.id DESC
                LIMIT 100";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $list = $stmt->fetchAll();

        // Unassigned orders ready or packing for quick dispatch
        $unassigned = $db->query(
            'SELECT o.id, o.order_number, o.customer_name, o.customer_phone, o.delivery_address,
                    o.order_status, o.payment_method, o.payment_status,
                    COALESCE(o.final_adjusted_amount, o.total_amount) AS order_total,
                    o.weight_approval_status, dz.zone_name_bn, o.created_at
             FROM orders o
             JOIN delivery_zones dz ON o.delivery_zone_id = dz.id
             LEFT JOIN deliveries d ON d.order_id = o.id
             WHERE (d.id IS NULL OR d.rider_user_id IS NULL)
               AND o.order_status IN ("CONFIRMED", "SOURCING", "PACKING", "READY_FOR_DELIVERY", "OUT_FOR_DELIVERY")
             ORDER BY o.id DESC
             LIMIT 50'
        )->fetchAll();

        $summaryRow = $db->query(
            'SELECT
                COALESCE(SUM(CASE WHEN status = "DELIVERED" THEN cash_collected ELSE 0 END), 0.00) AS total_collected_cod,
                COALESCE(SUM(CASE WHEN status = "DELIVERED" THEN cash_settled ELSE 0 END), 0.00) AS total_settled_cod,
                COALESCE(SUM(CASE WHEN status = "DELIVERED" THEN (cash_collected - cash_settled) ELSE 0 END), 0.00) AS total_pending_cod,
                COUNT(CASE WHEN status IN ("ASSIGNED","PICKED_UP","IN_TRANSIT") THEN 1 END) AS active_deliveries
             FROM deliveries'
        )->fetch();

        Response::success([
            'deliveries' => $list,
            'unassigned_orders' => $unassigned,
            'summary' => $summaryRow,
        ], 'Deliveries & COD ledger retrieved successfully.');
    }

    public function assignOrder(Request $request, array $params): void
    {
        $orderId = (int)($params['id'] ?? 0);
        $riderId = (int)$request->input('rider_user_id', 0);
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($orderId <= 0 || $riderId <= 0) {
            Response::error('অর্ডার এবং রাইডার নির্বাচন আবশ্যক।', 422);
            return;
        }

        try {
            $result = Database::transaction(function (PDO $tx) use ($orderId, $riderId, $adminId): array {
                $ordStmt = $tx->prepare('SELECT * FROM orders WHERE id = ? FOR UPDATE');
                $ordStmt->execute([$orderId]);
                $order = $ordStmt->fetch();

                if (!$order) {
                    throw new RuntimeException('অর্ডারটি খুঁজে পাওয়া যায়নি।', 404);
                }

                if (in_array($order['order_status'], ['CANCELLED', 'REFUNDED', 'REFUND_PENDING', 'DELIVERED'], true)) {
                    throw new RuntimeException('এই অর্ডারে বর্তমানে রাইডার অ্যাসাইন করা যাবে না।', 422);
                }

                $riderStmt = $tx->prepare(
                    'SELECT id, full_name, phone, status FROM users WHERE id = ? AND role_id = 4 AND deleted_at IS NULL LIMIT 1'
                );
                $riderStmt->execute([$riderId]);
                $rider = $riderStmt->fetch();

                if (!$rider || $rider['status'] !== 'ACTIVE') {
                    throw new RuntimeException('নির্বাচিত রাইডারটি সক্রিয় নন বা খুঁজে পাওয়া যায়নি।', 422);
                }

                $finalTotal = $order['final_adjusted_amount'] !== null
                    ? (float)$order['final_adjusted_amount']
                    : (float)$order['total_amount'];

                $cashToCollect = ($order['payment_method'] === 'COD' && $order['payment_status'] !== 'PAID')
                    ? number_format($finalTotal, 2, '.', '')
                    : '0.00';

                $delStmt = $tx->prepare('SELECT * FROM deliveries WHERE order_id = ? FOR UPDATE');
                $delStmt->execute([$orderId]);
                $existingDelivery = $delStmt->fetch();

                if ($existingDelivery) {
                    if ($existingDelivery['status'] === 'DELIVERED') {
                        throw new RuntimeException('ডেলিভারি ইতিমধ্যে সম্পন্ন হয়েছে।', 422);
                    }
                    $tx->prepare(
                        'UPDATE deliveries
                         SET rider_user_id = ?, status = "ASSIGNED", cash_to_collect = ?, failure_reason = NULL
                         WHERE id = ?'
                    )->execute([$riderId, $cashToCollect, $existingDelivery['id']]);
                    $deliveryId = (int)$existingDelivery['id'];
                } else {
                    $tx->prepare(
                        'INSERT INTO deliveries (order_id, rider_user_id, status, cash_to_collect)
                         VALUES (?, ?, "ASSIGNED", ?)'
                    )->execute([$orderId, $riderId, $cashToCollect]);
                    $deliveryId = (int)$tx->lastInsertId();
                }

                $tx->prepare(
                    'INSERT INTO order_status_history (order_id, status, changed_by_user_id, remarks) VALUES (?, ?, ?, ?)'
                )->execute([
                    $orderId,
                    $order['order_status'],
                    $adminId,
                    "Rider assigned: {$rider['full_name']} ({$rider['phone']})",
                ]);

                AuditLogger::log($tx, $adminId, 'DELIVERY_ASSIGNED', [
                    'delivery_id' => $deliveryId,
                    'order_id' => $orderId,
                    'order_number' => $order['order_number'],
                    'rider_user_id' => $riderId,
                    'rider_name' => $rider['full_name'],
                    'cash_to_collect' => $cashToCollect,
                ]);

                return [
                    'delivery_id' => $deliveryId,
                    'order_id' => $orderId,
                    'order_number' => $order['order_number'],
                    'rider_user_id' => $riderId,
                    'rider_name' => $rider['full_name'],
                    'rider_phone' => $rider['phone'],
                    'status' => 'ASSIGNED',
                    'cash_to_collect' => $cashToCollect,
                ];
            });

            Response::success($result, 'রাইডার সফলভাবে অ্যাসাইন করা হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }

    public function settleCod(Request $request, array $params): void
    {
        $deliveryId = (int)($params['id'] ?? 0);
        $amount = (float)$request->input('amount', 0);
        $remarks = trim((string)$request->input('remarks', ''));
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($deliveryId <= 0 || $amount <= 0) {
            Response::error('সঠিক ডেলিভারি ID এবং জমার পরিমাণ দিন।', 422);
            return;
        }

        try {
            $res = Database::transaction(function (PDO $tx) use ($deliveryId, $amount, $remarks, $adminId): array {
                $stmt = $tx->prepare('SELECT * FROM deliveries WHERE id = ? FOR UPDATE');
                $stmt->execute([$deliveryId]);
                $del = $stmt->fetch();

                if (!$del) {
                    throw new RuntimeException('ডেলিভারি রেকর্ডটি পাওয়া যায়নি।', 404);
                }
                if ($del['status'] !== 'DELIVERED') {
                    throw new RuntimeException('শুধুমাত্র সম্পন্ন হওয়া ডেলিভারির ক্যাশ রিকনসাইল করা যাবে।', 422);
                }

                $collected = number_format((float)$del['cash_collected'], 2, '.', '');
                $settled   = number_format((float)$del['cash_settled'], 2, '.', '');
                $due       = bcsub($collected, $settled, 2);
                $amtStr    = number_format($amount, 2, '.', '');

                if (bccomp($due, '0.00', 2) <= 0) {
                    throw new RuntimeException('এই ডেলিভারির কোনো ক্যাশ বকেয়া নেই।', 422);
                }
                if (bccomp($amtStr, $due, 2) > 0) {
                    throw new RuntimeException("বকেয়া ৳{$due} টাকার বেশি জমা নেওয়া যাবে না।", 422);
                }

                $newSettled = bcadd($settled, $amtStr, 2);
                $tx->prepare(
                    'UPDATE deliveries SET cash_settled = ?, settled_at = NOW(), settled_by_user_id = ? WHERE id = ?'
                )->execute([$newSettled, $adminId, $deliveryId]);

                AuditLogger::log($tx, $adminId, 'COD_SETTLEMENT', [
                    'delivery_id' => $deliveryId,
                    'order_id' => (int)$del['order_id'],
                    'rider_user_id' => (int)$del['rider_user_id'],
                    'settled_amount' => $amtStr,
                    'total_settled' => $newSettled,
                    'remarks' => $remarks,
                ]);

                return [
                    'delivery_id' => $deliveryId,
                    'order_id' => (int)$del['order_id'],
                    'settled_now' => $amtStr,
                    'cash_settled' => $newSettled,
                    'remaining_due' => bcsub($collected, $newSettled, 2),
                    'receipt_number' => 'COD-' . date('Ymd') . '-' . str_pad((string)$deliveryId, 4, '0', STR_PAD_LEFT),
                ];
            });

            Response::success($res, 'রাইডারের ক্যাশ সফলভাবে অফিসে জমা নেওয়া হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }

    public function settleRiderCod(Request $request, array $params): void
    {
        $riderId = (int)($params['id'] ?? 0);
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        if ($riderId <= 0) {
            Response::error('বৈধ রাইডার ID আবশ্যক।', 422);
            return;
        }

        try {
            $res = Database::transaction(function (PDO $tx) use ($riderId, $adminId): array {
                $stmt = $tx->prepare(
                    'SELECT id, order_id, cash_collected, cash_settled
                     FROM deliveries
                     WHERE rider_user_id = ? AND status = "DELIVERED" AND cash_collected > cash_settled
                     FOR UPDATE'
                );
                $stmt->execute([$riderId]);
                $rows = $stmt->fetchAll();

                if (empty($rows)) {
                    throw new RuntimeException('এই রাইডারের কাছে কোনো অসমন্বিত (unsettled) ক্যাশ বকেয়া নেই।', 422);
                }

                $totalSettledNow = '0.00';
                $settledCount = 0;

                $upd = $tx->prepare(
                    'UPDATE deliveries SET cash_settled = cash_collected, settled_at = NOW(), settled_by_user_id = ? WHERE id = ?'
                );

                foreach ($rows as $row) {
                    $due = bcsub(
                        number_format((float)$row['cash_collected'], 2, '.', ''),
                        number_format((float)$row['cash_settled'], 2, '.', ''),
                        2
                    );
                    $totalSettledNow = bcadd($totalSettledNow, $due, 2);
                    $upd->execute([$adminId, $row['id']]);
                    $settledCount++;
                }

                AuditLogger::log($tx, $adminId, 'RIDER_BATCH_COD_SETTLEMENT', [
                    'rider_user_id' => $riderId,
                    'deliveries_count' => $settledCount,
                    'total_settled_amount' => $totalSettledNow,
                ]);

                return [
                    'rider_user_id' => $riderId,
                    'deliveries_settled' => $settledCount,
                    'total_settled_amount' => $totalSettledNow,
                    'receipt_number' => 'RCOD-' . date('YmdHis') . '-' . $riderId,
                ];
            });

            Response::success($res, 'রাইডারের সকল বকেয়া ক্যাশ অফিসে সমন্বয় করা হয়েছে।');
        } catch (RuntimeException $e) {
            $code = ($e->getCode() >= 400 && $e->getCode() < 500) ? $e->getCode() : 422;
            Response::error($e->getMessage(), $code);
        }
    }
}

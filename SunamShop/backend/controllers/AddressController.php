<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;

final class AddressController
{
    public function index(Request $request): void
    {
        if (!$request->user) {
            Response::unauthorized();
            return;
        }

        $userId = (int)$request->user['user_id'];
        $db = Database::getConnection();

        $stmt = $db->prepare(
            'SELECT ua.*, dz.zone_name_bn, dza.area_name_bn
             FROM user_addresses ua
             JOIN delivery_zones dz ON ua.delivery_zone_id = dz.id
             LEFT JOIN delivery_zone_areas dza ON ua.delivery_zone_area_id = dza.id
             WHERE ua.user_id = ?
             ORDER BY ua.is_default DESC, ua.id DESC'
        );
        $stmt->execute([$userId]);
        $addresses = $stmt->fetchAll();

        Response::success($addresses, 'Saved addresses retrieved successfully.');
    }

    public function store(Request $request): void
    {
        if (!$request->user) {
            Response::unauthorized();
            return;
        }

        $userId   = (int)$request->user['user_id'];
        $zoneId   = (int)$request->input('delivery_zone_id', 0);
        $areaId   = $request->input('delivery_zone_area_id') ? (int)$request->input('delivery_zone_area_id') : null;
        $label    = trim((string)$request->input('address_label', 'বাসা (Home)'));
        $details  = trim((string)$request->input('address_details', ''));
        $landmark = trim((string)$request->input('landmark', ''));
        $isDefault = (bool)$request->input('is_default', false);

        if ($zoneId <= 0 || $details === '') {
            Response::error('ডেলিভারি জোন এবং বিস্তারিত ঠিকানা আবশ্যক।', 422);
            return;
        }

        $db = Database::getConnection();

        if ($isDefault) {
            $db->prepare('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?')->execute([$userId]);
        }

        $stmt = $db->prepare(
            'INSERT INTO user_addresses (user_id, delivery_zone_id, delivery_zone_area_id, address_label, address_details, landmark, is_default)
             VALUES (?, ?, ?, ?, ?, ?, ?)'
        );
        $stmt->execute([
            $userId,
            $zoneId,
            $areaId,
            $label ?: 'বাসা (Home)',
            $details,
            $landmark !== '' ? $landmark : null,
            $isDefault ? 1 : 0,
        ]);

        $id = (int)$db->lastInsertId();
        Response::success(['id' => $id], 'ঠিকানা সফলভাবে সংরক্ষণ করা হয়েছে।', 201);
    }

    public function destroy(Request $request, array $params): void
    {
        if (!$request->user) {
            Response::unauthorized();
            return;
        }

        $userId = (int)$request->user['user_id'];
        $id = (int)($params['id'] ?? 0);

        $db = Database::getConnection();
        $stmt = $db->prepare('DELETE FROM user_addresses WHERE id = ? AND user_id = ?');
        $stmt->execute([$id, $userId]);

        if ($stmt->rowCount() === 0) {
            Response::notFound('Address not found.');
            return;
        }

        Response::success(null, 'ঠিকানা মুছে ফেলা হয়েছে।');
    }
}

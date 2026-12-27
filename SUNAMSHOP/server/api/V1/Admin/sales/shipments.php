<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

if ($method === 'GET') {
    PermissionMiddleware::requireAnyPermission($authUser, ['shipment.view', 'sell.view']);

    $shipments = SalesService::fetchSalesList($pdo, $businessId, [
        'auth_user'       => $authUser,
        'only_shipments'  => true,
        'status'          => 'final',
        'location_id'     => (int) ($_GET['location_id'] ?? 0),
        'contact_id'      => (int) ($_GET['contact_id'] ?? 0),
        'created_by'      => (int) ($_GET['created_by'] ?? 0),
        'payment_status'  => trim((string) ($_GET['payment_status'] ?? '')),
        'shipping_status' => trim((string) ($_GET['shipping_status'] ?? '')),
        'start_date'      => trim((string) ($_GET['start_date'] ?? '')),
        'end_date'        => trim((string) ($_GET['end_date'] ?? '')),
        'search'          => trim((string) ($_GET['search'] ?? '')),
    ]);

    Response::json(['shipments' => $shipments]);
}

if ($method === 'PUT' || $method === 'POST') {
    PermissionMiddleware::requireAnyPermission($authUser, ['sell.update']);

    $input = Response::requestJson();
    $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);
    $st    = trim((string) ($input['shipping_status'] ?? ''));

    if ($id <= 0 || !in_array($st, SalesService::DELIVERY_STATUSES, true)) {
        Response::error('Valid sale ID and shipping status are required.', 422);
    }

    $chk = $pdo->prepare('SELECT id, location_id FROM transactions WHERE id = :id AND business_id = :biz AND type = "sell" LIMIT 1');
    $chk->execute([':id' => $id, ':biz' => $businessId]);
    $txRow = $chk->fetch(PDO::FETCH_ASSOC);
    if (!$txRow) {
        Response::error('Shipment not found.', 404);
    }
    BusinessRules::enforceLocationAccess($authUser, (int) $txRow['location_id']);

    $stmt = $pdo->prepare(
        'UPDATE transactions SET
            shipping_status = :st,
            shipping_details = COALESCE(:det, shipping_details),
            delivered_to = COALESCE(:del, delivered_to)
         WHERE id = :id AND business_id = :biz AND type = "sell"'
    );
    $stmt->execute([
        ':st'  => $st,
        ':det' => array_key_exists('shipping_details', $input) ? trim((string) $input['shipping_details']) : null,
        ':del' => array_key_exists('delivered_to', $input) ? trim((string) $input['delivered_to']) : null,
        ':id'  => $id,
        ':biz' => $businessId,
    ]);

    Response::json(['message' => 'Shipment status updated.', 'shipping_status' => $st]);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'DELETE') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$id         = (int) ($_GET['id'] ?? 0);

$stmt = $pdo->prepare('SELECT id, type, is_default, opening_balance, advance_balance FROM contacts WHERE id = :id AND business_id = :biz LIMIT 1');
$stmt->execute([':id' => $id, ':biz' => $businessId]);
$contact = $stmt->fetch();

if (!$contact) {
    Response::error('Contact not found.', 404);
}

PermissionMiddleware::requireAnyPermission(
    $authUser,
    $contact['type'] === 'supplier'
        ? ['supplier.delete']
        : ($contact['type'] === 'both' ? ['customer.delete', 'supplier.delete'] : ['customer.delete'])
);

if ((int) $contact['is_default'] === 1) {
    Response::error('Default Walk-In Customer cannot be deleted.', 422);
}

$txChk = $pdo->prepare('SELECT COUNT(*) FROM transactions WHERE business_id = :biz AND contact_id = :cid');
$txChk->execute([':biz' => $businessId, ':cid' => $id]);
if ((int) $txChk->fetchColumn() > 0) {
    Response::error('Cannot delete a contact with existing transactions. Please deactivate it instead.', 422);
}

$payChk = $pdo->prepare('SELECT COUNT(*) FROM transaction_payments WHERE business_id = :biz AND contact_id = :cid');
$payChk->execute([':biz' => $businessId, ':cid' => $id]);
if ((int) $payChk->fetchColumn() > 0) {
    Response::error('Cannot delete a contact with existing payments. Please deactivate it instead.', 422);
}

if (abs((float) ($contact['opening_balance'] ?? 0)) > 0.009 || abs((float) ($contact['advance_balance'] ?? 0)) > 0.009) {
    Response::error('Cannot delete a contact with non-zero opening or advance balance. Please deactivate it instead.', 422);
}

$docPaths = Database::transaction(function (PDO $db) use ($businessId, $id): array {
    $paths = [];
    try {
        $dStmt = $db->prepare('SELECT file_path FROM contact_documents WHERE business_id = :biz AND contact_id = :cid');
        $dStmt->execute([':biz' => $businessId, ':cid' => $id]);
        $paths = array_filter($dStmt->fetchAll(PDO::FETCH_COLUMN) ?: []);
        $db->prepare('DELETE FROM contact_documents WHERE business_id = :biz AND contact_id = :cid')
            ->execute([':biz' => $businessId, ':cid' => $id]);
    } catch (Throwable) {
        // ignore if table not yet migrated
    }

    $db->prepare('DELETE FROM contacts WHERE id = :id AND business_id = :biz')
        ->execute([':id' => $id, ':biz' => $businessId]);
    return $paths;
});

foreach ($docPaths as $fp) {
    ImageService::deleteRelativeFile((string) $fp);
}

Response::json(['message' => 'Contact deleted successfully.']);

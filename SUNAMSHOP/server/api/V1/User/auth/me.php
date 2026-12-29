<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser = AuthMiddleware::requireAuth('user');
$userId   = (int) $authUser['id'];
$pdo      = Database::connection();

$cStmt = $pdo->prepare('SELECT id FROM contacts WHERE user_id = :uid LIMIT 1');
$cStmt->execute([':uid' => $userId]);
$contactId = (int) ($cStmt->fetchColumn() ?: 0) ?: null;

$iStmt = $pdo->prepare(
    "SELECT id, status FROM investors
     WHERE user_id = :uid
     ORDER BY FIELD(status, 'approved', 'pending', 'rejected', 'expired', 'lead'), id DESC
     LIMIT 1"
);
$iStmt->execute([':uid' => $userId]);
$invRow = $iStmt->fetch(PDO::FETCH_ASSOC);
$investorId = $invRow ? (int) $invRow['id'] : null;
$isApprovedInvestor = SalesService::isApprovedInvestorUser($pdo, $userId);

$context = UserModel::businessContext((int) $authUser['business_id']);

Response::json([
    'user'                      => UserModel::sanitize($authUser),
    'roles'                     => $authUser['role_names'] ?? [],
    'contact_id'                => $contactId,
    'investor_id'               => $investorId,
    'is_approved_investor'      => $isApprovedInvestor,
    'investor_discount_percent' => $isApprovedInvestor ? SalesService::INVESTOR_DISCOUNT_PERCENT : 0.0,
    'business'                  => $context['business'],
]);

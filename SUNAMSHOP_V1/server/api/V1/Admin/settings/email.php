<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$businessId = (int) $authUser['business_id'];
$method     = strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET');
$pdo        = Database::connection();

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

if ($method === 'GET') {
    $cfg = MailService::getSettings($pdo, $businessId);
    $logsStmt = $pdo->prepare(
        'SELECT id, recipient_email, subject, event_type, status, error_message, created_at
         FROM email_logs
         WHERE business_id = :biz
         ORDER BY id DESC
         LIMIT 25'
    );
    $logsStmt->execute([':biz' => $businessId]);

    Response::json([
        'settings' => [
            'is_enabled'      => (bool) ($cfg['is_enabled'] ?? false),
            'smtp_host'       => (string) ($cfg['smtp_host'] ?? 'smtp.gmail.com'),
            'smtp_port'       => (int) ($cfg['smtp_port'] ?? 465),
            'smtp_encryption' => (string) ($cfg['smtp_encryption'] ?? 'ssl'),
            'smtp_user'       => (string) ($cfg['smtp_user'] ?? ''),
            'has_password'    => !empty($cfg['smtp_pass']),
            'password_masked' => MailService::maskSecret((string) ($cfg['smtp_pass'] ?? '')),
            'from_name'       => (string) ($cfg['from_name'] ?? 'SunamShop Notifications'),
            'from_email'      => (string) ($cfg['from_email'] ?? ''),
            'portal_url'      => (string) ($cfg['portal_url'] ?? 'http://localhost:5174'),
        ],
        'logs' => $logsStmt->fetchAll(PDO::FETCH_ASSOC),
    ]);
}

if ($method === 'POST') {
    $input  = Response::requestJson();
    $action = trim((string) ($input['action'] ?? 'save'));

    if ($action === 'test') {
        $to = trim((string) ($input['test_email'] ?? ''));
        if ($to === '' || filter_var($to, FILTER_VALIDATE_EMAIL) === false) {
            Response::error('Please enter a valid recipient email for testing.', 422);
        }

        $cfg = MailService::getSettings($pdo, $businessId);
        if (!$cfg) {
            Response::error('Email settings are not saved yet.', 422);
        }
        $cfg['is_enabled'] = 1; // Allow testing even if toggle is off

        $html = '<!doctype html><html><body style="font-family:Arial,sans-serif;padding:24px;background:#f4f6fb;">'
            . '<div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;padding:24px;border:1px solid #e2e8f0;">'
            . '<h2 style="margin:0 0 8px;color:#1e1b4b;">✓ Gmail SMTP টেস্ট সফল!</h2>'
            . '<p style="margin:0 0 12px;color:#334155;">আপনার <strong>SunamShop ERP</strong> থেকে ইমেইল সিস্টেম সফলভাবে যুক্ত হয়েছে।</p>'
            . '<p style="margin:0;color:#64748b;font-size:12px;">সময়: ' . date('Y-m-d H:i:s') . '</p>'
            . '</div></body></html>';

        $res = MailService::sendHtml(
            $pdo,
            $to,
            'SunamShop ERP — Gmail SMTP টেস্ট ইমেইল',
            $html,
            'test_email',
            $businessId,
            null,
            $cfg
        );

        if (!$res['ok']) {
            Response::error('Failed to send test email: ' . $res['message'], 500);
        }
        Response::json(['message' => "Test email sent successfully to {$to}!"]);
    }

    // Save settings
    $existing   = MailService::getSettings($pdo, $businessId);
    $isEnabled  = !empty($input['is_enabled']) ? 1 : 0;
    $host       = trim((string) ($input['smtp_host'] ?? 'smtp.gmail.com')) ?: 'smtp.gmail.com';
    $port       = max(1, (int) ($input['smtp_port'] ?? 465));
    $encryption = in_array(($input['smtp_encryption'] ?? 'ssl'), ['ssl', 'tls', 'none'], true)
        ? (string) $input['smtp_encryption']
        : 'ssl';
    $smtpUser   = trim((string) ($input['smtp_user'] ?? ''));
    $rawPass    = trim((string) ($input['smtp_pass'] ?? ''));
    $smtpPass   = $rawPass !== '' ? str_replace(' ', '', $rawPass) : (string) ($existing['smtp_pass'] ?? '');
    $fromName   = trim((string) ($input['from_name'] ?? 'SunamShop Notifications')) ?: 'SunamShop Notifications';
    $fromEmail  = trim((string) ($input['from_email'] ?? $smtpUser)) ?: $smtpUser;
    $portalUrl  = trim((string) ($input['portal_url'] ?? 'http://localhost:5174')) ?: 'http://localhost:5174';

    $pdo->prepare(
        'INSERT INTO email_settings (
            business_id, is_enabled, smtp_host, smtp_port, smtp_encryption,
            smtp_user, smtp_pass, from_name, from_email, portal_url
         ) VALUES (
            :biz, :en, :host, :port, :enc,
            :user, :pass, :fname, :femail, :purl
         ) ON DUPLICATE KEY UPDATE
            is_enabled = VALUES(is_enabled),
            smtp_host = VALUES(smtp_host),
            smtp_port = VALUES(smtp_port),
            smtp_encryption = VALUES(smtp_encryption),
            smtp_user = VALUES(smtp_user),
            smtp_pass = VALUES(smtp_pass),
            from_name = VALUES(from_name),
            from_email = VALUES(from_email),
            portal_url = VALUES(portal_url)'
    )->execute([
        ':biz'    => $businessId,
        ':en'     => $isEnabled,
        ':host'   => $host,
        ':port'   => $port,
        ':enc'    => $encryption,
        ':user'   => $smtpUser,
        ':pass'   => $smtpPass,
        ':fname'  => $fromName,
        ':femail' => $fromEmail,
        ':purl'   => $portalUrl,
    ]);

    Response::json(['message' => 'Email / SMTP settings saved successfully.']);
}

Response::error('Method not allowed.', 405);

<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

const NOTIFICATION_TEMPLATE_DEFS = [
    // Customer Notifications (5 tabs)
    'new_sale'         => 'ধন্যবাদ {customer_name}, আপনার ইনভয়েস নং {invoice_number}, মোট বিল {total_amount}। {business_name}',
    'payment_received' => 'প্রিয় {customer_name}, আপনার {received_amount} পেমেন্ট ইনভয়েস {invoice_number}-এ গৃহীত হয়েছে।',
    'payment_reminder' => 'প্রিয় {customer_name}, আপনার বকেয়া {due_amount} পরিশোধ করার অনুরোধ রইল। {business_name}',
    'new_booking'      => 'প্রিয় {customer_name}, আপনার বুকিং নিশ্চিত হয়েছে। {business_name}',
    'new_quotation'    => 'প্রিয় {customer_name}, কোটেশন {invoice_number} ({total_amount}) পাঠানো হয়েছে।',
    // Supplier Notifications (5 tabs)
    'new_order'        => 'প্রিয় {supplier_name}, নতুন অর্ডার {order_ref_number} ({total_amount}) তৈরি হয়েছে।',
    'payment_paid'     => 'প্রিয় {supplier_name}, অর্ডার {order_ref_number}-এ {paid_amount} পরিশোধ করা হয়েছে।',
    'items_received'   => 'প্রিয় {supplier_name}, অর্ডার {order_ref_number}-এর পণ্য গ্রহণ সম্পন্ন হয়েছে।',
    'items_pending'    => 'প্রিয় {supplier_name}, অর্ডার {order_ref_number}-এর পণ্য পেন্ডিং রয়েছে।',
    'purchase_order'   => 'প্রিয় {supplier_name}, পারচেজ অর্ডার {order_ref_number} ইস্যু করা হয়েছে।',
];

if ($method === 'GET') {
    $stmt = $pdo->prepare('SELECT * FROM notification_templates WHERE business_id = :biz');
    $stmt->execute([':biz' => $businessId]);
    $byKey = [];
    foreach ($stmt->fetchAll() as $row) {
        $byKey[$row['template_for']] = $row;
    }

    $extStmt = $pdo->prepare('SELECT settings_json FROM business_settings WHERE business_id = :biz AND setting_group = "notification_templates_extra" LIMIT 1');
    $extStmt->execute([':biz' => $businessId]);
    $extRaw = $extStmt->fetchColumn();
    $extMap = is_string($extRaw) ? (json_decode($extRaw, true) ?? []) : [];

    $templates = [];
    foreach (NOTIFICATION_TEMPLATE_DEFS as $key => $defaultBody) {
        $ex = $byKey[$key] ?? null;
        $xp = is_array($extMap[$key] ?? null) ? $extMap[$key] : [];
        $templates[$key] = [
            'template_for'        => $key,
            'sms_body'            => $ex ? (string) $ex['sms_body'] : $defaultBody,
            'auto_send_sms'       => $ex ? (int) $ex['auto_send_sms'] : 0,
            'auto_send_authority' => $ex ? (int) $ex['auto_send_authority'] : 0,
            'authority_numbers'   => $ex ? (string) ($ex['authority_numbers'] ?? '') : '',
            'email_subject'       => (string) ($xp['email_subject'] ?? ''),
            'email_body'          => (string) ($xp['email_body'] ?? ''),
            'cc'                  => (string) ($xp['cc'] ?? ''),
            'bcc'                 => (string) ($xp['bcc'] ?? ''),
            'auto_send_email'     => !empty($xp['auto_send_email']) ? 1 : 0,
            'whatsapp_body'       => (string) ($xp['whatsapp_body'] ?? ''),
            'auto_send_whatsapp'  => !empty($xp['auto_send_whatsapp']) ? 1 : 0,
        ];
    }

    Response::json(['templates' => $templates]);
}

if ($method === 'POST' || $method === 'PUT') {
    $input = Response::requestJson();
    $items = (array) ($input['templates'] ?? []);
    if (empty($items) && !empty($input['template_for'])) {
        $items = [$input['template_for'] => $input];
    }

    $upsert = $pdo->prepare(
        'INSERT INTO notification_templates (business_id, template_for, sms_body, auto_send_sms, auto_send_authority, authority_numbers)
         VALUES (:biz, :tfor, :body, :auto_sms, :auto_auth, :nums)
         ON DUPLICATE KEY UPDATE
            sms_body = VALUES(sms_body),
            auto_send_sms = VALUES(auto_send_sms),
            auto_send_authority = VALUES(auto_send_authority),
            authority_numbers = VALUES(authority_numbers)'
    );

    Database::transaction(function (PDO $db) use ($items, $upsert, $businessId): void {
        $extStmt = $db->prepare('SELECT settings_json FROM business_settings WHERE business_id = :biz AND setting_group = "notification_templates_extra" LIMIT 1 FOR UPDATE');
        $extStmt->execute([':biz' => $businessId]);
        $extRaw = $extStmt->fetchColumn();
        $extMap = is_string($extRaw) ? (json_decode($extRaw, true) ?? []) : [];
        if (!is_array($extMap)) {
            $extMap = [];
        }

        foreach ($items as $key => $tpl) {
            $tfor = is_string($key) && isset(NOTIFICATION_TEMPLATE_DEFS[$key])
                ? $key
                : (string) ($tpl['template_for'] ?? '');
            if (!isset(NOTIFICATION_TEMPLATE_DEFS[$tfor])) {
                continue;
            }
            $upsert->execute([
                ':biz'       => $businessId,
                ':tfor'      => $tfor,
                ':body'      => (string) ($tpl['sms_body'] ?? ''),
                ':auto_sms'  => !empty($tpl['auto_send_sms']) ? 1 : 0,
                ':auto_auth' => !empty($tpl['auto_send_authority']) ? 1 : 0,
                ':nums'      => trim((string) ($tpl['authority_numbers'] ?? '')),
            ]);
            $prevExt = is_array($extMap[$tfor] ?? null) ? $extMap[$tfor] : [];
            $extMap[$tfor] = [
                'email_subject'      => array_key_exists('email_subject', $tpl) ? trim((string) $tpl['email_subject']) : (string) ($prevExt['email_subject'] ?? ''),
                'email_body'         => array_key_exists('email_body', $tpl) ? (string) $tpl['email_body'] : (string) ($prevExt['email_body'] ?? ''),
                'cc'                 => array_key_exists('cc', $tpl) ? trim((string) $tpl['cc']) : (string) ($prevExt['cc'] ?? ''),
                'bcc'                => array_key_exists('bcc', $tpl) ? trim((string) $tpl['bcc']) : (string) ($prevExt['bcc'] ?? ''),
                'auto_send_email'    => array_key_exists('auto_send_email', $tpl) ? (!empty($tpl['auto_send_email']) ? 1 : 0) : (int) ($prevExt['auto_send_email'] ?? 0),
                'whatsapp_body'      => array_key_exists('whatsapp_body', $tpl) ? (string) $tpl['whatsapp_body'] : (string) ($prevExt['whatsapp_body'] ?? ''),
                'auto_send_whatsapp' => array_key_exists('auto_send_whatsapp', $tpl) ? (!empty($tpl['auto_send_whatsapp']) ? 1 : 0) : (int) ($prevExt['auto_send_whatsapp'] ?? 0),
            ];
        }

        $db->prepare(
            'INSERT INTO business_settings (business_id, setting_group, settings_json)
             VALUES (:biz, "notification_templates_extra", :json)
             ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json)'
        )->execute([
            ':biz'  => $businessId,
            ':json' => json_encode($extMap, JSON_UNESCAPED_UNICODE),
        ]);
    });

    Response::json(['message' => 'Notification templates saved successfully.']);
}

Response::error('Method not allowed.', 405);

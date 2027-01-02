<?php

declare(strict_types=1);

$authUser   = AuthMiddleware::requireAuth('admin');
$method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];

PermissionMiddleware::requirePermission($authUser, 'settings.manage');

function loadBusinessPayload(PDO $db, int $businessId): array
{
    $bStmt = $db->prepare('SELECT * FROM businesses WHERE id = :id LIMIT 1');
    $bStmt->execute([':id' => $businessId]);
    $business = $bStmt->fetch() ?: [];

    $sStmt = $db->prepare('SELECT setting_group, settings_json FROM business_settings WHERE business_id = :biz');
    $sStmt->execute([':biz' => $businessId]);
    $groups = [];
    foreach ($sStmt->fetchAll() as $row) {
        $groups[$row['setting_group']] = is_string($row['settings_json'])
            ? (json_decode($row['settings_json'], true) ?? [])
            : [];
    }

    $unlockedUntil = (int) ($groups['modules_access']['unlocked_until'] ?? 0);
    $modulesUnlocked = $unlockedUntil > time();

    $uStmt = $db->prepare('SELECT id, actual_name, short_name FROM units WHERE business_id = :biz ORDER BY id ASC');
    $uStmt->execute([':biz' => $businessId]);

    $tStmt = $db->prepare('SELECT id, name, amount FROM tax_rates WHERE business_id = :biz ORDER BY id ASC');
    $tStmt->execute([':biz' => $businessId]);

    return [
        'business'         => $business,
        'settings'         => $groups,
        'modules_unlocked' => $modulesUnlocked,
        'unlocked_until'   => $unlockedUntil,
        'meta'             => [
            'units'     => $uStmt->fetchAll(),
            'tax_rates' => $tStmt->fetchAll(),
        ],
    ];
}

if ($method === 'GET') {
    Response::json(loadBusinessPayload($pdo, $businessId));
}

if ($method === 'POST' || $method === 'PUT') {
    $input = Response::requestJson();

    // Handle optional multipart JSON payload
    if (!empty($_POST['payload']) && is_string($_POST['payload'])) {
        $decoded = json_decode($_POST['payload'], true);
        if (is_array($decoded)) {
            $input = $decoded;
        }
    }

    $logoPath = null;
    if (isset($_FILES['logo']) && is_array($_FILES['logo'])) {
        $lf  = $_FILES['logo'];
        $err = (int) ($lf['error'] ?? UPLOAD_ERR_NO_FILE);
        if ($err !== UPLOAD_ERR_NO_FILE) {
            if ($err !== UPLOAD_ERR_OK) {
                Response::error('Logo upload failed (check file size limit).', 422);
            }
            $maxBytes = (int) Config::get('MAX_UPLOAD_BYTES', '20971520');
            $size     = (int) ($lf['size'] ?? 0);
            $tmp      = (string) ($lf['tmp_name'] ?? '');
            if ($size <= 0 || $size > $maxBytes) {
                Response::error('Logo must be between 1 byte and 20 MB.', 422);
            }
            if ($tmp === '' || !is_uploaded_file($tmp)) {
                Response::error('Invalid logo upload.', 422);
            }
            $finfo  = new finfo(FILEINFO_MIME_TYPE);
            $mime   = $finfo->file($tmp) ?: '';
            $extMap = [
                'image/jpeg' => 'jpg',
                'image/png'  => 'png',
                'image/webp' => 'webp',
                'image/gif'  => 'gif',
            ];
            if (!isset($extMap[$mime])) {
                Response::error('Unsupported logo format (use JPG, PNG, WEBP, or GIF).', 422);
            }
            $dir = ImageService::publicRoot() . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'logos';
            if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
                Response::error('Unable to create logos upload folder.', 500);
            }
            $fname = 'logo_' . $businessId . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $extMap[$mime];
            if (!move_uploaded_file($tmp, $dir . DIRECTORY_SEPARATOR . $fname)) {
                Response::error('Failed to store logo.', 500);
            }
            $logoPath = 'uploads/logos/' . $fname;
        }
    }

    $oldLogo = null;
    if ($logoPath !== null) {
        $oldStmt = $pdo->prepare('SELECT logo FROM businesses WHERE id = :id LIMIT 1');
        $oldStmt->execute([':id' => $businessId]);
        $oldVal = $oldStmt->fetchColumn();
        $oldLogo = is_string($oldVal) && $oldVal !== '' ? $oldVal : null;
    }

    try {
        Database::transaction(function (PDO $db) use ($businessId, $authUser, $input, $logoPath): void {
            if (!empty($input['business']) && is_array($input['business'])) {
                $b = $input['business'];
                $cur = $db->prepare('SELECT * FROM businesses WHERE id = :id LIMIT 1');
                $cur->execute([':id' => $businessId]);
                $ex = $cur->fetch() ?: [];

                $db->prepare(
                    'UPDATE businesses SET
                        name = :name, start_date = :sdate, currency_code = :ccode, currency_symbol = :csym,
                        currency_symbol_placement = :csplace, time_zone = :tz, fy_start_month = :fy,
                        accounting_method = :acc, default_profit_percent = :dpp, transaction_edit_days = :ted,
                        date_format = :df, time_format = :tf, currency_precision = :cp, quantity_precision = :qp,
                        logo = COALESCE(:logo, logo)
                     WHERE id = :id'
                )->execute([
                    ':name'    => trim((string) ($b['name'] ?? $ex['name'] ?? 'সুনামশপ')),
                    ':sdate'   => !empty($b['start_date']) ? $b['start_date'] : ($ex['start_date'] ?? null),
                    ':ccode'   => trim((string) ($b['currency_code'] ?? $ex['currency_code'] ?? 'BDT')),
                    ':csym'    => trim((string) ($b['currency_symbol'] ?? $ex['currency_symbol'] ?? '৳')),
                    ':csplace' => ($b['currency_symbol_placement'] ?? $ex['currency_symbol_placement'] ?? 'before') === 'after' ? 'after' : 'before',
                    ':tz'      => trim((string) ($b['time_zone'] ?? $ex['time_zone'] ?? 'Asia/Dhaka')),
                    ':fy'      => max(1, min(12, (int) ($b['fy_start_month'] ?? $ex['fy_start_month'] ?? 1))),
                    ':acc'     => in_array($b['accounting_method'] ?? '', ['fifo', 'lifo', 'avco'], true) ? $b['accounting_method'] : ($ex['accounting_method'] ?? 'fifo'),
                    ':dpp'     => (float) ($b['default_profit_percent'] ?? $ex['default_profit_percent'] ?? 25),
                    ':ted'     => max(0, (int) ($b['transaction_edit_days'] ?? $ex['transaction_edit_days'] ?? 30)),
                    ':df'      => trim((string) ($b['date_format'] ?? $ex['date_format'] ?? 'mm/dd/yyyy')),
                    ':tf'      => ($b['time_format'] ?? $ex['time_format'] ?? '24') === '12' ? '12' : '24',
                    ':cp'      => max(0, min(4, (int) ($b['currency_precision'] ?? $ex['currency_precision'] ?? 2))),
                    ':qp'      => max(0, min(4, (int) ($b['quantity_precision'] ?? $ex['quantity_precision'] ?? 2))),
                    ':logo'    => $logoPath,
                    ':id'      => $businessId,
                ]);
            } elseif ($logoPath !== null) {
                $db->prepare('UPDATE businesses SET logo = :logo WHERE id = :id')
                   ->execute([':logo' => $logoPath, ':id' => $businessId]);
            }

            $allowedGroups = [
                'tax', 'product', 'contact', 'sale', 'pos', 'purchase',
                'payment', 'dashboard', 'system', 'prefixes', 'reward_points',
                'modules', 'custom_labels',
            ];

            $settingsIn = (array) ($input['settings'] ?? []);
            $upsert = $db->prepare(
                'INSERT INTO business_settings (business_id, setting_group, settings_json)
                 VALUES (:biz, :grp, :json)
                 ON DUPLICATE KEY UPDATE settings_json = VALUES(settings_json)'
            );

            foreach ($allowedGroups as $grp) {
                if (!isset($settingsIn[$grp]) || !is_array($settingsIn[$grp])) {
                    continue;
                }
                if ($grp === 'modules') {
                    $chk = $db->prepare('SELECT settings_json FROM business_settings WHERE business_id = :biz AND setting_group = "modules_access" LIMIT 1');
                    $chk->execute([':biz' => $businessId]);
                    $raw = $chk->fetchColumn();
                    $unlockedUntil = is_string($raw) ? (int) (json_decode($raw, true)['unlocked_until'] ?? 0) : 0;
                    if ($unlockedUntil <= time()) {
                        continue;
                    }
                }
                $upsert->execute([
                    ':biz'  => $businessId,
                    ':grp'  => $grp,
                    ':json' => json_encode($settingsIn[$grp], JSON_UNESCAPED_UNICODE),
                ]);
            }

            $db->prepare(
                'INSERT INTO activity_logs (business_id, user_id, subject_type, subject_id, action, description)
                 VALUES (:biz, :uid, :subj, :sid, "settings_updated", "Updated business settings")'
            )->execute([
                ':biz'  => $businessId,
                ':uid'  => $authUser['id'],
                ':subj' => 'App\\Business',
                ':sid'  => $businessId,
            ]);
        });
    } catch (Throwable $e) {
        if ($logoPath !== null) {
            ImageService::deleteRelativeFile($logoPath);
        }
        throw $e;
    }

    if ($logoPath !== null && $oldLogo !== null && $oldLogo !== $logoPath) {
        ImageService::deleteRelativeFile($oldLogo);
    }

    Response::json(array_merge(['message' => 'ব্যবসার সেটিংস আপডেট হয়েছে।'], loadBusinessPayload($pdo, $businessId)));
}

Response::error('Method not allowed.', 405);

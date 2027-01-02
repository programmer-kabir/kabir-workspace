<?php

declare(strict_types=1);

/**
 * Reusable CRUD helper for business-scoped catalog metadata tables.
 */
final class CatalogCrud
{
    public static function handleSimpleCrud(
        array $authUser,
        string $permission,
        string $table,
        string $listKey,
        array $writableFields,
        array $requiredFields = ['name'],
        array $readPermissions = [],
        ?array $writePermissions = null
    ): void {
        $method     = $_SERVER['REQUEST_METHOD'] ?? 'GET';
        $pdo        = Database::connection();
        $businessId = (int) $authUser['business_id'];

        if ($method === 'GET') {
            if (!empty($readPermissions)) {
                PermissionMiddleware::requireAnyPermission($authUser, array_values(array_unique(array_merge([$permission], $readPermissions))));
            } else {
                PermissionMiddleware::requirePermission($authUser, $permission);
            }
        } elseif (!empty($writePermissions)) {
            PermissionMiddleware::requireAnyPermission($authUser, $writePermissions);
        } else {
            PermissionMiddleware::requirePermission($authUser, $permission);
        }

        if ($method === 'GET') {
            $stmt = $pdo->prepare("SELECT * FROM {$table} WHERE business_id = :biz ORDER BY id ASC");
            $stmt->execute([':biz' => $businessId]);
            Response::json([$listKey => $stmt->fetchAll()]);
        }

        if ($method === 'POST') {
            $input = Response::requestJson();
            foreach ($requiredFields as $req) {
                if (trim((string) ($input[$req] ?? '')) === '') {
                    Response::error("Field '{$req}' is required.", 422);
                }
            }

            $cols   = ['business_id'];
            $marks  = [':biz'];
            $params = [':biz' => $businessId];

            foreach ($writableFields as $col => $cast) {
                $casted = self::castValue($input[$col] ?? null, $cast);
                if ($table === 'units' && $col === 'base_unit_id' && $casted !== null) {
                    $buChk = $pdo->prepare('SELECT id FROM units WHERE id = :id AND business_id = :biz LIMIT 1');
                    $buChk->execute([':id' => (int) $casted, ':biz' => $businessId]);
                    if (!$buChk->fetch()) {
                        Response::error('Invalid base unit.', 422);
                    }
                }
                $cols[]  = $col;
                $marks[] = ':' . $col;
                $params[':' . $col] = $casted;
            }

            $sql = sprintf(
                'INSERT INTO %s (%s) VALUES (%s)',
                $table,
                implode(', ', $cols),
                implode(', ', $marks)
            );
            $pdo->prepare($sql)->execute($params);
            Response::json(['id' => (int) $pdo->lastInsertId()], 201);
        }

        if ($method === 'PUT') {
            $input = Response::requestJson();
            $id    = (int) ($_GET['id'] ?? $input['id'] ?? 0);
            if ($id <= 0) {
                Response::error('ID is required.', 422);
            }

            $sets   = [];
            $params = [':id' => $id, ':biz' => $businessId];
            foreach ($writableFields as $col => $cast) {
                if (array_key_exists($col, $input)) {
                    $casted = self::castValue($input[$col], $cast);
                    if ($table === 'units' && $col === 'base_unit_id' && $casted !== null) {
                        if ((int) $casted === $id) {
                            Response::error('A unit cannot reference itself as its base unit.', 422);
                        }
                        $buChk = $pdo->prepare('SELECT id FROM units WHERE id = :id AND business_id = :biz LIMIT 1');
                        $buChk->execute([':id' => (int) $casted, ':biz' => $businessId]);
                        if (!$buChk->fetch()) {
                            Response::error('Invalid base unit.', 422);
                        }
                    }
                    $sets[] = "{$col} = :{$col}";
                    $params[':' . $col] = $casted;
                }
            }

            if (!empty($sets)) {
                $sql = sprintf(
                    'UPDATE %s SET %s WHERE id = :id AND business_id = :biz',
                    $table,
                    implode(', ', $sets)
                );
                $pdo->prepare($sql)->execute($params);
            }

            Response::json(['message' => 'Updated successfully.']);
        }

        if ($method === 'DELETE') {
            $id = (int) ($_GET['id'] ?? 0);
            $pdo->prepare("DELETE FROM {$table} WHERE id = :id AND business_id = :biz")
                ->execute([':id' => $id, ':biz' => $businessId]);
            Response::json(['message' => 'Deleted successfully.']);
        }

        Response::error('Method not allowed.', 405);
    }

    private static function castValue(mixed $val, string $cast): mixed
    {
        return match ($cast) {
            'int'       => (int) $val,
            'int_null'  => ($val === null || $val === '') ? null : (int) $val,
            'float'     => (float) $val,
            'float_null'=> ($val === null || $val === '') ? null : (float) $val,
            'bool'      => !empty($val) ? 1 : 0,
            default     => trim((string) ($val ?? '')),
        };
    }

    /**
     * Parse JSON or multipart `payload` field and store an optional uploaded image under public/uploads/{subdir}.
     *
     * @return array{0: array<string, mixed>, 1: ?string}
     */
    public static function parseJsonOrMultipartWithImage(
        string $fileField = 'image',
        string $subdir = 'products',
        string $prefix = 'prod'
    ): array {
        $input = Response::requestJson();
        if (!empty($_POST['payload']) && is_string($_POST['payload'])) {
            $decoded = json_decode($_POST['payload'], true);
            if (is_array($decoded)) {
                $input = $decoded;
            }
        }

        $imagePath = null;
        if (isset($_FILES[$fileField]) && is_array($_FILES[$fileField])) {
            $err = (int) ($_FILES[$fileField]['error'] ?? UPLOAD_ERR_NO_FILE);
            if ($err !== UPLOAD_ERR_NO_FILE) {
                if ($err !== UPLOAD_ERR_OK) {
                    Response::error('Image upload failed (check file size/limit).', 422);
                }
                $tmp  = (string) ($_FILES[$fileField]['tmp_name'] ?? '');
                $size = (int) ($_FILES[$fileField]['size'] ?? 0);
                if ($tmp === '' || !is_uploaded_file($tmp)) {
                    Response::error('Invalid uploaded image source.', 422);
                }
                $maxBytes = (int) Config::get('MAX_UPLOAD_BYTES', '20971520');
                if ($size <= 0 || $size > $maxBytes) {
                    Response::error('Uploaded image must be between 1 byte and 20 MB.', 422);
                }
                $finfo = new finfo(FILEINFO_MIME_TYPE);
                $mime = $finfo->file($tmp) ?: '';
                $mimeMap = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/gif' => 'gif'];
                if (!isset($mimeMap[$mime])) {
                    Response::error('Unsupported image format (use JPG, PNG, WEBP, or GIF).', 422);
                }
                $publicRoot = ImageService::publicRoot();
                $dir = $publicRoot . '/uploads/' . $subdir;
                if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
                    Response::error('Unable to create upload folder.', 500);
                }
                $fname = $prefix . '_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $mimeMap[$mime];
                if (move_uploaded_file($tmp, $dir . '/' . $fname)) {
                    $imagePath = 'uploads/' . $subdir . '/' . $fname;
                }
            }
        }

        return [$input, $imagePath];
    }
}

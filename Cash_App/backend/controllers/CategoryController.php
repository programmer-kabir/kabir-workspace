<?php
/**
 * My Cash — Income & Expense Categories Controller
 */

class CategoryController
{
    public static function index(PDO $pdo, array $user): never
    {
        $userId = (int) $user['id'];
        $typeFilter = $_GET['type'] ?? null;

        $sql = 'SELECT id, user_id, parent_id, name_bn, name_en, type, icon, color, is_active
                FROM categories
                WHERE (user_id IS NULL OR user_id = :user_id) AND is_active = 1';
        $params = [':user_id' => $userId];

        if ($typeFilter === 'income' || $typeFilter === 'expense') {
            $sql .= ' AND type = :type';
            $params[':type'] = $typeFilter;
        }

        $sql .= ' ORDER BY (user_id IS NOT NULL) ASC, id ASC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);

        $categories = array_map(static function (array $row): array {
            return [
                'id' => (int) $row['id'],
                'parent_id' => $row['parent_id'] !== null ? (int) $row['parent_id'] : null,
                'name_bn' => $row['name_bn'],
                'name_en' => $row['name_en'],
                'type' => $row['type'],
                'icon' => $row['icon'] ?: 'Tag',
                'color' => $row['color'] ?: '#64748b',
                'is_system' => $row['user_id'] === null,
            ];
        }, $stmt->fetchAll());

        Response::success('ক্যাটাগরি তালিকা', ['categories' => $categories]);
    }

    public static function store(PDO $pdo, array $user): never
    {
        $body = Response::getJsonBody();
        $userId = (int) $user['id'];

        $nameBn = trim((string) ($body['name_bn'] ?? ''));
        $nameEn = trim((string) ($body['name_en'] ?? ''));
        if ($nameBn === '' && $nameEn !== '') {
            $nameBn = $nameEn;
        }
        if ($nameEn === '' && $nameBn !== '') {
            $nameEn = $nameBn;
        }

        $type = (string) ($body['type'] ?? 'expense');
        $parentId = isset($body['parent_id']) && $body['parent_id'] !== '' ? (int) $body['parent_id'] : null;
        $icon = trim((string) ($body['icon'] ?? 'Tag')) ?: 'Tag';
        $color = trim((string) ($body['color'] ?? '#6366f1')) ?: '#6366f1';

        if (mb_strlen($nameBn) < 2) {
            Response::error('ক্যাটাগরির নাম কমপক্ষে ২ অক্ষরের হতে হবে', null, 422);
        }
        if (!in_array($type, ['income', 'expense'], true)) {
            Response::error('ক্যাটাগরির ধরন income বা expense হতে হবে', null, 422);
        }

        if ($parentId !== null) {
            $pStmt = $pdo->prepare(
                'SELECT id, type FROM categories WHERE id = :pid AND (user_id IS NULL OR user_id = :uid) AND is_active = 1 LIMIT 1'
            );
            $pStmt->execute([':pid' => $parentId, ':uid' => $userId]);
            $parent = $pStmt->fetch();
            if (!$parent || $parent['type'] !== $type) {
                Response::error('মূল ক্যাটাগরি সঠিক নয়', null, 422);
            }
        }

        $stmt = $pdo->prepare(
            'INSERT INTO categories (user_id, parent_id, name_bn, name_en, type, icon, color)
             VALUES (:user_id, :parent_id, :name_bn, :name_en, :type, :icon, :color)'
        );
        $stmt->execute([
            ':user_id' => $userId,
            ':parent_id' => $parentId,
            ':name_bn' => $nameBn,
            ':name_en' => $nameEn,
            ':type' => $type,
            ':icon' => substr($icon, 0, 50),
            ':color' => substr($color, 0, 20),
        ]);

        $newId = (int) $pdo->lastInsertId();
        Response::success('নতুন ক্যাটাগরি যুক্ত হয়েছে', [
            'id' => $newId,
            'parent_id' => $parentId,
            'name_bn' => $nameBn,
            'name_en' => $nameEn,
            'type' => $type,
            'icon' => $icon,
            'color' => $color,
            'is_system' => false,
        ], 201);
    }

    public static function update(PDO $pdo, array $user, int $categoryId): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare('SELECT * FROM categories WHERE id = :id AND user_id = :uid AND is_active = 1 LIMIT 1');
        $stmt->execute([':id' => $categoryId, ':uid' => $userId]);
        $existing = $stmt->fetch();

        if (!$existing) {
            Response::error('কাস্টম ক্যাটাগরি পাওয়া যায়নি (সিস্টেম ক্যাটাগরি পরিবর্তনযোগ্য নয়)', null, 404);
        }

        $body = Response::getJsonBody();
        $nameBn = isset($body['name_bn']) ? trim((string) $body['name_bn']) : $existing['name_bn'];
        $nameEn = isset($body['name_en']) ? trim((string) $body['name_en']) : $existing['name_en'];
        $icon = isset($body['icon']) ? trim((string) $body['icon']) : $existing['icon'];
        $color = isset($body['color']) ? trim((string) $body['color']) : $existing['color'];

        if (mb_strlen($nameBn) < 2) {
            Response::error('ক্যাটাগরির নাম কমপক্ষে ২ অক্ষরের হতে হবে', null, 422);
        }

        $upd = $pdo->prepare(
            'UPDATE categories SET name_bn = :name_bn, name_en = :name_en, icon = :icon, color = :color
             WHERE id = :id AND user_id = :uid'
        );
        $upd->execute([
            ':name_bn' => $nameBn,
            ':name_en' => $nameEn ?: $nameBn,
            ':icon' => substr($icon ?: 'Tag', 0, 50),
            ':color' => substr($color ?: '#6366f1', 0, 20),
            ':id' => $categoryId,
            ':uid' => $userId,
        ]);

        Response::success('ক্যাটাগরি আপডেট হয়েছে', [
            'id' => $categoryId,
            'parent_id' => $existing['parent_id'] !== null ? (int) $existing['parent_id'] : null,
            'name_bn' => $nameBn,
            'name_en' => $nameEn ?: $nameBn,
            'type' => $existing['type'],
            'icon' => $icon ?: 'Tag',
            'color' => $color ?: '#6366f1',
            'is_system' => false,
        ]);
    }

    public static function destroy(PDO $pdo, array $user, int $categoryId): never
    {
        $userId = (int) $user['id'];
        $stmt = $pdo->prepare('SELECT id FROM categories WHERE id = :id AND user_id = :uid AND is_active = 1 LIMIT 1');
        $stmt->execute([':id' => $categoryId, ':uid' => $userId]);
        if (!$stmt->fetch()) {
            Response::error('কাস্টম ক্যাটাগরি পাওয়া যায়নি (সিস্টেম ক্যাটাগরি মুছা যাবে না)', null, 404);
        }

        $upd = $pdo->prepare('UPDATE categories SET is_active = 0 WHERE id = :id AND user_id = :uid');
        $upd->execute([':id' => $categoryId, ':uid' => $userId]);

        Response::success('ক্যাটাগরি মুছে ফেলা হয়েছে');
    }
}

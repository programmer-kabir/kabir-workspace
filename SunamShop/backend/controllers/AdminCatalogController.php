<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use PDO;
use RuntimeException;
use SunamShop\Core\AuditLogger;
use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;
use SunamShop\Services\InventoryService;

final class AdminCatalogController
{
    public function products(Request $request): void
    {
        $db = Database::getConnection();
        $search = trim((string)$request->getQuery('search', ''));
        $catId  = $request->getQuery('category_id');

        $conds = ['p.deleted_at IS NULL'];
        $params = [];

        if (!empty($catId)) {
            $conds[] = 'p.category_id = ?';
            $params[] = (int)$catId;
        }
        if ($search !== '') {
            $conds[] = '(p.name_bn LIKE ? OR p.name_en LIKE ? OR p.sku LIKE ?)';
            $term = '%' . $search . '%';
            $params[] = $term;
            $params[] = $term;
            $params[] = $term;
        }

        $where = implode(' AND ', $conds);
        $sql = "SELECT p.*, c.name_bn as category_name_bn, c.name_en as category_name_en,
                       (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image
                FROM products p
                JOIN categories c ON p.category_id = c.id
                WHERE $where
                ORDER BY p.id DESC";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        Response::success($stmt->fetchAll(), 'Admin products retrieved successfully.');
    }

    public function storeProduct(Request $request): void
    {
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;
        $data = $request->getBody();

        $categoryId   = (int)($data['category_id'] ?? 0);
        $nameBn       = trim((string)($data['name_bn'] ?? ''));
        $nameEn       = trim((string)($data['name_en'] ?? ''));
        $sku          = trim((string)($data['sku'] ?? ''));
        $unit         = strtoupper(trim((string)($data['unit'] ?? 'KG')));
        $sellingPrice = (float)($data['selling_price'] ?? 0);
        $discountRaw  = $data['discount_price'] ?? null;
        $discountPrice = ($discountRaw !== null && $discountRaw !== '') ? (float)$discountRaw : null;
        $costPrice    = (float)($data['cost_price'] ?? 0);
        $stockQty     = (float)($data['stock_quantity'] ?? 0);
        $sourcingType = strtoupper(trim((string)($data['sourcing_type'] ?? 'OWN_STOCK')));
        $isVarWeight  = !empty($data['is_variable_weight']) ? 1 : 0;
        $tolerance    = (float)($data['weight_tolerance_percentage'] ?? ($isVarWeight ? 10.0 : 0.0));
        $isFeatured   = !empty($data['is_featured']) ? 1 : 0;
        $descBn       = trim((string)($data['description_bn'] ?? ''));
        $descEn       = trim((string)($data['description_en'] ?? ''));
        $imageUrl     = trim((string)($data['image_url'] ?? ''));

        if ($categoryId <= 0 || $nameBn === '' || $nameEn === '' || $sellingPrice <= 0) {
            Response::error('ক্যাটাগরি, বাংলা ও ইংরেজি নাম এবং বিক্রয়মূল্য আবশ্যক।', 422);
            return;
        }

        if (!in_array($sourcingType, ['OWN_STOCK', 'LOCAL_MARKET', 'BOTH'], true)) {
            Response::error('অবৈধ সোর্সিং টাইপ।', 422);
            return;
        }

        $slug = trim((string)($data['slug'] ?? ''));
        if ($slug === '') {
            $slug = strtolower(trim(preg_replace('/[^a-zA-Z0-9]+/', '-', $nameEn), '-')) . '-' . substr(bin2hex(random_bytes(2)), 0, 4);
        }
        if ($sku === '') {
            $sku = 'SS-' . strtoupper(substr(bin2hex(random_bytes(3)), 0, 6));
        }

        try {
            $result = Database::transaction(function (PDO $tx) use (
                $categoryId, $nameBn, $nameEn, $slug, $sku, $unit,
                $sellingPrice, $discountPrice, $costPrice, $stockQty,
                $sourcingType, $isVarWeight, $tolerance, $isFeatured,
                $descBn, $descEn, $imageUrl, $adminId
            ): array {
                $availStatus = ($sourcingType === 'LOCAL_MARKET' || $stockQty > 0) ? 'IN_STOCK' : 'OUT_OF_STOCK';

                $stmt = $tx->prepare(
                    'INSERT INTO products (
                        category_id, name_bn, name_en, slug, sku, unit,
                        selling_price, discount_price, cost_price, stock_quantity,
                        sourcing_type, is_variable_weight, weight_tolerance_percentage,
                        availability_status, is_featured, description_bn, description_en
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
                );
                $stmt->execute([
                    $categoryId, $nameBn, $nameEn, $slug, $sku, $unit,
                    $sellingPrice, $discountPrice, $costPrice, $stockQty,
                    $sourcingType, $isVarWeight, $tolerance,
                    $availStatus, $isFeatured, $descBn ?: null, $descEn ?: null,
                ]);
                $productId = (int)$tx->lastInsertId();

                if ($imageUrl !== '') {
                    $tx->prepare(
                        'INSERT INTO product_images (product_id, image_url, alt_text_bn, alt_text_en, is_primary, display_order)
                         VALUES (?, ?, ?, ?, 1, 1)'
                    )->execute([$productId, $imageUrl, $nameBn, $nameEn]);
                }

                if ($sourcingType !== 'LOCAL_MARKET') {
                    $invService = new InventoryService();
                    $invService->ensureInventoryRow($tx, $productId);
                }

                AuditLogger::log($tx, $adminId, 'PRODUCT_CREATED', ['product_id' => $productId, 'name_bn' => $nameBn, 'sku' => $sku]);
                return ['id' => $productId, 'slug' => $slug, 'sku' => $sku];
            });

            Response::success($result, 'নতুন পণ্য সফলভাবে যুক্ত করা হয়েছে।', 201);
        } catch (\Throwable $e) {
            Response::error('পণ্য সংরক্ষণ করা যায়নি: ' . $e->getMessage(), 422);
        }
    }

    public function updateProduct(Request $request, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;
        $data = $request->getBody();

        try {
            Database::transaction(function (PDO $tx) use ($id, $data, $adminId): void {
                $stmt = $tx->prepare('SELECT * FROM products WHERE id = ? AND deleted_at IS NULL FOR UPDATE');
                $stmt->execute([$id]);
                $existing = $stmt->fetch();
                if (!$existing) {
                    throw new RuntimeException('পণ্যটি পাওয়া যায়নি।', 404);
                }

                $categoryId    = (int)($data['category_id'] ?? $existing['category_id']);
                $nameBn        = trim((string)($data['name_bn'] ?? $existing['name_bn']));
                $nameEn        = trim((string)($data['name_en'] ?? $existing['name_en']));
                $unit          = strtoupper(trim((string)($data['unit'] ?? $existing['unit'])));
                $sellingPrice  = (float)($data['selling_price'] ?? $existing['selling_price']);
                $discountRaw   = array_key_exists('discount_price', $data) ? $data['discount_price'] : $existing['discount_price'];
                $discountPrice = ($discountRaw !== null && $discountRaw !== '') ? (float)$discountRaw : null;
                $costPrice     = (float)($data['cost_price'] ?? $existing['cost_price']);
                $sourcingType  = strtoupper(trim((string)($data['sourcing_type'] ?? $existing['sourcing_type'])));
                $isVarWeight   = array_key_exists('is_variable_weight', $data) ? (!empty($data['is_variable_weight']) ? 1 : 0) : (int)$existing['is_variable_weight'];
                $tolerance     = (float)($data['weight_tolerance_percentage'] ?? $existing['weight_tolerance_percentage']);
                $availStatus   = strtoupper(trim((string)($data['availability_status'] ?? $existing['availability_status'])));
                $isFeatured    = array_key_exists('is_featured', $data) ? (!empty($data['is_featured']) ? 1 : 0) : (int)$existing['is_featured'];
                $descBn        = array_key_exists('description_bn', $data) ? trim((string)$data['description_bn']) : $existing['description_bn'];
                $descEn        = array_key_exists('description_en', $data) ? trim((string)$data['description_en']) : $existing['description_en'];

                $tx->prepare(
                    'UPDATE products
                     SET category_id = ?, name_bn = ?, name_en = ?, unit = ?,
                         selling_price = ?, discount_price = ?, cost_price = ?,
                         sourcing_type = ?, is_variable_weight = ?, weight_tolerance_percentage = ?,
                         availability_status = ?, is_featured = ?, description_bn = ?, description_en = ?
                     WHERE id = ?'
                )->execute([
                    $categoryId, $nameBn, $nameEn, $unit,
                    $sellingPrice, $discountPrice, $costPrice,
                    $sourcingType, $isVarWeight, $tolerance,
                    $availStatus, $isFeatured, $descBn ?: null, $descEn ?: null,
                    $id,
                ]);

                if (!empty($data['image_url'])) {
                    $imgUrl = trim((string)$data['image_url']);
                    $hasPrimary = $tx->prepare('SELECT id FROM product_images WHERE product_id = ? AND is_primary = 1 LIMIT 1');
                    $hasPrimary->execute([$id]);
                    $imgId = $hasPrimary->fetchColumn();
                    if ($imgId) {
                        $tx->prepare('UPDATE product_images SET image_url = ? WHERE id = ?')->execute([$imgUrl, $imgId]);
                    } else {
                        $tx->prepare('INSERT INTO product_images (product_id, image_url, is_primary, display_order) VALUES (?, ?, 1, 1)')
                           ->execute([$id, $imgUrl]);
                    }
                }

                AuditLogger::log($tx, $adminId, 'PRODUCT_UPDATED', ['product_id' => $id, 'name_bn' => $nameBn]);
            });

            Response::success(['id' => $id], 'পণ্য সফলভাবে আপডেট করা হয়েছে।');
        } catch (RuntimeException $e) {
            Response::error($e->getMessage(), $e->getCode() ?: 422);
        }
    }

    public function deleteProduct(Request $request, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;

        $db = Database::getConnection();
        $stmt = $db->prepare('UPDATE products SET deleted_at = NOW() WHERE id = ? AND deleted_at IS NULL');
        $stmt->execute([$id]);

        if ($stmt->rowCount() === 0) {
            Response::notFound('পণ্যটি পাওয়া যায়নি।');
            return;
        }

        AuditLogger::log($db, $adminId, 'PRODUCT_DELETED', ['product_id' => $id]);
        Response::success(null, 'পণ্যটি মুছে ফেলা হয়েছে।');
    }

    public function categories(Request $request): void
    {
        $db = Database::getConnection();
        $rows = $db->query('SELECT * FROM categories ORDER BY display_order ASC, id ASC')->fetchAll();
        Response::success($rows, 'Admin categories retrieved successfully.');
    }

    public function storeCategory(Request $request): void
    {
        $adminId = isset($request->user['user_id']) ? (int)$request->user['user_id'] : null;
        $data = $request->getBody();

        $nameBn = trim((string)($data['name_bn'] ?? ''));
        $nameEn = trim((string)($data['name_en'] ?? ''));
        $image  = trim((string)($data['image'] ?? '📦'));
        $order  = (int)($data['display_order'] ?? 0);

        if ($nameBn === '' || $nameEn === '') {
            Response::error('ক্যাটাগরির বাংলা ও ইংরেজি নাম আবশ্যক।', 422);
            return;
        }

        $slug = trim((string)($data['slug'] ?? ''));
        if ($slug === '') {
            $slug = strtolower(trim(preg_replace('/[^a-zA-Z0-9]+/', '-', $nameEn), '-')) . '-' . substr(bin2hex(random_bytes(2)), 0, 3);
        }

        $db = Database::getConnection();
        $stmt = $db->prepare(
            'INSERT INTO categories (name_bn, name_en, slug, icon, image, display_order, is_active)
             VALUES (?, ?, ?, ?, ?, ?, 1)'
        );
        $stmt->execute([$nameBn, $nameEn, $slug, 'layers', $image, $order]);
        $id = (int)$db->lastInsertId();

        AuditLogger::log($db, $adminId, 'CATEGORY_CREATED', ['category_id' => $id, 'name_bn' => $nameBn]);
        Response::success(['id' => $id, 'slug' => $slug], 'নতুন ক্যাটাগরি তৈরি হয়েছে।', 201);
    }

    public function updateCategory(Request $request, array $params): void
    {
        $id = (int)($params['id'] ?? 0);
        $data = $request->getBody();
        $db = Database::getConnection();

        $stmt = $db->prepare('SELECT * FROM categories WHERE id = ? LIMIT 1');
        $stmt->execute([$id]);
        $existing = $stmt->fetch();
        if (!$existing) {
            Response::notFound('ক্যাটাগরি পাওয়া যায়নি।');
            return;
        }

        $nameBn   = trim((string)($data['name_bn'] ?? $existing['name_bn']));
        $nameEn   = trim((string)($data['name_en'] ?? $existing['name_en']));
        $image    = trim((string)($data['image'] ?? $existing['image']));
        $order    = (int)($data['display_order'] ?? $existing['display_order']);
        $isActive = array_key_exists('is_active', $data) ? (!empty($data['is_active']) ? 1 : 0) : (int)$existing['is_active'];

        $db->prepare('UPDATE categories SET name_bn = ?, name_en = ?, image = ?, display_order = ?, is_active = ? WHERE id = ?')
           ->execute([$nameBn, $nameEn, $image, $order, $isActive, $id]);

        Response::success(['id' => $id], 'ক্যাটাগরি আপডেট হয়েছে।');
    }
}

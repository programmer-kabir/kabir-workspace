<?php
declare(strict_types=1);

namespace SunamShop\Controllers;

use SunamShop\Core\Database;
use SunamShop\Core\Request;
use SunamShop\Core\Response;

final class ProductController
{
    public function index(Request $request): void
    {
        $db = Database::getConnection();

        $categoryId   = $request->getQuery('category_id');
        $categorySlug = trim((string)$request->getQuery('category_slug', ''));
        $search       = trim((string)$request->getQuery('search', ''));
        $sourcingType = trim((string)$request->getQuery('sourcing_type', ''));
        $minPrice     = $request->getQuery('min_price');
        $maxPrice     = $request->getQuery('max_price');
        $featured     = $request->getQuery('featured');
        $inStock      = $request->getQuery('in_stock');
        $sort         = trim((string)$request->getQuery('sort', 'featured'));

        $page   = max(1, (int)$request->getQuery('page', 1));
        $limit  = min(50, max(1, (int)$request->getQuery('limit', 20)));
        $offset = ($page - 1) * $limit;

        $conditions = ['p.deleted_at IS NULL'];
        $params = [];

        if (!empty($categoryId)) {
            $conditions[] = 'p.category_id = ?';
            $params[] = (int)$categoryId;
        }

        if ($categorySlug !== '') {
            $conditions[] = 'c.slug = ?';
            $params[] = $categorySlug;
        }

        if ($sourcingType !== '' && in_array($sourcingType, ['OWN_STOCK', 'LOCAL_MARKET', 'BOTH'], true)) {
            $conditions[] = 'p.sourcing_type = ?';
            $params[] = $sourcingType;
        }

        if ($featured === '1' || $featured === 'true') {
            $conditions[] = 'p.is_featured = 1';
        }

        if ($inStock === '1' || $inStock === 'true') {
            $conditions[] = "p.availability_status = 'IN_STOCK'";
        }

        if ($minPrice !== null && $minPrice !== '' && is_numeric($minPrice)) {
            $conditions[] = 'COALESCE(p.discount_price, p.selling_price) >= ?';
            $params[] = (float)$minPrice;
        }

        if ($maxPrice !== null && $maxPrice !== '' && is_numeric($maxPrice)) {
            $conditions[] = 'COALESCE(p.discount_price, p.selling_price) <= ?';
            $params[] = (float)$maxPrice;
        }

        if ($search !== '') {
            $conditions[] = '(p.name_bn LIKE ? OR p.name_en LIKE ? OR p.description_bn LIKE ? OR p.description_en LIKE ?)';
            $searchTerm = '%' . $search . '%';
            $params[] = $searchTerm;
            $params[] = $searchTerm;
            $params[] = $searchTerm;
            $params[] = $searchTerm;
        }

        $whereClause = implode(' AND ', $conditions);

        $orderBy = match ($sort) {
            'price_asc'  => 'COALESCE(p.discount_price, p.selling_price) ASC, p.id DESC',
            'price_desc' => 'COALESCE(p.discount_price, p.selling_price) DESC, p.id DESC',
            'newest'     => 'p.id DESC',
            default      => 'p.is_featured DESC, p.id ASC',
        };

        // Count total
        $countStmt = $db->prepare(
            "SELECT COUNT(*) 
             FROM products p 
             JOIN categories c ON p.category_id = c.id 
             WHERE $whereClause"
        );
        $countStmt->execute($params);
        $totalItems = (int)$countStmt->fetchColumn();

        // Fetch paginated products
        $sql = "SELECT p.id, p.category_id, c.name_bn as category_name_bn, c.name_en as category_name_en, c.slug as category_slug,
                       p.name_bn, p.name_en, p.slug, p.sku, p.unit, p.selling_price, p.discount_price,
                       p.stock_quantity, p.sourcing_type, p.is_variable_weight, p.weight_tolerance_percentage,
                       p.availability_status, p.is_featured, p.description_bn, p.description_en,
                       (SELECT image_url FROM product_images WHERE product_id = p.id AND is_primary = 1 LIMIT 1) as primary_image
                FROM products p
                JOIN categories c ON p.category_id = c.id
                WHERE $whereClause
                ORDER BY $orderBy
                LIMIT $limit OFFSET $offset";

        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $products = $stmt->fetchAll();

        Response::success($products, 'Products retrieved successfully.', 200, [
            'pagination' => [
                'current_page' => $page,
                'limit'        => $limit,
                'total_items'  => $totalItems,
                'total_pages'  => max(1, (int)ceil($totalItems / $limit)),
            ],
        ]);
    }

    public function show(Request $request, array $params): void
    {
        $slug = $params['slug'] ?? '';
        if (empty($slug)) {
            Response::notFound('Product slug not specified.');
            return;
        }

        $db = Database::getConnection();
        $stmt = $db->prepare(
            'SELECT p.*, c.name_bn as category_name_bn, c.name_en as category_name_en, c.slug as category_slug
             FROM products p
             JOIN categories c ON p.category_id = c.id
             WHERE p.slug = ? AND p.deleted_at IS NULL
             LIMIT 1'
        );
        $stmt->execute([$slug]);
        $product = $stmt->fetch();

        if (!$product) {
            Response::notFound('Product not found.');
            return;
        }

        // Get gallery images
        $imgStmt = $db->prepare('SELECT id, image_url, alt_text_bn, alt_text_en, is_primary FROM product_images WHERE product_id = ? ORDER BY display_order ASC');
        $imgStmt->execute([$product['id']]);
        $product['images'] = $imgStmt->fetchAll();
        if (!empty($product['images'])) {
            $product['primary_image'] = $product['images'][0]['image_url'];
        }

        // Get variants if any
        $varStmt = $db->prepare('SELECT id, variant_name_bn, variant_name_en, sku, unit_value, unit, price, discount_price FROM product_variants WHERE product_id = ? ORDER BY id ASC');
        $varStmt->execute([$product['id']]);
        $product['variants'] = $varStmt->fetchAll();

        Response::success($product, 'Product details retrieved successfully.');
    }
}

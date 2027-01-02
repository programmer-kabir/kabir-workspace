<?php

declare(strict_types=1);

$authUser = AuthMiddleware::requireAuth('admin');

CatalogCrud::handleSimpleCrud(
    $authUser,
    'category.manage',
    'categories',
    'categories',
    [
        'name'          => 'string',
        'short_code'    => 'string',
        'parent_id'     => 'int',
        'category_type' => 'string',
        'description'   => 'string',
    ],
    ['name'],
    ['product.view', 'product.create', 'pos.create', 'pos.view', 'sell.create', 'sell.view', 'report.view']
);

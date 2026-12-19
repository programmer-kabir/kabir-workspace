<?php

declare(strict_types=1);

$authUser = AuthMiddleware::requireAuth('admin');

CatalogCrud::handleSimpleCrud(
    $authUser,
    'brand.manage',
    'brands',
    'brands',
    [
        'name'           => 'string',
        'description'    => 'string',
        'use_for_repair' => 'bool',
    ],
    ['name'],
    ['product.view', 'product.create', 'pos.create', 'pos.view', 'sell.create', 'sell.view', 'report.view']
);

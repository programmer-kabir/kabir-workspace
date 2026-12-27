<?php

declare(strict_types=1);

$authUser = AuthMiddleware::requireAuth('admin');

CatalogCrud::handleSimpleCrud(
    $authUser,
    'selling_price_group.view',
    'selling_price_groups',
    'price_groups',
    [
        'name'        => 'string',
        'description' => 'string',
        'is_active'   => 'bool',
    ],
    ['name'],
    ['product.view', 'product.create', 'pos.create', 'pos.view', 'sell.create', 'sell.view', 'customer.view'],
    ['product.create', 'product.update', 'product.delete', 'settings.manage']
);

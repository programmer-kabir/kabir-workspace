<?php

declare(strict_types=1);

$authUser = AuthMiddleware::requireAuth('admin');

CatalogCrud::handleSimpleCrud(
    $authUser,
    'unit.manage',
    'units',
    'units',
    [
        'actual_name'          => 'string',
        'short_name'           => 'string',
        'allow_decimal'        => 'bool',
        'base_unit_id'         => 'int_null',
        'base_unit_multiplier' => 'float_null',
    ],
    ['actual_name', 'short_name'],
    ['product.view', 'product.create', 'pos.create', 'sell.create', 'report.view']
);

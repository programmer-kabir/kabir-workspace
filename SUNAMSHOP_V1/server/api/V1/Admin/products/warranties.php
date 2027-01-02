<?php

declare(strict_types=1);

$authUser = AuthMiddleware::requireAuth('admin');

CatalogCrud::handleSimpleCrud(
    $authUser,
    'product.view',
    'warranties',
    'warranties',
    [
        'name'          => 'string',
        'description'   => 'string',
        'duration'      => 'int',
        'duration_type' => 'string',
    ],
    ['name'],
    [],
    ['product.create', 'product.update', 'product.delete', 'settings.manage']
);

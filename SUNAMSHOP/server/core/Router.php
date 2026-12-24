<?php

declare(strict_types=1);

/**
 * Dispatches /api/V1/Admin/<module>/<action>, /api/V1/User/<module>/<action>,
 * and Investor Portal routes (/api/csrf.php, /api/public/*, /api/investor/*, /api/documents/*).
 */
final class Router
{
    public static function dispatch(string $requestUri): void
    {
        $path = parse_url($requestUri, PHP_URL_PATH) ?: '/';
        $path = rawurldecode($path);

        // Support unified V1 Admin & User APIs
        if (preg_match('#/api/(V1/(?:Admin|User)/[a-zA-Z0-9_-]+(?:/[a-zA-Z0-9_-]+)?)(?:\.php)?$#', $path, $matches)) {
            $endpointRel = $matches[1] . '.php';
            $targetFile  = dirname(__DIR__) . '/api/' . $endpointRel;

            if (is_file($targetFile)) {
                require $targetFile;
                return;
            }

            Response::error("Endpoint not implemented yet: /api/{$matches[1]}", 404);
        }

        // Support app.sunamshop.com Investor Portal CSRF endpoint
        if (preg_match('#/api/csrf(?:\.php)?$#', $path)) {
            $targetFile = dirname(__DIR__) . '/api/V1/User/investor/csrf.php';
            if (is_file($targetFile)) {
                require $targetFile;
                return;
            }
        }

        // Support app.sunamshop.com Investor Portal endpoints (/api/public/*, /api/investor/*, /api/documents/*)
        if (preg_match('#/api/(public|investor|documents)/([a-zA-Z0-9_-]+)(?:\.php)?$#', $path, $matches)) {
            $targetFile = dirname(__DIR__) . '/api/V1/User/' . $matches[1] . '/' . $matches[2] . '.php';
            if (is_file($targetFile)) {
                require $targetFile;
                return;
            }

            InvestorService::jsonError("Endpoint not found: /api/{$matches[1]}/{$matches[2]}", 404);
        }

        if (preg_match('#/api/health$#', $path)) {
            Response::json([
                'status'  => 'ok',
                'service' => 'SunamShop ERP Unified PHP Server',
                'time'    => date('c'),
            ]);
        }

        Response::error('Route not found.', 404);
    }
}

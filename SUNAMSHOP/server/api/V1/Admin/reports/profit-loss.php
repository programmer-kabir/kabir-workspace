<?php

declare(strict_types=1);

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
    Response::error('Method not allowed.', 405);
}

$authUser   = AuthMiddleware::requireAuth('admin');
PermissionMiddleware::requirePermission($authUser, 'report.view');

$pdo        = Database::connection();
$businessId = (int) $authUser['business_id'];
$locationId = (int) ($_GET['location_id'] ?? 0);
$range      = ReportService::resolveDateRange($_GET['preset'] ?? null, $_GET['start_date'] ?? null, $_GET['end_date'] ?? null);
$sd         = $range['start'];
$ed         = $range['end'];

$locSql = $locationId > 0 ? ' AND t.location_id = :lid' : '';
$params = [':biz' => $businessId];
if ($locationId > 0) $params[':lid'] = $locationId;
$dateSql = ReportService::appendDateFilter('t.transaction_date', $sd, $ed, $params, 'dt');

$rcReady = RewardCreditService::tablesReady($pdo);
$rcDiscExpr = $rcReady ? ' + COALESCE(t.reward_credit_discount, 0)' : '';
$txStmt = $pdo->prepare(
    "SELECT
        COALESCE(SUM(CASE WHEN t.type='purchase' AND t.status='received' THEN t.total_before_tax ELSE 0 END), 0) AS total_purchase,
        COALESCE(SUM(CASE WHEN t.type='purchase' AND t.status='received' THEN (CASE WHEN t.discount_type='percentage' THEN t.total_before_tax * t.discount_amount / 100 ELSE t.discount_amount END) ELSE 0 END), 0) AS purchase_discount,
        COALESCE(SUM(CASE WHEN t.type='purchase_return' THEN t.total_before_tax ELSE 0 END), 0) AS purchase_return,
        COALESCE(SUM(CASE WHEN t.type='sell' AND t.status='final' THEN t.total_before_tax ELSE 0 END), 0) AS total_sell,
        COALESCE(SUM(CASE WHEN t.type='sell' AND t.status='final' THEN ((CASE WHEN t.discount_type='percentage' THEN t.total_before_tax * t.discount_amount / 100 ELSE t.discount_amount END){$rcDiscExpr}) ELSE 0 END), 0) AS sell_discount,
        COALESCE(SUM(CASE WHEN t.type='sell' AND t.status='final' THEN t.shipping_charges ELSE 0 END), 0) AS sell_shipping,
        COALESCE(SUM(CASE WHEN t.type='sell_return' THEN t.total_before_tax ELSE 0 END), 0) AS sell_return,
        COALESCE(SUM(CASE WHEN t.type='stock_adjustment' AND COALESCE(t.sub_type,'decrease')='decrease' THEN t.final_total ELSE 0 END), 0) AS stock_adjustment,
        COALESCE(SUM(CASE WHEN t.type='stock_adjustment' THEN t.total_amount_recovered ELSE 0 END), 0) AS total_recovered,
        COALESCE(SUM(CASE WHEN t.type='expense' THEN t.final_total ELSE 0 END), 0) AS total_expense
     FROM transactions t
     WHERE t.business_id = :biz {$locSql} {$dateSql}"
);
$txStmt->execute($params);
$s = $txStmt->fetch() ?: [];

$openingStock = ($sd !== null && $sd !== '')
    ? ReportService::openingStockEstimate($pdo, $businessId, $locationId, $sd)
    : 0.0;
$closingVal   = ReportService::stockValuationSummary($pdo, $businessId, $locationId);
$closingStock = $closingVal['by_purchase'];

$totPurchase = (float) ($s['total_purchase'] ?? 0);
$totPurRet   = (float) ($s['purchase_return'] ?? 0);
$totSell     = (float) ($s['total_sell'] ?? 0);
$totSellRet  = (float) ($s['sell_return'] ?? 0);
$totSellDisc = (float) ($s['sell_discount'] ?? 0);
$totPurDisc  = (float) ($s['purchase_discount'] ?? 0);
$totShip     = (float) ($s['sell_shipping'] ?? 0);
$totAdj      = (float) ($s['stock_adjustment'] ?? 0);
$totRec      = (float) ($s['total_recovered'] ?? 0);
$totExp      = (float) ($s['total_expense'] ?? 0);

$grossProfit = ($closingStock + $totSell + $totPurRet - $totSellDisc)
             - ($openingStock + $totPurchase + $totSellRet);
$netProfit   = $grossProfit + $totShip + $totRec - $totAdj - $totExp;

$cNameExpr = UserModel::nameExpr('cu');
// Profit tabs helper
$lineJoin = "FROM transaction_sell_lines tsl
             INNER JOIN transactions t ON t.id = tsl.transaction_id
             INNER JOIN products p ON p.id = tsl.product_id
             INNER JOIN variations v ON v.id = tsl.variation_id
             LEFT JOIN categories cat ON cat.id = p.category_id
             LEFT JOIN brands br ON br.id = p.brand_id
             LEFT JOIN business_locations bl ON bl.id = t.location_id
             LEFT JOIN contacts c ON c.id = t.contact_id
             LEFT JOIN users cu ON cu.id = c.user_id
             WHERE t.business_id = :biz AND t.type = 'sell' AND t.status = 'final' {$locSql} {$dateSql}";

$qtyExpr    = "COALESCE(SUM(tsl.quantity - tsl.quantity_returned), 0) AS qty_sold";
$sellExpr   = "COALESCE(SUM((tsl.quantity - tsl.quantity_returned) * tsl.unit_price), 0) AS total_sell";
$costExpr   = "COALESCE(SUM((tsl.quantity - tsl.quantity_returned) * v.default_purchase_price), 0) AS total_cost";
$profitExpr = "COALESCE(SUM((tsl.quantity - tsl.quantity_returned) * (tsl.unit_price - v.default_purchase_price)), 0) AS gross_profit";
$metricsSql = "{$qtyExpr}, {$sellExpr}, {$costExpr}, {$profitExpr}";

$runTab = function (string $select, string $groupBy, string $orderBy) use ($pdo, $lineJoin, $params): array {
    $q = $pdo->prepare("SELECT {$select} {$lineJoin} GROUP BY {$groupBy} ORDER BY {$orderBy} LIMIT 200");
    $q->execute($params);
    return $q->fetchAll();
};

$byProduct  = $runTab("p.id, p.name AS label, p.sku, {$metricsSql}", 'p.id, p.name, p.sku', 'gross_profit DESC');
$byCategory = $runTab("COALESCE(cat.name, 'Uncategorized') AS label, {$metricsSql}", 'cat.name', 'gross_profit DESC');
$byBrand    = $runTab("COALESCE(br.name, 'No Brand') AS label, {$metricsSql}", 'br.name', 'gross_profit DESC');
$byLocation = $runTab("bl.name AS label, {$metricsSql}", 'bl.id, bl.name', 'gross_profit DESC');
$byDate     = $runTab("DATE(t.transaction_date) AS label, {$metricsSql}", 'DATE(t.transaction_date)', 'label DESC');
$byCustomer = $runTab("c.id AS customer_id, COALESCE(NULLIF({$cNameExpr}, ''), 'Walk-In Customer') AS label, {$metricsSql}", "c.id, {$cNameExpr}", 'gross_profit DESC');
$byDay      = $runTab("DAYNAME(t.transaction_date) AS label, DAYOFWEEK(t.transaction_date) AS dow, {$metricsSql}", 'DAYOFWEEK(t.transaction_date), DAYNAME(t.transaction_date)', 'dow ASC');

$invStmt = $pdo->prepare(
    "SELECT t.id, t.invoice_no, t.transaction_date, t.final_total,
            c.id AS customer_id, COALESCE(NULLIF({$cNameExpr}, ''), 'Walk-In Customer') AS customer_name,
            {$metricsSql}
     {$lineJoin}
     GROUP BY t.id, t.invoice_no, t.transaction_date, t.final_total, c.id, {$cNameExpr}
     ORDER BY t.transaction_date DESC
     LIMIT 200"
);
$invStmt->execute($params);
$byInvoice = $invStmt->fetchAll();

Response::json([
    'summary' => [
        'opening_stock'           => $openingStock,
        'closing_stock'           => $closingStock,
        'total_purchase'          => $totPurchase,
        'total_purchase_discount' => $totPurDisc,
        'total_purchase_return'   => $totPurRet,
        'total_sell'              => $totSell,
        'total_sell_discount'     => $totSellDisc,
        'total_sell_return'       => $totSellRet,
        'total_sell_shipping'     => $totShip,
        'total_stock_adjustment'  => $totAdj,
        'total_recovered'         => $totRec,
        'total_expense'           => $totExp,
        'gross_profit'            => $grossProfit,
        'net_profit'              => $netProfit,
    ],
    'tabs' => [
        'by_product'  => $byProduct,
        'by_category' => $byCategory,
        'by_brand'    => $byBrand,
        'by_location' => $byLocation,
        'by_invoice'  => $byInvoice,
        'by_date'     => $byDate,
        'by_customer' => $byCustomer,
        'by_day'      => $byDay,
    ],
]);

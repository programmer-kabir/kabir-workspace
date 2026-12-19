<?php

declare(strict_types=1);

/**
 * Shared Dashboard & 19-Report SQL Helper Service.
 */
final class ReportService
{
    /**
     * Resolve 12 date-range presets (English keys or Bengali labels) into YYYY-MM-DD bounds.
     */
    public static function resolveDateRange(
        ?string $preset = null,
        ?string $startDate = null,
        ?string $endDate = null
    ): array {
        $sd = trim((string) $startDate);
        $ed = trim((string) $endDate);
        $p  = trim((string) $preset);

        if ($p === '' && ($sd !== '' || $ed !== '')) {
            return ['start' => $sd !== '' ? $sd : null, 'end' => $ed !== '' ? $ed : null];
        }

        $today = new DateTimeImmutable('now', new DateTimeZone('Asia/Dhaka'));
        $y     = (int) $today->format('Y');

        return match ($p) {
            'today', 'আজ' => [
                'start' => $today->format('Y-m-d'),
                'end'   => $today->format('Y-m-d'),
            ],
            'yesterday', 'গতকাল' => [
                'start' => $today->modify('-1 day')->format('Y-m-d'),
                'end'   => $today->modify('-1 day')->format('Y-m-d'),
            ],
            'last_7_days', 'গত ৭ দিন' => [
                'start' => $today->modify('-6 days')->format('Y-m-d'),
                'end'   => $today->format('Y-m-d'),
            ],
            'last_30_days', 'গত ৩০ দিন' => [
                'start' => $today->modify('-29 days')->format('Y-m-d'),
                'end'   => $today->format('Y-m-d'),
            ],
            'this_month', 'এই মাস' => [
                'start' => $today->format('Y-m-01'),
                'end'   => $today->format('Y-m-t'),
            ],
            'last_month', 'গত মাস' => [
                'start' => $today->modify('first day of last month')->format('Y-m-d'),
                'end'   => $today->modify('last day of last month')->format('Y-m-d'),
            ],
            'this_month_last_year', 'গত বছরের এই মাস' => [
                'start' => $today->modify('-1 year')->format('Y-m-01'),
                'end'   => $today->modify('-1 year')->format('Y-m-t'),
            ],
            'this_year', 'এই বছর' => [
                'start' => "{$y}-01-01",
                'end'   => "{$y}-12-31",
            ],
            'last_year', 'গত বছর' => [
                'start' => ($y - 1) . '-01-01',
                'end'   => ($y - 1) . '-12-31',
            ],
            'current_fy', 'চলতি অর্থবছর' => [
                'start' => $today->format('Y-01-01'),
                'end'   => $today->format('Y-12-31'),
            ],
            'last_fy', 'গত অর্থবছর' => [
                'start' => ($y - 1) . '-01-01',
                'end'   => ($y - 1) . '-12-31',
            ],
            default => [
                'start' => $sd !== '' ? $sd : null,
                'end'   => $ed !== '' ? $ed : null,
            ],
        };
    }

    public static function appendDateFilter(
        string $column,
        ?string $startDate,
        ?string $endDate,
        array &$params,
        string $prefix = 'dt'
    ): string {
        $sql = '';
        if ($startDate !== null && $startDate !== '') {
            $k = ":{$prefix}_s";
            $sql .= " AND DATE({$column}) >= {$k}";
            $params[$k] = $startDate;
        }
        if ($endDate !== null && $endDate !== '') {
            $k = ":{$prefix}_e";
            $sql .= " AND DATE({$column}) <= {$k}";
            $params[$k] = $endDate;
        }
        return $sql;
    }

    public static function stockValuationSummary(PDO $db, int $businessId, int $locationId = 0): array
    {
        $sql = 'SELECT
                    COALESCE(SUM(vld.qty_available * v.default_purchase_price), 0) AS by_purchase,
                    COALESCE(SUM(vld.qty_available * v.default_sell_price), 0) AS by_sale
                FROM variation_location_details vld
                INNER JOIN variations v ON v.id = vld.variation_id
                INNER JOIN products p ON p.id = v.product_id
                WHERE p.business_id = :biz AND p.enable_stock = 1';
        $params = [':biz' => $businessId];
        if ($locationId > 0) {
            $sql .= ' AND vld.location_id = :lid';
            $params[':lid'] = $locationId;
        }
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $row = $stmt->fetch() ?: ['by_purchase' => 0, 'by_sale' => 0];
        $byP = (float) $row['by_purchase'];
        $byS = (float) $row['by_sale'];

        return [
            'by_purchase'      => $byP,
            'by_sale'          => $byS,
            'potential_profit' => $byS - $byP,
        ];
    }

    /**
     * Compute stock value on hand right before $cutoffDate using recorded FIFO purchase/sell cost deltas.
     */
    public static function openingStockEstimate(PDO $db, int $businessId, int $locationId, string $cutoffDate): float
    {
        $sql = 'SELECT
                    COALESCE((
                        SELECT SUM(pl.quantity * pl.purchase_price)
                        FROM purchase_lines pl
                        INNER JOIN transactions t ON t.id = pl.transaction_id
                        WHERE t.business_id = :b1 AND t.type IN ("purchase","opening_stock") AND t.status = "received"
                          AND DATE(t.transaction_date) < :d1' . ($locationId > 0 ? ' AND t.location_id = :l1' : '') . '
                    ), 0)
                    - COALESCE((
                        SELECT SUM(tsl.quantity * v.default_purchase_price)
                        FROM transaction_sell_lines tsl
                        INNER JOIN transactions t2 ON t2.id = tsl.transaction_id
                        INNER JOIN variations v ON v.id = tsl.variation_id
                        WHERE t2.business_id = :b2 AND t2.type = "sell" AND t2.status = "final"
                          AND DATE(t2.transaction_date) < :d2' . ($locationId > 0 ? ' AND t2.location_id = :l2' : '') . '
                    ), 0)';
        $params = [
            ':b1' => $businessId, ':d1' => $cutoffDate,
            ':b2' => $businessId, ':d2' => $cutoffDate,
        ];
        if ($locationId > 0) {
            $params[':l1'] = $locationId;
            $params[':l2'] = $locationId;
        }
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        return max(0.0, (float) ($stmt->fetchColumn() ?: 0));
    }
}

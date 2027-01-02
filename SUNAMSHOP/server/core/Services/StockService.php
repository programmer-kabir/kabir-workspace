<?php

declare(strict_types=1);

/**
 * Atomic inventory, FIFO costing, reference numbering, and stock repair service.
 */
final class StockService
{
    public static function adjustLocationStock(
        PDO $db,
        int $productId,
        int $variationId,
        int $locationId,
        float $deltaQty,
        bool $preventNegative = false
    ): float {
        $stmt = $db->prepare(
            'SELECT id, qty_available
             FROM variation_location_details
             WHERE variation_id = :vid AND location_id = :lid
             LIMIT 1 FOR UPDATE'
        );
        $stmt->execute([':vid' => $variationId, ':lid' => $locationId]);
        $row = $stmt->fetch();

        $current = $row ? (float) $row['qty_available'] : 0.0;
        $next    = $current + $deltaQty;

        if ($preventNegative && $next < -0.0001) {
            throw new RuntimeException(
                "Insufficient stock for variation #{$variationId} at location #{$locationId} (available: {$current}, requested change: {$deltaQty})."
            );
        }

        if ($row) {
            $db->prepare('UPDATE variation_location_details SET qty_available = :qty WHERE id = :id')
               ->execute([':qty' => $next, ':id' => $row['id']]);
        } else {
            $db->prepare(
                'INSERT INTO variation_location_details (product_id, variation_id, location_id, qty_available)
                 VALUES (:pid, :vid, :lid, :qty)'
            )->execute([
                ':pid' => $productId,
                ':vid' => $variationId,
                ':lid' => $locationId,
                ':qty' => $next,
            ]);
        }

        return $next;
    }

    /**
     * Consume oldest purchase_lines in FIFO order.
     * $column can be 'quantity_sold', 'quantity_adjusted', or 'quantity_returned'.
     */
    public static function consumeFifoLines(
        PDO $db,
        int $businessId,
        int $locationId,
        int $variationId,
        float $qtyNeeded,
        string $column = 'quantity_sold'
    ): float {
        if (!in_array($column, ['quantity_sold', 'quantity_adjusted', 'quantity_returned'], true)) {
            throw new InvalidArgumentException("Invalid purchase_lines column: {$column}");
        }
        if ($qtyNeeded <= 0) {
            return 0.0;
        }

        $stmt = $db->prepare(
            'SELECT pl.id, pl.quantity, pl.quantity_sold, pl.quantity_adjusted, pl.quantity_returned, pl.purchase_price_inc_tax
             FROM purchase_lines pl
             INNER JOIN transactions t ON t.id = pl.transaction_id
             WHERE t.business_id = :biz
               AND t.location_id = :lid
               AND (
                    (t.type IN ("purchase", "opening_stock") AND t.status = "received")
                    OR (t.type = "stock_transfer" AND t.transfer_parent_id IS NOT NULL AND t.status = "completed")
               )
               AND pl.variation_id = :vid
             ORDER BY t.transaction_date ASC, pl.id ASC
             FOR UPDATE'
        );
        $stmt->execute([':biz' => $businessId, ':lid' => $locationId, ':vid' => $variationId]);

        $remainingToConsume = $qtyNeeded;
        $totalFifoCost      = 0.0;

        foreach ($stmt->fetchAll() as $line) {
            if ($remainingToConsume <= 0) {
                break;
            }
            $available = (float) $line['quantity']
                - (float) $line['quantity_sold']
                - (float) $line['quantity_adjusted']
                - (float) $line['quantity_returned'];

            if ($available <= 0) {
                continue;
            }

            $take = min($available, $remainingToConsume);
            $db->prepare("UPDATE purchase_lines SET {$column} = {$column} + :take WHERE id = :id")
               ->execute([':take' => $take, ':id' => $line['id']]);

            $totalFifoCost      += $take * (float) $line['purchase_price_inc_tax'];
            $remainingToConsume -= $take;
        }

        return $totalFifoCost;
    }

    /**
     * Release previously consumed FIFO quantities (e.g. when a final sale or return is reversed/edited).
     */
    public static function releaseFifoLines(
        PDO $db,
        int $businessId,
        int $locationId,
        int $variationId,
        float $qtyToRelease,
        string $column = 'quantity_sold'
    ): void {
        if (!in_array($column, ['quantity_sold', 'quantity_adjusted', 'quantity_returned'], true) || $qtyToRelease <= 0) {
            return;
        }

        $stmt = $db->prepare(
            "SELECT pl.id, pl.{$column} AS consumed
             FROM purchase_lines pl
             INNER JOIN transactions t ON t.id = pl.transaction_id
             WHERE t.business_id = :biz AND t.location_id = :lid AND pl.variation_id = :vid AND pl.{$column} > 0
             ORDER BY t.transaction_date DESC, pl.id DESC
             FOR UPDATE"
        );
        $stmt->execute([':biz' => $businessId, ':lid' => $locationId, ':vid' => $variationId]);

        $rem = $qtyToRelease;
        foreach ($stmt->fetchAll() as $line) {
            if ($rem <= 0) {
                break;
            }
            $consumed = (float) $line['consumed'];
            $giveBack = min($consumed, $rem);
            if ($giveBack > 0) {
                $db->prepare("UPDATE purchase_lines SET {$column} = GREATEST(0, {$column} - :gb) WHERE id = :id")
                   ->execute([':gb' => $giveBack, ':id' => $line['id']]);
                $rem -= $giveBack;
            }
        }
    }

    public static function nextReference(
        PDO $db,
        int $businessId,
        string $prefixKey,
        string $fallbackPrefix
    ): string {
        $prefStmt = $db->prepare(
            'SELECT settings_json FROM business_settings WHERE business_id = :biz AND setting_group = "prefixes" LIMIT 1'
        );
        $prefStmt->execute([':biz' => $businessId]);
        $json = $prefStmt->fetchColumn();
        $prefixes = is_string($json) ? (json_decode($json, true) ?? []) : [];
        $prefix = trim((string) ($prefixes[$prefixKey] ?? $fallbackPrefix));
        if ($prefix === '') {
            $prefix = $fallbackPrefix;
        }

        $year = date('Y');
        $base = $prefix . '-' . $year . '-';
        $like = $base . '%';
        $prefixLen = strlen($base) + 1;

        $cntStmt = $db->prepare('SELECT COUNT(*) FROM transactions WHERE business_id = :biz');
        $cntStmt->execute([':biz' => $businessId]);
        $nextSeq = ((int) $cntStmt->fetchColumn()) + 1;

        // Guarantee uniqueness across transactions (ref_no) & transaction_payments (payment_ref_no)
        $maxSeq = 0;
        if (in_array($prefixKey, ['sell_payment', 'purchase_payment', 'expense_payment', 'payment'], true)) {
            $mStmt = $db->prepare(
                'SELECT COALESCE(MAX(CAST(SUBSTRING(payment_ref_no, :pos) AS UNSIGNED)), 0)
                 FROM transaction_payments
                 WHERE business_id = :biz AND payment_ref_no LIKE :lk'
            );
            $mStmt->execute([':pos' => $prefixLen, ':biz' => $businessId, ':lk' => $like]);
            $maxSeq = max($maxSeq, (int) $mStmt->fetchColumn());
        } else {
            $mStmt = $db->prepare(
                'SELECT COALESCE(MAX(CAST(SUBSTRING(ref_no, :pos) AS UNSIGNED)), 0)
                 FROM transactions
                 WHERE business_id = :biz AND ref_no LIKE :lk'
            );
            $mStmt->execute([':pos' => $prefixLen, ':biz' => $businessId, ':lk' => $like]);
            $maxSeq = max($maxSeq, (int) $mStmt->fetchColumn());
        }

        $seq = max($nextSeq, $maxSeq + 1);
        return $base . str_pad((string) $seq, 4, '0', STR_PAD_LEFT);
    }

    /**
     * Recompute variation_location_details.qty_available from transaction lines.
     */
    public static function recalculateStockForBusiness(PDO $db, int $businessId): array
    {
        $sql = '
            SELECT v.product_id, v.id AS variation_id, bl.id AS location_id,
              COALESCE((
                SELECT SUM(pl.quantity)
                FROM purchase_lines pl
                INNER JOIN transactions t ON t.id = pl.transaction_id
                WHERE t.business_id = :b1 AND t.location_id = bl.id AND pl.variation_id = v.id
                  AND t.type IN ("purchase", "opening_stock") AND t.status = "received"
              ), 0)
              - COALESCE((
                SELECT SUM(pl2.quantity)
                FROM purchase_lines pl2
                INNER JOIN transactions t2 ON t2.id = pl2.transaction_id
                WHERE t2.business_id = :b2 AND t2.location_id = bl.id AND pl2.variation_id = v.id
                  AND t2.type = "purchase_return"
              ), 0)
              - COALESCE((
                SELECT SUM(tsl.quantity - tsl.quantity_returned)
                FROM transaction_sell_lines tsl
                INNER JOIN transactions t3 ON t3.id = tsl.transaction_id
                INNER JOIN products p3 ON p3.id = tsl.product_id
                WHERE t3.business_id = :b3 AND t3.location_id = bl.id AND tsl.variation_id = v.id
                  AND t3.type = "sell" AND t3.status = "final"
                  AND NOT (p3.type = "combo" AND EXISTS (
                      SELECT 1 FROM combo_product_items ci0
                      WHERE ci0.business_id = :b3x AND ci0.product_id = p3.id
                  ))
              ), 0)
              - COALESCE((
                SELECT SUM((tslc.quantity - tslc.quantity_returned) * GREATEST(0.0001, ci.quantity))
                FROM combo_product_items ci
                INNER JOIN transaction_sell_lines tslc ON tslc.product_id = ci.product_id
                INNER JOIN transactions tc ON tc.id = tslc.transaction_id
                WHERE ci.business_id = :b3c AND tc.business_id = :b3c2 AND tc.location_id = bl.id
                  AND ci.component_variation_id = v.id
                  AND tc.type = "sell" AND tc.status = "final"
              ), 0)
              + COALESCE((
                SELECT SUM(CASE WHEN t4.sub_type = "increase" THEN sal.quantity ELSE -sal.quantity END)
                FROM stock_adjustment_lines sal
                INNER JOIN transactions t4 ON t4.id = sal.transaction_id
                WHERE t4.business_id = :b4 AND t4.location_id = bl.id AND sal.variation_id = v.id
                  AND t4.type = "stock_adjustment"
              ), 0)
              + COALESCE((
                SELECT SUM(CASE WHEN t5.transfer_parent_id IS NOT NULL THEN pl5.quantity ELSE -pl5.quantity END)
                FROM purchase_lines pl5
                INNER JOIN transactions t5 ON t5.id = pl5.transaction_id
                WHERE t5.business_id = :b5 AND t5.location_id = bl.id AND pl5.variation_id = v.id
                  AND t5.type = "stock_transfer" AND t5.status = "completed"
              ), 0) AS expected_qty
            FROM variations v
            INNER JOIN products p ON p.id = v.product_id
            CROSS JOIN business_locations bl
            WHERE p.business_id = :b6 AND bl.business_id = :b7 AND p.enable_stock = 1
        ';

        $stmt = $db->prepare($sql);
        $stmt->execute([
            ':b1' => $businessId, ':b2' => $businessId, ':b3' => $businessId,
            ':b3x' => $businessId, ':b3c' => $businessId, ':b3c2' => $businessId,
            ':b4' => $businessId, ':b5' => $businessId, ':b6' => $businessId, ':b7' => $businessId,
        ]);

        $repaired = 0;
        $checked  = 0;

        foreach ($stmt->fetchAll() as $row) {
            $checked++;
            $expected = (float) $row['expected_qty'];

            $curStmt = $db->prepare(
                'SELECT id, qty_available FROM variation_location_details WHERE variation_id = :vid AND location_id = :lid LIMIT 1'
            );
            $curStmt->execute([':vid' => $row['variation_id'], ':lid' => $row['location_id']]);
            $cur = $curStmt->fetch();

            if ($cur) {
                if (abs((float) $cur['qty_available'] - $expected) > 0.0001) {
                    $db->prepare('UPDATE variation_location_details SET qty_available = :q WHERE id = :id')
                       ->execute([':q' => $expected, ':id' => $cur['id']]);
                    $repaired++;
                }
            } elseif (abs($expected) > 0.0001) {
                $db->prepare(
                    'INSERT INTO variation_location_details (product_id, variation_id, location_id, qty_available)
                     VALUES (:pid, :vid, :lid, :q)'
                )->execute([
                    ':pid' => $row['product_id'],
                    ':vid' => $row['variation_id'],
                    ':lid' => $row['location_id'],
                    ':q'   => $expected,
                ]);
                $repaired++;
            }
        }

        return ['checked' => $checked, 'repaired' => $repaired];
    }
}

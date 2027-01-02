<?php

declare(strict_types=1);

/**
 * Shared CSV template download and upload parser helper.
 */
final class CsvHelper
{
    public static function sendCsvDownload(string $filename, array $headers, array $rows = []): never
    {
        header('Content-Type: text/csv; charset=utf-8');
        header('Content-Disposition: attachment; filename="' . $filename . '"');
        $out = fopen('php://output', 'w');
        fwrite($out, "\xEF\xBB\xBF");
        fputcsv($out, $headers);
        foreach ($rows as $row) {
            fputcsv($out, $row);
        }
        fclose($out);
        exit;
    }

    public static function parseUploadedRows(): array
    {
        $input = Response::requestJson();
        if (!empty($input['rows']) && is_array($input['rows'])) {
            return $input['rows'];
        }

        if (empty($_FILES['file']['tmp_name'])) {
            Response::error('CSV file is required.', 422);
        }

        $handle = fopen($_FILES['file']['tmp_name'], 'r');
        if (!$handle) {
            Response::error('Unable to read uploaded file.', 422);
        }

        $headers = fgetcsv($handle);
        if (!$headers) {
            fclose($handle);
            Response::error('CSV file is empty.', 422);
        }

        $headers = array_map(function ($h) {
            $clean = preg_replace('/^\xEF\xBB\xBF/', '', (string) $h);
            return strtolower(trim($clean));
        }, $headers);

        $rows = [];
        while (($line = fgetcsv($handle)) !== false) {
            if (count(array_filter($line, fn($v) => trim((string) $v) !== '')) === 0) {
                continue;
            }
            $assoc = [];
            foreach ($headers as $idx => $key) {
                $assoc[$key] = trim((string) ($line[$idx] ?? ''));
            }
            $rows[] = $assoc;
        }
        fclose($handle);

        return $rows;
    }
}

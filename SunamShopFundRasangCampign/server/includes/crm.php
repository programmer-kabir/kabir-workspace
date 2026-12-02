<?php
declare(strict_types=1);

require_once __DIR__ . '/security.php';

/**
 * Verifies that the logged-in admin can read/manage CRM notes & callbacks
 * for the given investor record.
 *
 * Rule: Super Admin can manage all leads (website + team). Normal Admin can
 * manage ONLY leads they added (`added_by_admin_id === $admin['id']`).
 */
function require_investor_crm_access(PDO $pdo, array $admin, int $investorId): array
{
    if ($investorId <= 0) {
        json_error('Invalid investor ID.', 422);
    }

    $stmt = $pdo->prepare('SELECT * FROM investors WHERE id = :id LIMIT 1');
    $stmt->execute([':id' => $investorId]);
    $investor = $stmt->fetch();

    if (!$investor) {
        json_error('ইনভেস্টর/লিড পাওয়া যায়নি।', 404);
    }

    if (($admin['role'] ?? '') !== 'super_admin') {
        $ownerId = (int) ($investor['added_by_admin_id'] ?? 0);
        if ($ownerId <= 0 || $ownerId !== (int) $admin['id']) {
            json_error('আপনি শুধুমাত্র আপনার নিজের আনা লিডের নোট ও কল-ব্যাক পরিচালনা করতে পারবেন।', 403);
        }
    }

    return $investor;
}

/**
 * Normalizes a datetime string from UI/API into 'Y-m-d H:i:s' (Asia/Dhaka).
 */
function normalize_callback_datetime(string $raw): ?string
{
    $clean = trim($raw);
    if ($clean === '') {
        return null;
    }

    $tz = new DateTimeZone('Asia/Dhaka');
    $formats = ['Y-m-d\TH:i:s', 'Y-m-d\TH:i', 'Y-m-d H:i:s', 'Y-m-d H:i'];
    foreach ($formats as $fmt) {
        $dt = DateTimeImmutable::createFromFormat($fmt, $clean, $tz);
        if ($dt instanceof DateTimeImmutable) {
            $errors = DateTimeImmutable::getLastErrors();
            if (($errors['warning_count'] ?? 0) === 0 && ($errors['error_count'] ?? 0) === 0) {
                return $dt->format('Y-m-d H:i:s');
            }
        }
    }

    return null;
}

/**
 * Inserts an append-only CRM note/call/callback log and updates investor summary cache.
 */
function insert_investor_note(
    PDO $pdo,
    int $investorId,
    ?int $adminId,
    string $noteType,
    string $callOutcome,
    string $noteText,
    ?string $callbackAt = null,
    bool $updateContactedAt = true
): int {
    $allowedTypes = ['note', 'call', 'face_to_face', 'callback'];
    if (!in_array($noteType, $allowedTypes, true)) {
        $noteType = 'note';
    }

    $allowedOutcomes = ['none', 'interested', 'busy', 'no_answer', 'will_pay', 'not_interested'];
    if (!in_array($callOutcome, $allowedOutcomes, true)) {
        $callOutcome = 'none';
    }

    $cleanText = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', trim($noteText)) ?? '';
    if ($cleanText === '') {
        throw new InvalidArgumentException('নোটের বিবরণ খালি রাখা যাবে না।');
    }
    if (mb_strlen($cleanText) > 2000) {
        $cleanText = mb_substr($cleanText, 0, 2000);
    }

    $ins = $pdo->prepare(
        'INSERT INTO investor_notes (investor_id, admin_id, note_type, call_outcome, note_text, callback_at)
         VALUES (:investor_id, :admin_id, :note_type, :call_outcome, :note_text, :callback_at)'
    );
    $ins->execute([
        ':investor_id'  => $investorId,
        ':admin_id'     => $adminId,
        ':note_type'    => $noteType,
        ':call_outcome' => $callOutcome,
        ':note_text'    => $cleanText,
        ':callback_at'  => $callbackAt,
    ]);
    $noteId = (int) $pdo->lastInsertId();

    $singleLine = trim(preg_replace('/\s+/u', ' ', $cleanText) ?? $cleanText);
    $preview = mb_strimwidth($singleLine, 0, 220, '...');

    $sql = $updateContactedAt
        ? 'UPDATE investors
           SET notes_count = notes_count + 1,
               last_note_preview = :preview,
               last_contacted_at = NOW()
           WHERE id = :id'
        : 'UPDATE investors
           SET notes_count = notes_count + 1,
               last_note_preview = :preview
           WHERE id = :id';

    $upd = $pdo->prepare($sql);
    $upd->execute([
        ':preview' => $preview,
        ':id'      => $investorId,
    ]);

    return $noteId;
}

/**
 * Closes any open scheduled callback once an investor is resolved (approved/rejected).
 */
function complete_pending_callbacks_on_resolution(PDO $pdo, int $investorId): void
{
    $stmt = $pdo->prepare(
        "UPDATE investors
         SET callback_status = 'done'
         WHERE id = :id AND callback_status = 'scheduled'"
    );
    $stmt->execute([':id' => $investorId]);
}

/**
 * Resolves a report/filter date range strictly in Asia/Dhaka using half-open [start, end_excl) bounds.
 */
function resolve_crm_date_range(string $preset, ?string $rawFrom = null, ?string $rawTo = null): array
{
    $tz = new DateTimeZone('Asia/Dhaka');
    $today = new DateTimeImmutable('today', $tz);
    $preset = strtolower(trim($preset));

    $fromDt = $today;
    $toDt = $today;

    switch ($preset) {
        case 'today':
            $fromDt = $today;
            $toDt = $today;
            break;
        case '7d':
            $fromDt = $today->modify('-6 days');
            $toDt = $today;
            break;
        case '30d':
            $fromDt = $today->modify('-29 days');
            $toDt = $today;
            break;
        case 'month':
            $fromDt = $today->modify('first day of this month');
            $toDt = $today;
            break;
        case 'custom':
            $pFrom = DateTimeImmutable::createFromFormat('Y-m-d', trim((string) $rawFrom), $tz);
            $pTo = DateTimeImmutable::createFromFormat('Y-m-d', trim((string) $rawTo), $tz);
            if ($pFrom instanceof DateTimeImmutable && $pTo instanceof DateTimeImmutable) {
                if ($pFrom > $pTo) {
                    [$pFrom, $pTo] = [$pTo, $pFrom];
                }
                // Cap custom timeline expansion to 90 days max
                if ($pFrom->diff($pTo)->days > 90) {
                    $pFrom = $pTo->modify('-89 days');
                }
                $fromDt = $pFrom;
                $toDt = $pTo;
            } else {
                $preset = '7d';
                $fromDt = $today->modify('-6 days');
                $toDt = $today;
            }
            break;
        default:
            $preset = '7d';
            $fromDt = $today->modify('-6 days');
            $toDt = $today;
            break;
    }

    $days = [];
    $cursor = $fromDt;
    while ($cursor <= $toDt) {
        $days[] = $cursor->format('Y-m-d');
        $cursor = $cursor->modify('+1 day');
    }

    return [
        'preset'      => $preset,
        'from'        => $fromDt->format('Y-m-d'),
        'to'          => $toDt->format('Y-m-d'),
        'start_dt'    => $fromDt->format('Y-m-d 00:00:00'),
        'end_dt_excl' => $toDt->modify('+1 day')->format('Y-m-d 00:00:00'),
        'today_start' => $today->format('Y-m-d 00:00:00'),
        'today_end'   => $today->modify('+1 day')->format('Y-m-d 00:00:00'),
        'days'        => $days,
    ];
}

/**
 * Returns global default base daily lead target from settings (defaults to 10).
 */
function get_global_daily_lead_target(PDO $pdo): int
{
    $val = (int) ($pdo->query('SELECT daily_lead_target FROM settings WHERE id = 1 LIMIT 1')->fetchColumn() ?: 10);
    return $val > 0 ? $val : 10;
}

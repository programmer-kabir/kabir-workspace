<?php
// server/api/reviewer/get_team_attendance_report.php
// Read-Only Team Attendance, Breaks, Leave & Productivity Master Report for a Team Leader.
// Strictly uses SELECT queries; never modifies attendance, salary, or Mango Break Bank balances.

require_once __DIR__ . '/../../config/cors.php';
require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/team_lead_guard.php';

$rawInput = @file_get_contents('php://input');
$parsedBody = $rawInput ? @json_decode($rawInput) : null;

$database = new Database();
$db = $database->getConnection();
date_default_timezone_set('Asia/Dhaka');

$leader = requireTeamLeadAuth($db, $parsedBody);
$leaderId = (int)$leader['id'];
if ($leader['is_admin_or_dev'] && !empty($_GET['reviewer_user_id'])) {
    $leaderId = (int)$_GET['reviewer_user_id'];
}

$today = date('Y-m-d');
$nowTime = date('H:i:s');

$selectedDate = isset($_GET['date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['date'])
    ? $_GET['date']
    : $today;

$defaultStart = date('Y-m-01');
$startDate = isset($_GET['start_date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['start_date'])
    ? $_GET['start_date']
    : $defaultStart;
$endDate = isset($_GET['end_date']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $_GET['end_date'])
    ? $_GET['end_date']
    : $today;

if ($startDate > $endDate) {
    $tmp = $startDate;
    $startDate = $endDate;
    $endDate = $tmp;
}

try {
    // 1. Fetch team members managed by this Team Leader
    $teamStmt = $db->prepare(
        "SELECT
            u.id AS user_id,
            u.name,
            u.email,
            u.profile_picture,
            e.id AS employee_id,
            e.employee_code,
            e.designation,
            e.employment_type,
            e.employment_status,
            e.joining_date,
            e.shift_start,
            e.shift_end,
            e.shift_hours,
            e.allocated_break_minutes,
            e.has_tiffin_break,
            d.name AS department_name
         FROM employees e
         INNER JOIN users u ON e.user_id = u.id
         LEFT JOIN departments d ON e.department_id = d.id
         WHERE e.reporting_manager_id = :leader_id
           AND u.status = 'active'
         ORDER BY u.name ASC"
    );
    $teamStmt->execute([':leader_id' => $leaderId]);
    $teamMembers = $teamStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

    if (empty($teamMembers)) {
        echo json_encode([
            'status' => 'success',
            'date' => $selectedDate,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'live_summary' => ['total' => 0, 'present' => 0, 'late' => 0, 'on_break' => 0, 'on_leave' => 0, 'absent' => 0, 'holiday' => 0],
            'live_roster' => [],
            'leaves_history' => [],
            'breaks_history' => [],
            'team_report' => []
        ]);
        exit;
    }

    $userIds = array_map(fn($m) => (int)$m['user_id'], $teamMembers);
    $employeeIds = array_map(fn($m) => (int)$m['employee_id'], $teamMembers);
    $uIn = implode(',', array_fill(0, count($userIds), '?'));
    $eIn = implode(',', array_fill(0, count($employeeIds), '?'));

    // 2. Holidays set across selected range & selectedDate
    $holidaysMap = [];
    try {
        $minHDate = min($startDate, $selectedDate);
        $maxHDate = max($endDate, $selectedDate);
        $hStmt = $db->prepare("SELECT date, title, closure_type FROM holidays WHERE date BETWEEN ? AND ?");
        $hStmt->execute([$minHDate, $maxHDate]);
        foreach ($hStmt->fetchAll(PDO::FETCH_ASSOC) as $h) {
            $holidaysMap[$h['date']] = $h;
        }
    } catch (Throwable $e) {}

    // 3. Attendance records for selectedDate + range
    $attSelectedMap = [];
    $attRangeMap = []; // [user_id][date] => row
    try {
        $attSelStmt = $db->prepare(
            "SELECT user_id, date, check_in, check_out, status
             FROM attendance
             WHERE date = ? AND user_id IN ($uIn)"
        );
        $attSelStmt->execute(array_merge([$selectedDate], $userIds));
        foreach ($attSelStmt->fetchAll(PDO::FETCH_ASSOC) as $a) {
            $attSelectedMap[(int)$a['user_id']] = $a;
        }
    } catch (Throwable $e) {}

    try {
        $attRngStmt = $db->prepare(
            "SELECT user_id, date, check_in, check_out, status
             FROM attendance
             WHERE date BETWEEN ? AND ? AND user_id IN ($uIn)"
        );
        $attRngStmt->execute(array_merge([$startDate, $endDate], $userIds));
        foreach ($attRngStmt->fetchAll(PDO::FETCH_ASSOC) as $a) {
            $attRangeMap[(int)$a['user_id']][$a['date']] = $a;
        }
    } catch (Throwable $e) {}

    // 4. Breaks on selectedDate + range (separate Regular vs Mango Full Day / OT)
    $selectedBreaksByUser = [];
    $activeBreakByUser = [];
    $breaksHistory = [];
    $rangeBreakStatsByUser = []; // [user_id] => ['regular_mins'=>0, 'regular_count'=>0, 'mango_ot_mins'=>0, 'mango_full_days'=>0]

    $mangoTypes = ['Mango Full Day', 'Mango Break', 'Mango Overtime'];

    try {
        $brkSelStmt = $db->prepare(
            "SELECT user_id, break_type, start_time, end_time, duration_minutes, estimated_minutes, status, reason, purpose
             FROM user_breaks
             WHERE date = ? AND user_id IN ($uIn)
             ORDER BY id DESC"
        );
        $brkSelStmt->execute(array_merge([$selectedDate], $userIds));
        foreach ($brkSelStmt->fetchAll(PDO::FETCH_ASSOC) as $b) {
            $uid = (int)$b['user_id'];
            $stLower = strtolower((string)($b['status'] ?? ''));
            if ($stLower === 'active' && !isset($activeBreakByUser[$uid])) {
                $activeBreakByUser[$uid] = $b;
            }
            if ($stLower === 'completed') {
                if (!isset($selectedBreaksByUser[$uid])) {
                    $selectedBreaksByUser[$uid] = ['regular_mins' => 0, 'mango_mins' => 0, 'count' => 0];
                }
                if (in_array($b['break_type'], $mangoTypes, true)) {
                    $selectedBreaksByUser[$uid]['mango_mins'] += (int)$b['duration_minutes'];
                } else {
                    $selectedBreaksByUser[$uid]['regular_mins'] += (int)$b['duration_minutes'];
                    $selectedBreaksByUser[$uid]['count']++;
                }
            }
        }
    } catch (Throwable $e) {}

    try {
        $brkRngStmt = $db->prepare(
            "SELECT ub.*, u.name AS staff_name, u.profile_picture AS staff_avatar, e.designation
             FROM user_breaks ub
             INNER JOIN users u ON ub.user_id = u.id
             LEFT JOIN employees e ON u.id = e.user_id
             WHERE ub.date BETWEEN ? AND ? AND ub.user_id IN ($uIn)
             ORDER BY ub.date DESC, ub.id DESC
             LIMIT 300"
        );
        $brkRngStmt->execute(array_merge([$startDate, $endDate], $userIds));
        $breaksHistory = $brkRngStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        foreach ($breaksHistory as $bh) {
            $uid = (int)$bh['user_id'];
            if (!isset($rangeBreakStatsByUser[$uid])) {
                $rangeBreakStatsByUser[$uid] = [
                    'regular_mins' => 0,
                    'regular_count' => 0,
                    'mango_ot_mins' => 0,
                    'mango_full_days' => 0
                ];
            }
            if (strtolower((string)($bh['status'] ?? '')) === 'completed') {
                if ($bh['break_type'] === 'Mango Full Day') {
                    $rangeBreakStatsByUser[$uid]['mango_full_days']++;
                } elseif (in_array($bh['break_type'], ['Mango Break', 'Mango Overtime'], true)) {
                    $rangeBreakStatsByUser[$uid]['mango_ot_mins'] += (int)$bh['duration_minutes'];
                } else {
                    $rangeBreakStatsByUser[$uid]['regular_mins'] += (int)$bh['duration_minutes'];
                    $rangeBreakStatsByUser[$uid]['regular_count']++;
                }
            }
        }
    } catch (Throwable $e) {}

    // 5. Leave requests (recent + upcoming + overlapping selected/range dates)
    $leavesHistory = [];
    $approvedLeavesByUser = []; // [user_id] => list of leave rows
    try {
        $lvStmt = $db->prepare(
            "SELECT lr.*, u.name AS staff_name, u.profile_picture AS staff_avatar, e.designation
             FROM leave_requests lr
             INNER JOIN users u ON lr.user_id = u.id
             LEFT JOIN employees e ON u.id = e.user_id
             WHERE lr.user_id IN ($uIn)
             ORDER BY lr.start_date DESC, lr.id DESC
             LIMIT 200"
        );
        $lvStmt->execute($userIds);
        $leavesHistory = $lvStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        foreach ($leavesHistory as $lv) {
            if (strtolower((string)($lv['status'] ?? '')) === 'approved') {
                $approvedLeavesByUser[(int)$lv['user_id']][] = $lv;
            }
        }
    } catch (Throwable $e) {}

    // Helper: check if date falls inside any approved leave for a user
    $findApprovedLeaveOnDate = function ($uid, $d) use ($approvedLeavesByUser) {
        foreach (($approvedLeavesByUser[$uid] ?? []) as $lv) {
            if (!empty($lv['start_date']) && !empty($lv['end_date']) && $d >= $lv['start_date'] && $d <= $lv['end_date']) {
                return $lv;
            }
        }
        return null;
    };

    // 6. Task & Marketplace stats per team member in date range
    $taskStatsByUser = [];
    $mkStatsByUser = [];

    try {
        $tStmt = $db->prepare(
            "SELECT
                e.user_id,
                t.id,
                t.status
             FROM tasks t
             INNER JOIN employees e ON t.assigned_to = e.id
             WHERE t.assigned_to IN ($eIn)
               AND COALESCE(DATE(t.assign_date), DATE(t.created_at)) BETWEEN ? AND ?"
        );
        $tStmt->execute(array_merge($employeeIds, [$startDate, $endDate]));
        $taskRowsForReport = $tStmt->fetchAll(PDO::FETCH_ASSOC) ?: [];

        $ratingsByTaskId = [];
        if (!empty($taskRowsForReport)) {
            try {
                $rIds = array_map(fn($x) => (int)$x['id'], $taskRowsForReport);
                $rIn = implode(',', array_fill(0, count($rIds), '?'));
                $rStmt = $db->prepare("SELECT task_id, rating FROM task_reviews WHERE task_id IN ($rIn)");
                $rStmt->execute($rIds);
                foreach ($rStmt->fetchAll(PDO::FETCH_ASSOC) as $rv) {
                    $ratingsByTaskId[(int)$rv['task_id']] = (int)$rv['rating'];
                }
            } catch (Throwable $e) {}
        }

        foreach ($taskRowsForReport as $trRow) {
            $uid = (int)$trRow['user_id'];
            $tid = (int)$trRow['id'];
            $trRating = $ratingsByTaskId[$tid] ?? 0;
            if (!isset($taskStatsByUser[$uid])) {
                $taskStatsByUser[$uid] = [
                    'total' => 0, 'completed' => 0, 'rejected' => 0,
                    'in_review' => 0, 'active' => 0, 'rating_sum' => 0, 'rating_count' => 0
                ];
            }
            $taskStatsByUser[$uid]['total']++;
            switch ($trRow['status']) {
                case 'Completed':
                    $taskStatsByUser[$uid]['completed']++;
                    break;
                case 'Rejected':
                    $taskStatsByUser[$uid]['rejected']++;
                    break;
                case 'In Review':
                    $taskStatsByUser[$uid]['in_review']++;
                    break;
                case 'To-Do':
                case 'In Progress':
                    $taskStatsByUser[$uid]['active']++;
                    break;
            }
            if ($trRating > 0) {
                $taskStatsByUser[$uid]['rating_sum'] += $trRating;
                $taskStatsByUser[$uid]['rating_count']++;
            }
        }
    } catch (Throwable $e) {}

    try {
        $mkStmt = $db->prepare(
            "SELECT tms.user_id, tms.status
             FROM task_marketplace_submissions tms
             WHERE tms.user_id IN ($uIn)
               AND COALESCE(tms.submitted_date, DATE(tms.created_at)) BETWEEN ? AND ?"
        );
        $mkStmt->execute(array_merge($userIds, [$startDate, $endDate]));
        foreach ($mkStmt->fetchAll(PDO::FETCH_ASSOC) as $mRow) {
            $uid = (int)$mRow['user_id'];
            if (!isset($mkStatsByUser[$uid])) {
                $mkStatsByUser[$uid] = ['total' => 0, 'approved' => 0, 'pending' => 0, 'rejected' => 0];
            }
            $mkStatsByUser[$uid]['total']++;
            $st = strtolower((string)$mRow['status']);
            if (isset($mkStatsByUser[$uid][$st])) {
                $mkStatsByUser[$uid][$st]++;
            }
        }
    } catch (Throwable $e) {}

    // 7. Build Live Roster for selectedDate
    $liveSummary = ['total' => count($teamMembers), 'present' => 0, 'late' => 0, 'on_break' => 0, 'on_leave' => 0, 'absent' => 0, 'holiday' => 0];
    $liveRoster = [];
    $isSelectedHoliday = isset($holidaysMap[$selectedDate]) || ((int)date('N', strtotime($selectedDate)) === 5);
    $holidayTitle = isset($holidaysMap[$selectedDate]) ? $holidaysMap[$selectedDate]['title'] : (((int)date('N', strtotime($selectedDate)) === 5) ? 'Friday Weekly Off' : null);

    foreach ($teamMembers as $m) {
        $uid = (int)$m['user_id'];
        $att = $attSelectedMap[$uid] ?? null;
        $actBrk = $activeBreakByUser[$uid] ?? null;
        $selBrk = $selectedBreaksByUser[$uid] ?? ['regular_mins' => 0, 'mango_mins' => 0, 'count' => 0];
        $apLeave = $findApprovedLeaveOnDate($uid, $selectedDate);

        $workMinutes = null;
        if ($att && !empty($att['check_in']) && !empty($att['check_out'])) {
            $inTs = strtotime((strpos($att['check_in'], ' ') !== false) ? $att['check_in'] : ($selectedDate . ' ' . $att['check_in']));
            $outTs = strtotime((strpos($att['check_out'], ' ') !== false) ? $att['check_out'] : ($selectedDate . ' ' . $att['check_out']));
            if ($outTs > $inTs) {
                $workMinutes = (int)round(($outTs - $inTs) / 60);
            }
        }

        $statusKey = 'not_started';
        $statusLabel = 'Not Checked In Yet';

        if ($actBrk) {
            $statusKey = 'on_break';
            $statusLabel = 'On Break (' . $actBrk['break_type'] . ')';
            $liveSummary['on_break']++;
            $liveSummary['present']++;
        } elseif ($att && $att['status'] === 'Student Leave' && !empty($att['check_in'])) {
            $statusKey = 'student_leave_ot';
            $statusLabel = 'Student Leave (Present OT)';
            $liveSummary['present']++;
        } elseif ($att && !empty($att['check_in'])) {
            if ($att['status'] === 'Late') {
                $statusKey = 'late';
                $statusLabel = !empty($att['check_out']) ? 'Late (Checked Out)' : 'Late (Working)';
                $liveSummary['late']++;
            } else {
                $statusKey = 'present';
                $statusLabel = !empty($att['check_out']) ? 'Checked Out' : 'Present (Working)';
                $liveSummary['present']++;
            }
        } elseif ($apLeave || ($att && in_array($att['status'], ['Leave', 'Student Leave'], true))) {
            $statusKey = 'on_leave';
            $leaveType = $apLeave['type'] ?? ($att['status'] === 'Student Leave' ? 'Student Academic Leave' : 'Approved Leave');
            $statusLabel = $leaveType;
            $liveSummary['on_leave']++;
        } elseif ($isSelectedHoliday) {
            $statusKey = 'holiday';
            $statusLabel = $holidayTitle ?: 'Holiday';
            $liveSummary['holiday']++;
        } elseif ($selectedDate < $today || ($selectedDate === $today && !empty($m['shift_start']) && $nowTime >= $m['shift_start'])) {
            $statusKey = 'absent';
            $statusLabel = ($selectedDate === $today) ? 'Absent / Not Checked In' : 'Absent';
            $liveSummary['absent']++;
        }

        $liveRoster[] = [
            'user_id' => $uid,
            'name' => $m['name'],
            'profile_picture' => $m['profile_picture'],
            'designation' => $m['designation'],
            'department_name' => $m['department_name'],
            'shift_start' => $m['shift_start'],
            'shift_end' => $m['shift_end'],
            'status_key' => $statusKey,
            'status_label' => $statusLabel,
            'check_in' => $att['check_in'] ?? null,
            'check_out' => $att['check_out'] ?? null,
            'work_minutes' => $workMinutes,
            'active_break' => $actBrk,
            'today_regular_break_mins' => $selBrk['regular_mins'],
            'today_mango_break_mins' => $selBrk['mango_mins'],
            'today_break_count' => $selBrk['count'],
            'leave_info' => $apLeave
        ];
    }

    // 8. Build Date-Range Master Team Report (respecting joining_date, Friday, holidays, leave)
    $rangeCapDate = min($endDate, $today);
    $teamReport = [];

    foreach ($teamMembers as $m) {
        $uid = (int)$m['user_id'];
        $joining = !empty($m['joining_date']) ? substr((string)$m['joining_date'], 0, 10) : null;
        $effStart = ($joining && $joining > $startDate) ? $joining : $startDate;

        $workingDays = 0;
        $presentDays = 0;
        $lateDays = 0;
        $leaveDays = 0;
        $absentDays = 0;
        $studentOtDays = 0;
        $totalWorkedMinutes = 0;

        if ($effStart <= $rangeCapDate) {
            $curTs = strtotime($effStart);
            $endTs = strtotime($rangeCapDate);
            while ($curTs <= $endTs) {
                $d = date('Y-m-d', $curTs);
                $isOff = isset($holidaysMap[$d]) || ((int)date('N', $curTs) === 5);
                $att = $attRangeMap[$uid][$d] ?? null;
                $lv = $findApprovedLeaveOnDate($uid, $d);

                if ($att && !empty($att['check_in']) && !empty($att['check_out'])) {
                    $inTs = strtotime((strpos($att['check_in'], ' ') !== false) ? $att['check_in'] : ($d . ' ' . $att['check_in']));
                    $outTs = strtotime((strpos($att['check_out'], ' ') !== false) ? $att['check_out'] : ($d . ' ' . $att['check_out']));
                    if ($outTs > $inTs) {
                        $totalWorkedMinutes += (int)round(($outTs - $inTs) / 60);
                    }
                }

                if ($att && $att['status'] === 'Student Leave' && !empty($att['check_in'])) {
                    $studentOtDays++;
                    $leaveDays++;
                } elseif ($att && !empty($att['check_in'])) {
                    if (!$isOff) $workingDays++;
                    if ($att['status'] === 'Late') {
                        $lateDays++;
                    } else {
                        $presentDays++;
                    }
                } elseif ($lv || ($att && in_array($att['status'], ['Leave', 'Student Leave'], true))) {
                    if (!$isOff) $workingDays++;
                    $leaveDays++;
                } elseif (!$isOff) {
                    $workingDays++;
                    if ($d < $today) {
                        $absentDays++;
                    } elseif ($d === $today && !empty($m['shift_end']) && $nowTime > $m['shift_end']) {
                        $absentDays++;
                    }
                }

                $curTs = strtotime('+1 day', $curTs);
            }
        }

        $bStats = $rangeBreakStatsByUser[$uid] ?? ['regular_mins' => 0, 'regular_count' => 0, 'mango_ot_mins' => 0, 'mango_full_days' => 0];
        $tStats = $taskStatsByUser[$uid] ?? ['total' => 0, 'completed' => 0, 'rejected' => 0, 'in_review' => 0, 'active' => 0, 'rating_sum' => 0, 'rating_count' => 0];
        $mkStats = $mkStatsByUser[$uid] ?? ['total' => 0, 'approved' => 0, 'pending' => 0, 'rejected' => 0];

        $attendedWorking = $presentDays + $lateDays;
        $expectedEffective = max(0, $workingDays - $leaveDays);
        $attendanceRate = $expectedEffective > 0 ? round(($attendedWorking / $expectedEffective) * 100, 1) : 100.0;
        $avgRating = $tStats['rating_count'] > 0 ? round($tStats['rating_sum'] / $tStats['rating_count'], 2) : null;

        $teamReport[] = [
            'user_id' => $uid,
            'name' => $m['name'],
            'profile_picture' => $m['profile_picture'],
            'designation' => $m['designation'],
            'department_name' => $m['department_name'],
            'working_days' => $workingDays,
            'present_days' => $presentDays,
            'late_days' => $lateDays,
            'leave_days' => $leaveDays,
            'student_ot_days' => $studentOtDays,
            'absent_days' => $absentDays,
            'attendance_rate' => $attendanceRate,
            'worked_hours' => round($totalWorkedMinutes / 60, 1),
            'regular_break_mins' => $bStats['regular_mins'],
            'regular_break_count' => $bStats['regular_count'],
            'mango_ot_break_mins' => $bStats['mango_ot_mins'],
            'mango_full_days' => $bStats['mango_full_days'],
            'tasks_total' => $tStats['total'],
            'tasks_completed' => $tStats['completed'],
            'tasks_rejected' => $tStats['rejected'],
            'tasks_in_review' => $tStats['in_review'],
            'tasks_active' => $tStats['active'],
            'avg_rating' => $avgRating,
            'marketplace_total' => $mkStats['total'],
            'marketplace_approved' => $mkStats['approved']
        ];
    }

    echo json_encode([
        'status' => 'success',
        'date' => $selectedDate,
        'start_date' => $startDate,
        'end_date' => $endDate,
        'is_holiday' => $isSelectedHoliday,
        'holiday_title' => $holidayTitle,
        'live_summary' => $liveSummary,
        'live_roster' => $liveRoster,
        'leaves_history' => $leavesHistory,
        'breaks_history' => $breaksHistory,
        'team_report' => $teamReport
    ]);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode(['status' => 'error', 'message' => 'Failed to generate team report: ' . $e->getMessage()]);
}
?>

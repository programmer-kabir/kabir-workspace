<?php
// server/api/reviewer/team_lead_guard.php
// Strict Team Leader / Reviewer token authentication and team-scope authorization guard.

if (!function_exists('extractTeamLeadToken')) {
    function extractTeamLeadToken($parsedBody = null) {
        $token = null;

        // 1. Authorization header (handles Apache / CGI / FastCGI variants)
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? ($_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '');
        if (!$authHeader && function_exists('apache_request_headers')) {
            $headers = @apache_request_headers();
            if (is_array($headers)) {
                $authHeader = $headers['Authorization'] ?? ($headers['authorization'] ?? '');
            }
        }
        if (!$authHeader && function_exists('getallheaders')) {
            $headers = @getallheaders();
            if (is_array($headers)) {
                $authHeader = $headers['Authorization'] ?? ($headers['authorization'] ?? '');
            }
        }

        if ($authHeader && preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
            $token = trim($matches[1]);
        }

        // 2. Query string / Form POST fallback
        if (empty($token) && !empty($_GET['token'])) {
            $token = trim((string)$_GET['token']);
        } elseif (empty($token) && !empty($_POST['token'])) {
            $token = trim((string)$_POST['token']);
        }

        // 3. Parsed JSON body fallback
        if (empty($token) && $parsedBody !== null) {
            if (is_object($parsedBody) && !empty($parsedBody->token)) {
                $token = trim((string)$parsedBody->token);
            } elseif (is_array($parsedBody) && !empty($parsedBody['token'])) {
                $token = trim((string)$parsedBody['token']);
            }
        }

        return $token ?: null;
    }
}

if (!function_exists('requireTeamLeadAuth')) {
    function requireTeamLeadAuth($db, $parsedBody = null) {
        if (!$db) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => 'Database connection failed.']);
            exit;
        }

        $token = extractTeamLeadToken($parsedBody);
        if (empty($token)) {
            http_response_code(401);
            echo json_encode(['status' => 'error', 'message' => 'Authentication token required.']);
            exit;
        }

        try {
            $stmt = $db->prepare(
                "SELECT u.id, u.name, u.email, u.profile_picture, u.status
                 FROM user_tokens ut
                 INNER JOIN users u ON ut.user_id = u.id
                 WHERE ut.token = :token AND ut.expires_at > NOW()
                 LIMIT 1"
            );
            $stmt->execute([':token' => $token]);
            $user = $stmt->fetch(PDO::FETCH_ASSOC);

            if (!$user || $user['status'] !== 'active') {
                http_response_code(401);
                echo json_encode(['status' => 'error', 'message' => 'Invalid or expired session token.']);
                exit;
            }

            $rStmt = $db->prepare("SELECT role FROM user_roles WHERE user_id = :uid");
            $rStmt->execute([':uid' => (int)$user['id']]);
            $roles = $rStmt->fetchAll(PDO::FETCH_COLUMN) ?: [];

            $allowed = ['reviewer', 'admin', 'developer'];
            if (!array_intersect($roles, $allowed)) {
                http_response_code(403);
                echo json_encode(['status' => 'error', 'message' => 'Access denied. Reviewer or Team Leader role required.']);
                exit;
            }

            $user['id'] = (int)$user['id'];
            $user['roles'] = $roles;
            $user['is_admin_or_dev'] = (in_array('admin', $roles, true) || in_array('developer', $roles, true));
            return $user;
        } catch (Throwable $e) {
            http_response_code(500);
            echo json_encode(['status' => 'error', 'message' => 'Authentication error.']);
            exit;
        }
    }
}

if (!function_exists('resolveTeamMemberEmployee')) {
    /**
     * Resolve target staff user's employee profile and confirm reporting_manager_id ownership.
     */
    function resolveTeamMemberEmployee($db, $leaderUserId, $targetUserId, $isAdminOrDev = false) {
        $uid = (int)$targetUserId;
        if ($uid <= 0) {
            return null;
        }

        $stmt = $db->prepare(
            "SELECT e.id AS employee_id, e.user_id, e.department_id, e.reporting_manager_id,
                    e.designation, u.name, u.email, u.status
             FROM employees e
             INNER JOIN users u ON e.user_id = u.id
             WHERE e.user_id = :uid AND u.status = 'active'
             LIMIT 1"
        );
        $stmt->execute([':uid' => $uid]);
        $emp = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$emp) {
            return null;
        }

        if (!$isAdminOrDev && (int)$emp['reporting_manager_id'] !== (int)$leaderUserId) {
            return false;
        }

        return $emp;
    }
}

if (!function_exists('verifyTeamTaskAccess')) {
    /**
     * Verify task exists and belongs to a member managed by $leaderUserId (or admin/dev override).
     */
    function verifyTeamTaskAccess($db, $leaderUserId, $taskId, $isAdminOrDev = false) {
        $tid = (int)$taskId;
        if ($tid <= 0) {
            return null;
        }

        $stmt = $db->prepare(
            "SELECT t.*, e.user_id AS assignee_user_id, e.reporting_manager_id,
                    e.department_id AS employee_department_id, u.name AS assignee_name
             FROM tasks t
             LEFT JOIN employees e ON t.assigned_to = e.id
             LEFT JOIN users u ON e.user_id = u.id
             WHERE t.id = :tid
             LIMIT 1"
        );
        $stmt->execute([':tid' => $tid]);
        $task = $stmt->fetch(PDO::FETCH_ASSOC);
        if (!$task) {
            return null;
        }

        if ($isAdminOrDev) {
            return $task;
        }

        $isTeamOwner = !empty($task['reporting_manager_id']) && (int)$task['reporting_manager_id'] === (int)$leaderUserId;
        $isOwnCreatedPool = empty($task['assigned_to']) && (int)$task['created_by'] === (int)$leaderUserId;

        if (!$isTeamOwner && !$isOwnCreatedPool) {
            return false;
        }

        return $task;
    }
}
?>

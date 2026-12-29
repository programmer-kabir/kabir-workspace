<?php

declare(strict_types=1);

/**
 * Zero-dependency SSL/TLS SMTP Mailer & Branded Notification Templates.
 * Reads SMTP credentials from `email_settings` DB table; failures are logged to `email_logs`
 * and never crash core business transactions (sales, investor confirmation, waitlist, etc.).
 */
final class MailService
{
    public static function getSettings(PDO $pdo, int $businessId = 1): ?array
    {
        try {
            $stmt = $pdo->prepare('SELECT * FROM email_settings WHERE business_id = :biz LIMIT 1');
            $stmt->execute([':biz' => $businessId]);
            $row = $stmt->fetch(PDO::FETCH_ASSOC);
            return $row ?: null;
        } catch (Throwable) {
            return null;
        }
    }

    public static function maskSecret(string $secret): string
    {
        $len = strlen($secret);
        if ($len === 0) {
            return '';
        }
        if ($len <= 6) {
            return str_repeat('•', $len);
        }
        return substr($secret, 0, 3) . str_repeat('•', max(4, $len - 6)) . substr($secret, -3);
    }

    private static function logEmail(
        PDO $pdo,
        int $businessId,
        string $to,
        string $subject,
        string $eventType,
        string $status,
        ?string $error = null
    ): void {
        try {
            $pdo->prepare(
                'INSERT INTO email_logs (business_id, recipient_email, subject, event_type, status, error_message)
                 VALUES (:biz, :to, :subj, :evt, :st, :err)'
            )->execute([
                ':biz'  => $businessId,
                ':to'   => substr($to, 0, 191),
                ':subj' => substr($subject, 0, 255),
                ':evt'  => substr($eventType, 0, 64),
                ':st'   => $status,
                ':err'  => $error !== null ? substr($error, 0, 2000) : null,
            ]);
        } catch (Throwable) {
            // Never throw while logging
        }
    }

    /**
     * Send an HTML email using configured Gmail/SMTP server.
     *
     * @return array{ok: bool, message: string}
     */
    public static function sendHtml(
        PDO $pdo,
        string $toEmail,
        string $subject,
        string $htmlBody,
        string $eventType = 'general',
        int $businessId = 1,
        ?string $toName = null,
        ?array $overrideSettings = null
    ): array {
        $toEmail = trim($toEmail);
        if ($toEmail === '' || filter_var($toEmail, FILTER_VALIDATE_EMAIL) === false) {
            return ['ok' => false, 'message' => 'Invalid or empty recipient email.'];
        }

        $cfg = $overrideSettings ?? self::getSettings($pdo, $businessId);
        if (!$cfg) {
            self::logEmail($pdo, $businessId, $toEmail, $subject, $eventType, 'skipped', 'Email settings not configured.');
            return ['ok' => false, 'message' => 'Email settings not configured.'];
        }
        if ($overrideSettings === null && (int) ($cfg['is_enabled'] ?? 0) !== 1) {
            self::logEmail($pdo, $businessId, $toEmail, $subject, $eventType, 'skipped', 'Email notifications are disabled.');
            return ['ok' => false, 'message' => 'Email notifications are disabled.'];
        }

        $host       = trim((string) ($cfg['smtp_host'] ?? 'smtp.gmail.com'));
        $port       = (int) ($cfg['smtp_port'] ?? 465);
        $encryption = strtolower(trim((string) ($cfg['smtp_encryption'] ?? 'ssl')));
        $user       = trim((string) ($cfg['smtp_user'] ?? ''));
        $pass       = str_replace(' ', '', (string) ($cfg['smtp_pass'] ?? ''));
        $fromName   = trim((string) ($cfg['from_name'] ?? 'SunamShop'));
        $fromEmail  = trim((string) ($cfg['from_email'] ?? $user));
        if ($fromEmail === '') {
            $fromEmail = $user;
        }

        if ($host === '' || $port <= 0 || $user === '' || $pass === '') {
            self::logEmail($pdo, $businessId, $toEmail, $subject, $eventType, 'failed', 'Incomplete SMTP credentials.');
            return ['ok' => false, 'message' => 'Incomplete SMTP credentials.'];
        }

        $fp = null;
        try {
            $remote = ($encryption === 'ssl' ? 'ssl://' : 'tcp://') . $host . ':' . $port;
            $allowInsecureTls = strtolower((string) Config::get('SMTP_ALLOW_INSECURE_TLS', 'false')) === 'true';
            $ctx = stream_context_create([
                'ssl' => [
                    'verify_peer'       => !$allowInsecureTls,
                    'verify_peer_name'  => !$allowInsecureTls,
                    'allow_self_signed' => $allowInsecureTls,
                ],
            ]);
            $errno = 0;
            $errstr = '';
            $fp = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
            if (!$fp) {
                throw new RuntimeException("SMTP connection failed ({$errno}): {$errstr}");
            }
            stream_set_timeout($fp, 15);

            $read = static function () use ($fp): string {
                $resp = '';
                while (($line = fgets($fp, 515)) !== false) {
                    $resp .= $line;
                    if (strlen($line) >= 4 && $line[3] === ' ') {
                        break;
                    }
                }
                return $resp;
            };

            $expect = static function (string $resp, array $codes) {
                $code = (int) substr($resp, 0, 3);
                if (!in_array($code, $codes, true)) {
                    throw new RuntimeException('SMTP unexpected response: ' . trim($resp));
                }
            };

            $cmd = static function (string $line, array $codes) use ($fp, $read, $expect): string {
                fwrite($fp, $line . "\r\n");
                $resp = $read();
                $expect($resp, $codes);
                return $resp;
            };

            $expect($read(), [220]);
            $ehloHost = $_SERVER['HTTP_HOST'] ?? 'localhost';
            $ehloHost = preg_replace('/[^a-zA-Z0-9.\-]/', '', $ehloHost) ?: 'localhost';
            $cmd("EHLO {$ehloHost}", [250]);

            if ($encryption === 'tls') {
                $cmd('STARTTLS', [220]);
                if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT)) {
                    throw new RuntimeException('Failed to start TLS encryption.');
                }
                $cmd("EHLO {$ehloHost}", [250]);
            }

            $cmd('AUTH LOGIN', [334]);
            $cmd(base64_encode($user), [334]);
            $cmd(base64_encode($pass), [235]);

            $cmd("MAIL FROM:<{$fromEmail}>", [250]);
            $cmd("RCPT TO:<{$toEmail}>", [250, 251]);
            $cmd('DATA', [354]);

            $encSubject  = '=?UTF-8?B?' . base64_encode($subject) . '?=';
            $encFromName = '=?UTF-8?B?' . base64_encode($fromName) . '?=';
            $toHeader    = $toName
                ? '=?UTF-8?B?' . base64_encode($toName) . "?= <{$toEmail}>"
                : "<{$toEmail}>";
            $msgId = '<' . bin2hex(random_bytes(12)) . '@' . $ehloHost . '>';

            $headers = [
                'Date: ' . date('r'),
                "Message-ID: {$msgId}",
                "From: {$encFromName} <{$fromEmail}>",
                "To: {$toHeader}",
                "Subject: {$encSubject}",
                'MIME-Version: 1.0',
                'Content-Type: text/html; charset=UTF-8',
                'Content-Transfer-Encoding: base64',
            ];

            // Base64-encode HTML body safely (handles UTF-8 Bangla + avoids dot-stuffing issues)
            $encodedBody = chunk_split(base64_encode($htmlBody), 76, "\r\n");
            $data = implode("\r\n", $headers) . "\r\n\r\n" . $encodedBody . "\r\n.\r\n";

            fwrite($fp, $data);
            $expect($read(), [250]);
            @fwrite($fp, "QUIT\r\n");
            fclose($fp);

            self::logEmail($pdo, $businessId, $toEmail, $subject, $eventType, 'sent', null);
            return ['ok' => true, 'message' => 'Email sent successfully.'];
        } catch (Throwable $e) {
            if (is_resource($fp)) {
                @fclose($fp);
            }
            $errMsg = $e->getMessage();
            error_log("MailService error [{$eventType}] to {$toEmail}: {$errMsg}");
            self::logEmail($pdo, $businessId, $toEmail, $subject, $eventType, 'failed', $errMsg);
            return ['ok' => false, 'message' => $errMsg];
        }
    }

    private static function wrapTemplate(string $badge, string $title, string $contentHtml, string $portalUrl = 'http://localhost:5174', string $ctaLabel = 'পোর্টাল খুলুন →'): string
    {
        $safeBadge = htmlspecialchars($badge, ENT_QUOTES, 'UTF-8');
        $safeTitle = htmlspecialchars($title, ENT_QUOTES, 'UTF-8');
        $safeUrl   = htmlspecialchars($portalUrl, ENT_QUOTES, 'UTF-8');
        $safeCta   = htmlspecialchars($ctaLabel, ENT_QUOTES, 'UTF-8');
        $year      = date('Y');

        return <<<HTML
<!doctype html>
<html lang="bn">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f3f5fa;font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 8px 28px rgba(15,23,42,0.06);">
          <tr>
            <td style="background:linear-gradient(135deg,#1e1b4b 0%,#312e81 100%);padding:24px 28px;color:#ffffff;">
              <div style="display:inline-block;background:rgba(255,255,255,0.16);padding:4px 12px;border-radius:999px;font-size:11px;font-weight:700;letter-spacing:0.4px;margin-bottom:10px;">{$safeBadge}</div>
              <h1 style="margin:0;font-size:20px;line-height:1.35;font-weight:800;">{$safeTitle}</h1>
              <div style="margin-top:4px;font-size:12px;color:#cbd5e1;">সুনামশপ (SunamShop)</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px 28px;font-size:14px;line-height:1.65;color:#334155;">
              {$contentHtml}
              <div style="margin-top:24px;text-align:center;">
                <a href="{$safeUrl}" style="display:inline-block;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:700;font-size:13px;padding:12px 26px;border-radius:12px;">{$safeCta}</a>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;text-align:center;">
              এটি একটি স্বয়ংক্রিয় ইমেইল। কোনো সহায়তার জন্য সুনামশপ অ্যাডমিনের সাথে যোগাযোগ করুন।<br>
              © {$year} SunamShop ERP
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
HTML;
    }

    public static function sendInvestorWaitlistWelcome(PDO $pdo, string $email, string $name, string $phone, int $leadId, string $defaultPassword = '123456'): void
    {
        if (trim($email) === '') {
            return;
        }
        $cfg = self::getSettings($pdo, 1);
        $portalUrl = (string) ($cfg['portal_url'] ?? 'http://localhost:5174');
        $safeName  = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
        $safePhone = htmlspecialchars($phone, ENT_QUOTES, 'UTF-8');
        $safePass  = htmlspecialchars($defaultPassword, ENT_QUOTES, 'UTF-8');

        $body = "
          <p style='margin:0 0 12px;'>প্রিয় <strong>{$safeName}</strong>,</p>
          <p style='margin:0 0 14px;'>সুনামশপ ১০০-ফ্যামিলি শেয়ার ওয়েটলিস্টে আপনার নাম সফলভাবে যুক্ত হয়েছে (রেফারেন্স: <strong>#{$leadId}</strong>)।</p>
          <table width='100%' style='background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;font-size:13px;margin:14px 0;'>
            <tr><td style='color:#64748b;padding:4px 0;'>স্ট্যাটাস</td><td align='right' style='font-weight:700;color:#4f46e5;'>Waitlist / Lead</td></tr>
            <tr><td style='color:#64748b;padding:4px 0;'>পোর্টাল ইউজারনেম</td><td align='right' style='font-weight:700;'>{$safePhone}</td></tr>
            <tr><td style='color:#64748b;padding:4px 0;'>পোর্টাল পাসওয়ার্ড</td><td align='right' style='font-family:monospace;font-weight:800;color:#0f172a;'>{$safePass}</td></tr>
          </table>
          <p style='margin:0;color:#475569;font-size:13px;'>শীঘ্রই আমাদের টিম আপনার সাথে যোগাযোগ করে কনফার্মেশনের বিস্তারিত জানাবে। লগইন করার পর প্রোফাইল থেকে পাসওয়ার্ড পরিবর্তন করে নিতে পারবেন।</p>";

        $html = self::wrapTemplate('ওয়েটলিস্ট নিশ্চিতকরণ', 'সুনামশপ ওয়েটলিস্টে স্বাগতম!', $body, $portalUrl, 'ইউজার পোর্টালে প্রবেশ করুন →');
        self::sendHtml($pdo, $email, "সুনামশপ ওয়েটলিস্ট নিশ্চিতকরণ (#{$leadId})", $html, 'investor_waitlist', 1, $name);
    }

    public static function sendInvestorConfirmed(
        PDO $pdo,
        string $email,
        string $name,
        string $phone,
        string $slotCode,
        float $amount,
        string $paymentMethod,
        string $txId,
        bool $kycPending = false
    ): void {
        if (trim($email) === '') {
            return;
        }
        $cfg = self::getSettings($pdo, 1);
        $portalUrl = (string) ($cfg['portal_url'] ?? 'http://localhost:5174');
        $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
        $safePhone = htmlspecialchars($phone, ENT_QUOTES, 'UTF-8');
        $safeSlot = htmlspecialchars($slotCode, ENT_QUOTES, 'UTF-8');
        $safeTx = htmlspecialchars($txId, ENT_QUOTES, 'UTF-8');
        $safeMethod = htmlspecialchars(strtoupper(str_replace('_', ' ', $paymentMethod)), ENT_QUOTES, 'UTF-8');
        $amtFmt = number_format($amount, 2);

        $kycNotice = $kycPending
            ? "<div style='margin-top:14px;background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px;font-size:12px;color:#92400e;'><strong>KYC তথ্য বাকি রয়েছে:</strong> আপনার স্লট ও পেমেন্ট নিশ্চিত হয়েছে। অনুগ্রহ করে অ্যাডমিনের কাছে এনআইডি ও নমিনির তথ্য জমা দিন।</div>"
            : '';

        $body = "
          <p style='margin:0 0 12px;'>অভিনন্দন <strong>{$safeName}</strong>!</p>
          <p style='margin:0 0 14px;'>আপনার ইনভেস্টর শেয়ার ও পেমেন্ট সফলভাবে কনফার্ম করা হয়েছে। কোম্পানির অফিসিয়াল নীতিমালা (ধারা ৯) অনুযায়ী আপনি মাসিক লাভ বণ্টন ও শপার বোনাস সুবিধা পাবেন।</p>
          <table width='100%' style='background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:14px;font-size:13px;margin:14px 0;'>
            <tr><td style='color:#166534;padding:4px 0;'>স্লট আইডি</td><td align='right' style='font-weight:800;color:#14532d;'>{$safeSlot}</td></tr>
            <tr><td style='color:#166534;padding:4px 0;'>জমাকৃত টাকা</td><td align='right' style='font-weight:800;color:#15803d;'>৳ {$amtFmt}</td></tr>
            <tr><td style='color:#166534;padding:4px 0;'>পেমেন্ট মাধ্যম</td><td align='right' style='font-weight:700;'>{$safeMethod}</td></tr>
            <tr><td style='color:#166534;padding:4px 0;'>রেফারেন্স / TxID</td><td align='right' style='font-family:monospace;font-weight:700;'>{$safeTx}</td></tr>
            <tr><td style='color:#166534;padding:4px 0;'>পোর্টাল ইউজারনেম</td><td align='right' style='font-weight:700;'>{$safePhone}</td></tr>
          </table>
          {$kycNotice}";

        $html = self::wrapTemplate('ইনভেস্টর কনফার্মেশন', "স্লট {$slotCode} সফলভাবে নিশ্চিত হয়েছে!", $body, $portalUrl, 'ইনভেস্টর পোর্টাল দেখুন →');
        self::sendHtml($pdo, $email, "সুনামশপ পেমেন্ট ও স্লট কনফার্মেশন ({$slotCode})", $html, 'investor_confirmed', 1, $name);
    }

    public static function sendInvestorReverted(PDO $pdo, string $email, string $name, string $reason): void
    {
        if (trim($email) === '') {
            return;
        }
        $cfg = self::getSettings($pdo, 1);
        $portalUrl = (string) ($cfg['portal_url'] ?? 'http://localhost:5174');
        $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
        $safeReason = htmlspecialchars($reason !== '' ? $reason : 'Admin update', ENT_QUOTES, 'UTF-8');

        $body = "
          <p style='margin:0 0 12px;'>প্রিয় <strong>{$safeName}</strong>,</p>
          <p style='margin:0 0 14px;'>আপনার ইনভেস্টর স্লট স্ট্যাটাস আপডেট করে পুনরায় <strong>Waitlist / Lead</strong>-এ রাখা হয়েছে।</p>
          <div style='background:#fef2f2;border:1px solid #fecaca;border-radius:12px;padding:12px;font-size:13px;color:#991b1b;'><strong>কারণ:</strong> {$safeReason}</div>
          <p style='margin:14px 0 0;font-size:13px;color:#475569;'>বিস্তারিত জানতে অনুগ্রহ করে অ্যাডমিনের সাথে যোগাযোগ করুন।</p>";

        $html = self::wrapTemplate('স্ট্যাটাস আপডেট', 'ইনভেস্টর স্লট আপডেট নোটিশ', $body, $portalUrl, 'পোর্টাল দেখুন →');
        self::sendHtml($pdo, $email, 'সুনামশপ ইনভেস্টর স্লট স্ট্যাটাস আপডেট', $html, 'investor_reverted', 1, $name);
    }

    public static function sendCustomerWelcome(PDO $pdo, string $email, string $name, string $phone): void
    {
        if (trim($email) === '') {
            return;
        }
        $cfg = self::getSettings($pdo, 1);
        $portalUrl = (string) ($cfg['portal_url'] ?? 'http://localhost:5174');
        $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
        $safePhone = htmlspecialchars($phone, ENT_QUOTES, 'UTF-8');

        $body = "
          <p style='margin:0 0 12px;'>প্রিয় <strong>{$safeName}</strong>,</p>
          <p style='margin:0 0 14px;'>সুনামশপে আপনার কাস্টমার অ্যাকাউন্ট তৈরি হয়েছে। পোর্টাল থেকে আপনি যেকোনো সময় আপনার কেনাকাটা, বকেয়া, পেমেন্ট ও নতুন অর্ডার দেখতে পারবেন।</p>
          <table width='100%' style='background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;font-size:13px;margin:14px 0;'>
            <tr><td style='color:#64748b;padding:4px 0;'>ইউজারনেম (মোবাইল)</td><td align='right' style='font-weight:700;'>{$safePhone}</td></tr>
            <tr><td style='color:#64748b;padding:4px 0;'>ডিফল্ট পাসওয়ার্ড</td><td align='right' style='font-weight:700;'>আপনার মোবাইল নম্বর</td></tr>
          </table>
          <p style='margin:0;color:#64748b;font-size:12px;'>নিরাপত্তার জন্য লগইন করার পর প্রোফাইল থেকে পাসওয়ার্ড পরিবর্তন করে নিন।</p>";

        $html = self::wrapTemplate('নতুন অ্যাকাউন্ট', 'সুনামশপে আপনাকে স্বাগতম!', $body, $portalUrl, 'লগইন করুন →');
        self::sendHtml($pdo, $email, 'সুনামশপ কাস্টমার অ্যাকাউন্ট চালু হয়েছে', $html, 'customer_welcome', 1, $name);
    }

    public static function sendSaleReceipt(
        PDO $pdo,
        string $email,
        string $name,
        string $invoiceNo,
        float $finalTotal,
        float $paidAmount,
        float $invDiscount = 0.0,
        string $paymentMethod = ''
    ): void {
        if (trim($email) === '') {
            return;
        }
        $cfg = self::getSettings($pdo, 1);
        $portalUrl = (string) ($cfg['portal_url'] ?? 'http://localhost:5174');
        $safeName = htmlspecialchars($name, ENT_QUOTES, 'UTF-8');
        $safeInv = htmlspecialchars($invoiceNo, ENT_QUOTES, 'UTF-8');
        $due = max(0.0, $finalTotal - $paidAmount);

        $invRow = $invDiscount > 0
            ? "<tr><td style='color:#15803d;padding:4px 0;'>ইনভেস্টর এক্সট্রা ছাড়</td><td align='right' style='font-weight:700;color:#15803d;'>-৳ " . number_format($invDiscount, 2) . '</td></tr>'
            : '';
        $methodRow = $paymentMethod !== ''
            ? "<tr><td style='color:#64748b;padding:4px 0;'>পেমেন্ট মাধ্যম</td><td align='right' style='font-weight:700;'>" . htmlspecialchars(strtoupper($paymentMethod), ENT_QUOTES, 'UTF-8') . '</td></tr>'
            : '';

        $body = "
          <p style='margin:0 0 12px;'>প্রিয় <strong>{$safeName}</strong>,</p>
          <p style='margin:0 0 14px;'>সুনামশপে আপনার কেনাকাটা/পেমেন্টের জন্য ধন্যবাদ! নিচে আপনার রসিদের সারসংক্ষেপ দেওয়া হলো:</p>
          <table width='100%' style='background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;font-size:13px;margin:14px 0;'>
            <tr><td style='color:#64748b;padding:4px 0;'>ইনভয়েস নম্বর</td><td align='right' style='font-weight:800;'>#{$safeInv}</td></tr>
            {$invRow}
            <tr><td style='color:#64748b;padding:4px 0;'>মোট বিল</td><td align='right' style='font-weight:800;'>৳ " . number_format($finalTotal, 2) . "</td></tr>
            <tr><td style='color:#15803d;padding:4px 0;'>পরিশোধিত</td><td align='right' style='font-weight:800;color:#15803d;'>৳ " . number_format($paidAmount, 2) . "</td></tr>
            <tr><td style='color:#b91c1c;padding:4px 0;'>বকেয়া</td><td align='right' style='font-weight:800;color:#b91c1c;'>৳ " . number_format($due, 2) . "</td></tr>
            {$methodRow}
          </table>";

        $html = self::wrapTemplate('ইনভয়েস ও পেমেন্ট রসিদ', "ইনভয়েস #{$invoiceNo} নিশ্চিত হয়েছে", $body, $portalUrl, 'ইনভয়েস দেখুন →');
        self::sendHtml($pdo, $email, "সুনামশপ রসিদ — ইনভয়েস #{$invoiceNo}", $html, 'sale_receipt', 1, $name);
    }
}

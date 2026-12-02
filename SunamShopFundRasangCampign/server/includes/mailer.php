<?php
declare(strict_types=1);

require_once __DIR__ . '/config.php';

use PHPMailer\PHPMailer\PHPMailer;

/**
 * Sends an SMTP email via PHPMailer if MAIL_ENABLED=true in .env.
 */
function send_smtp_email(string $toEmail, string $toName, string $subject, string $htmlBody): bool
{
    if (env_val('MAIL_ENABLED', 'false') !== 'true' || $toEmail === '') {
        return false;
    }

    if (!class_exists(PHPMailer::class)) {
        return false;
    }

    try {
        $mail = new PHPMailer(true);
        $mail->CharSet = 'UTF-8';
        $mail->isSMTP();
        $mail->Host = env_val('MAIL_HOST', 'localhost');
        $mail->SMTPAuth = true;
        $mail->Username = env_val('MAIL_USER', '');
        $mail->Password = env_val('MAIL_PASS', '');
        $enc = strtolower(env_val('MAIL_ENCRYPTION', 'tls'));
        if ($enc === 'ssl') {
            $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
        } elseif ($enc === 'tls') {
            $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
        }
        $mail->Port = (int) env_val('MAIL_PORT', '587');

        $mail->setFrom(
            env_val('MAIL_FROM_ADDRESS', 'no-reply@sunamshop.com'),
            env_val('MAIL_FROM_NAME', 'Supplylink Bangladesh Ltd.')
        );
        $mail->addAddress($toEmail, $toName);
        $mail->isHTML(true);
        $mail->Subject = $subject;
        $mail->Body = $htmlBody;

        return $mail->send();
    } catch (Throwable $e) {
        error_log('SMTP email error: ' . $e->getMessage());
        return false;
    }
}

/**
 * Optional SMS Gateway HTTP hook when SMS_ENABLED=true in .env.
 */
function send_sms_hook(string $phone, string $message): bool
{
    if (env_val('SMS_ENABLED', 'false') !== 'true' || $phone === '') {
        return false;
    }

    $apiUrl = env_val('SMS_API_URL', '');
    $apiKey = env_val('SMS_API_KEY', '');
    if ($apiUrl === '' || $apiKey === '') {
        return false;
    }

    try {
        $payload = json_encode([
            'api_key'   => $apiKey,
            'sender_id' => env_val('SMS_SENDER_ID', 'SUNAMSHOP'),
            'to'        => $phone,
            'message'   => $message,
        ], JSON_UNESCAPED_UNICODE);

        $ctx = stream_context_create([
            'http' => [
                'method'  => 'POST',
                'header'  => "Content-Type: application/json\r\n",
                'content' => $payload ?: '{}',
                'timeout' => 5,
            ],
        ]);
        @file_get_contents($apiUrl, false, $ctx);
        return true;
    } catch (Throwable $e) {
        error_log('SMS hook error: ' . $e->getMessage());
        return false;
    }
}

/**
 * Notifies an investor upon approval or rejection without blocking DB transactions.
 */
function notify_investor_decision(array $investor, string $decision, array $extra = []): void
{
    $name = (string) ($investor['full_name'] ?? 'Investor');
    $phone = (string) ($investor['phone'] ?? '');
    $email = (string) ($investor['email'] ?? '');

    if ($decision === 'approved') {
        $slotCode = (string) ($extra['slot_code'] ?? '');
        $subject = "Sunamshop.com - আপনার বিনিয়োগ অনুমোদিত হয়েছে ({$slotCode})";
        $body = "<p>প্রিয় " . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . ",</p>"
            . "<p>অভিনন্দন! Sunamshop.com-এ আপনার ২০,০০০ টাকার বিনিয়োগ অনুমোদিত হয়েছে। আপনার ফাউন্ডার স্লট আইডি: <strong>"
            . htmlspecialchars($slotCode, ENT_QUOTES, 'UTF-8')
            . "</strong>। ড্যাশবোর্ডে লগইন করে চুক্তিপত্র, সার্টিফিকেট এবং QR কার্ড ডাউনলোড করুন।</p>";
        $sms = "Sunamshop.com: Abhinondon {$name}! Apnar 20,000 BDT biniyog approved hoyeche. Slot ID: {$slotCode}. Dashboard theke documents download korun.";

        send_smtp_email($email, $name, $subject, $body);
        send_sms_hook($phone, $sms);
        return;
    }

    if ($decision === 'rejected') {
        $reason = (string) ($extra['reason'] ?? 'তথ্য যাচাইয়ে অসঙ্গতি');
        $subject = 'Sunamshop.com - আবেদন সংক্রান্ত আপডেট (Rejected)';
        $body = "<p>প্রিয় " . htmlspecialchars($name, ENT_QUOTES, 'UTF-8') . ",</p>"
            . "<p>দুঃখিত, আপনার আবেদনটি সাময়িকভাবে বাতিল করা হয়েছে। কারণ: <strong>"
            . htmlspecialchars($reason, ENT_QUOTES, 'UTF-8')
            . "</strong>। স্লট খালি থাকলে ড্যাশবোর্ডে লগইন করে পুনরায় সঠিক পেমেন্ট স্লিপ সাবমিট করতে পারবেন।</p>";
        $sms = "Sunamshop.com: {$name}, apnar abedonti batil hoyeche. Karon: {$reason}. Dashboard e login kore punoray submit korun.";

        send_smtp_email($email, $name, $subject, $body);
        send_sms_hook($phone, $sms);
    }
}

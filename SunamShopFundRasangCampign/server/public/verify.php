<?php
declare(strict_types=1);

require_once dirname(__DIR__) . '/includes/documents.php';

$member = null;
$errorMsg = 'Invalid or Inactive Membership';

try {
    $pdo = get_db();
    enforce_rate_limit($pdo, 'verify_qr', 30, 60);

    $code = (string) ($_GET['code'] ?? '');
    $hash = (string) ($_GET['hash'] ?? '');
    $member = verify_membership_token($pdo, $code, $hash);
} catch (Throwable $e) {
    error_log('Public verify.php error: ' . $e->getMessage());
    $errorMsg = 'Verification service temporarily unavailable.';
}
?>
<!doctype html>
<html lang="bn">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Sunamshop.com — QR Membership Verification</title>
  <style>
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: #f8fafc;
      color: #0f172a;
      display: flex;
      min-height: 100vh;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .card {
      width: 100%;
      max-width: 440px;
      background: #ffffff;
      border-radius: 20px;
      border: 1px solid #e2e8f0;
      box-shadow: 0 10px 30px rgba(15, 23, 42, 0.06);
      padding: 28px;
    }
    .badge-ok {
      display: inline-block;
      background: #dcfce7;
      color: #166534;
      font-weight: 700;
      font-size: 12px;
      padding: 5px 12px;
      border-radius: 999px;
    }
    .badge-err {
      display: inline-block;
      background: #fee2e2;
      color: #991b1b;
      font-weight: 700;
      font-size: 12px;
      padding: 5px 12px;
      border-radius: 999px;
    }
    h1 {
      font-size: 22px;
      margin: 12px 0 4px 0;
    }
    .sub {
      font-size: 12px;
      color: #64748b;
      margin: 0 0 18px 0;
    }
    .row {
      display: flex;
      justify-content: space-between;
      padding: 10px 0;
      border-bottom: 1px solid #f1f5f9;
      font-size: 14px;
    }
    .row:last-child {
      border-bottom: none;
    }
    .lbl {
      color: #64748b;
    }
    .val {
      font-weight: 700;
      text-align: right;
    }
  </style>
</head>
<body>
  <div class="card">
    <?php if ($member !== null): ?>
      <span class="badge-ok"><?= e($member['status_label']) ?></span>
      <h1><?= e($member['full_name']) ?></h1>
      <p class="sub">সাপ্লাইলিংক বাংলাদেশ লিমিটেড — Sunamshop.com</p>

      <div>
        <div class="row">
          <span class="lbl">ফাউন্ডার স্লট আইডি</span>
          <span class="val" style="font-family: monospace;"><?= e($member['slot_code']) ?></span>
        </div>
        <div class="row">
          <span class="lbl">বিনিয়োগের পরিমাণ</span>
          <span class="val">৳ ২০,০০০</span>
        </div>
        <div class="row">
          <span class="lbl">ডিসকাউন্ট সুবিধা</span>
          <span class="val" style="color: #047857;"><?= e($member['discount']) ?></span>
        </div>
        <div class="row">
          <span class="lbl">অনুমোদনের সময়</span>
          <span class="val"><?= e($member['approved_at']) ?></span>
        </div>
      </div>
    <?php else: ?>
      <span class="badge-err">VERIFICATION FAILED</span>
      <h1><?= e($errorMsg) ?></h1>
      <p class="sub">এই QR কোড অথবা মেম্বারশিপ লিংকটি সঠিক নয় কিংবা বর্তমানে সক্রিয় নয়।</p>
    <?php endif; ?>
  </div>
</body>
</html>

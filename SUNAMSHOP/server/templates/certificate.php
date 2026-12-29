<?php
/** @var array $investor */
/** @var string $qrDataUri */
/** @var string $verifyUrl */
?>
<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8">
<style>
  @page {
    margin: 12mm;
  }
  body {
    font-family: bengali, sans-serif;
    color: #0f172a;
  }
  .outer-frame {
    border: 5px double #065f46;
    padding: 16px 22px;
    background: #ffffff;
  }
  .inner-frame {
    border: 1.5px solid #d97706;
    padding: 20px 26px;
  }
  .top-header {
    text-align: center;
  }
  .company {
    font-size: 16pt;
    font-weight: bold;
    color: #064e3b;
    letter-spacing: 0.5px;
  }
  .sub-brand {
    font-size: 10pt;
    color: #b45309;
    font-weight: bold;
    margin-top: 2px;
  }
  .cert-title {
    margin: 14px 0 6px 0;
    font-size: 22pt;
    font-weight: bold;
    color: #0f172a;
    text-align: center;
  }
  .cert-subtitle {
    text-align: center;
    font-size: 10.5pt;
    color: #475569;
    margin-bottom: 14px;
  }
  .slot-pill {
    display: inline-block;
    background: #065f46;
    color: #ffffff;
    font-size: 12pt;
    font-weight: bold;
    padding: 5px 18px;
    border-radius: 4px;
  }
  .recipient-name {
    text-align: center;
    font-size: 20pt;
    font-weight: bold;
    color: #065f46;
    margin: 12px 0 4px 0;
  }
  .desc {
    text-align: center;
    font-size: 10.5pt;
    line-height: 1.65;
    color: #1e293b;
    margin: 6px 24px 16px 24px;
  }
  .details-table {
    width: 100%;
    border-collapse: collapse;
    margin: 10px 0 18px 0;
    font-size: 9.5pt;
  }
  .details-table td {
    border: 1px solid #cbd5e1;
    padding: 6px 10px;
    background: #f8fafc;
  }
  .footer-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 14px;
  }
  .footer-table td {
    vertical-align: bottom;
    text-align: center;
    font-size: 9pt;
  }
  .sig-bar {
    border-top: 1px solid #334155;
    margin: 28px 12px 0 12px;
    padding-top: 4px;
    font-weight: bold;
  }
  .seal {
    border: 2px dashed #065f46;
    border-radius: 10px;
    width: 120px;
    margin: 0 auto;
    padding: 14px 8px;
    font-size: 7.5pt;
    line-height: 1.35;
    font-weight: bold;
    color: #065f46;
  }
</style>
</head>
<body>
<div class="outer-frame">
  <div class="inner-frame">
    <div class="top-header">
      <div class="company">সাপ্লাইলিংক বাংলাদেশ লিমিটেড (SUPPLYLINK BANGLADESH LTD.)</div>
      <div class="sub-brand">SUNAMSHOP.COM — OFFICIAL FOUNDER INVESTMENT CERTIFICATE</div>
    </div>

    <div class="cert-title">ইনভেস্টমেন্ট সার্টিফিকেট</div>
    <div class="cert-subtitle">
      <span class="slot-pill">ফাউন্ডার স্লট আইডি: <?= e($investor['slot_code']) ?></span>
    </div>

    <div class="recipient-name"><?= e($investor['full_name']) ?></div>

    <?php
      $certShareAmt = (float) ($investor['setting_per_slot_amount'] ?? $investor['paid_amount'] ?? 20000);
      $certTotalSlots = max(1, (int) ($investor['setting_total_slots'] ?? 100));
    ?>
    <div class="desc">
      এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, পিতা/স্বামী <strong><?= e($investor['guardian_name']) ?></strong> (এনআইডি: <strong><?= e($investor['nid_number']) ?></strong>, মোবাইল: <strong><?= e($investor['phone']) ?></strong>)
      সাপ্লাইলিংক বাংলাদেশ লিমিটেডের উদ্যোগে পরিচালিত <strong>Sunamshop.com</strong> প্রজেক্ট ফান্ডে <strong>৳ <?= e(number_format($certShareAmt, 0)) ?></strong> বিনিয়োগ করে <?= e((string) $certTotalSlots) ?>টি ফাউন্ডার পরিবারের একজন সম্মানিত অংশীদার হিসেবে নিবন্ধিত হয়েছেন।
      তিনি শর্তাবলি অনুযায়ী কোম্পানির অনুমোদিত ফেজ-ভিত্তিক মুনাফা অংশীদারিত্ব (৮০:২০ / ৬০:৪০) ও শপার বোনাস নীতিমালায় অংশগ্রহণ করবেন।
    </div>

    <table class="details-table">
      <tr>
        <td><strong>নমিনির নাম:</strong> <?= e($investor['nominee_name']) ?> (<?= e($investor['nominee_relation']) ?>)</td>
        <td><strong>পেমেন্ট রেফারেন্স:</strong> <?= e($investor['transaction_id'] ?? 'VERIFIED') ?></td>
        <td><strong>ইস্যুর তারিখ:</strong> <?= e(substr((string) ($investor['approved_at'] ?? date('Y-m-d')), 0, 10)) ?></td>
      </tr>
    </table>

    <table class="footer-table">
      <tr>
        <td style="width: 28%;">
          <div class="sig-bar">জনাব শাহরিয়ার রুবেল<br>ব্যবস্থাপনা পরিচালক</div>
        </td>
        <td style="width: 22%;">
          <div class="seal">SUPPLYLINK<br>BANGLADESH LTD.<br>OFFICIAL SEAL</div>
        </td>
        <td style="width: 28%;">
          <div class="sig-bar">জনাব মো: শুকুর আলী<br>চেয়ারম্যান</div>
        </td>
        <td style="width: 22%; text-align: right;">
          <img src="<?= $qrDataUri ?>" style="width: 82px; height: 82px; border: 1px solid #cbd5e1; padding: 3px;" alt="QR" /><br>
          <span style="font-size: 7.5pt; color: #475569;">Scan to Verify</span>
        </td>
      </tr>
    </table>
  </div>
</div>
</body>
</html>

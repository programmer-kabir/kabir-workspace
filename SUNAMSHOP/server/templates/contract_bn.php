<?php
/** @var array $investor */
/** @var string $stampMode */
/** @var string $qrDataUri */
/** @var string $signatureDataUri */
/** @var string $verifyUrl */
?>
<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8">
<style>
  @page {
    margin-top: <?= $stampMode === 'physical' ? '20mm' : '16mm' ?>;
    margin-bottom: 16mm;
    margin-left: 18mm;
    margin-right: 18mm;
  }
  @page :first {
    margin-top: <?= $stampMode === 'physical' ? '82mm' : '16mm' ?>;
  }
  body {
    font-family: bengali, sans-serif;
    font-size: 10.5pt;
    line-height: 1.6;
    color: #0f172a;
  }
  .stamp-box {
    border: 2px solid #065f46;
    background: #ecfdf5;
    padding: 8px 14px;
    text-align: center;
    margin-bottom: 14px;
    border-radius: 6px;
  }
  .stamp-title {
    font-size: 13pt;
    font-weight: bold;
    color: #064e3b;
  }
  .stamp-sub {
    font-size: 9pt;
    color: #047857;
  }
  h1 {
    text-align: center;
    font-size: 14pt;
    font-weight: bold;
    margin: 4px 0 10px 0;
    color: #0f172a;
  }
  .meta-bar {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 12px;
    font-size: 9.5pt;
  }
  .meta-bar td {
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
    background: #f8fafc;
  }
  .section-title {
    font-size: 11pt;
    font-weight: bold;
    color: #065f46;
    margin: 12px 0 4px 0;
    border-bottom: 1px solid #d1fae5;
    padding-bottom: 2px;
  }
  .info-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 6px;
    margin-bottom: 10px;
    font-size: 9.5pt;
  }
  .info-table td {
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
    vertical-align: top;
  }
  .info-table td.lbl {
    width: 28%;
    font-weight: bold;
    background: #f8fafc;
  }
  ol {
    margin: 6px 0 10px 18px;
    padding: 0;
  }
  li {
    margin-bottom: 5px;
  }
  .sig-table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 18px;
  }
  .sig-table td {
    width: 33.3%;
    text-align: center;
    vertical-align: bottom;
    padding: 6px;
    font-size: 9pt;
  }
  .sig-line {
    border-top: 1px solid #334155;
    margin-top: 6px;
    padding-top: 4px;
    font-weight: bold;
  }
  .audit-footer {
    margin-top: 14px;
    border: 1px solid #cbd5e1;
    background: #f8fafc;
    padding: 8px;
    font-size: 8.5pt;
    color: #334155;
  }
</style>
</head>
<body>

<?php if ($stampMode === 'digital'): ?>
  <div class="stamp-box">
    <div class="stamp-title">৩০০/- (তিন শত) টাকার নন-জুডিশিয়াল ডিজিটাল স্ট্যাম্প ফরম্যাট</div>
    <div class="stamp-sub">সাপ্লাইলিংক বাংলাদেশ লিমিটেড (Supplylink Bangladesh Ltd.) — Sunamshop.com প্রজেক্ট ফান্ড চুক্তিপত্র</div>
  </div>
<?php endif; ?>

<h1>বিনিয়োগ ও অংশীদারিত্ব চুক্তিপত্র (Project Fund Agreement)</h1>

<?php
  $bnShareAmt = (float) ($investor['setting_per_slot_amount'] ?? $investor['paid_amount'] ?? 20000);
  $bnTotalSlots = max(1, (int) ($investor['setting_total_slots'] ?? 100));
  $bnTargetAmt = (float) ($investor['setting_target_amount'] ?? ($bnShareAmt * $bnTotalSlots));
?>
<table class="meta-bar">
  <tr>
    <td><strong>ফাউন্ডার স্লট আইডি:</strong> <?= e($investor['slot_code']) ?></td>
    <td><strong>বিনিয়োগের পরিমাণ:</strong> ৳ <?= e(number_format($bnShareAmt, 0)) ?></td>
    <td><strong>অনুমোদনের তারিখ:</strong> <?= e($investor['approved_at'] ?? date('Y-m-d H:i:s')) ?></td>
  </tr>
</table>

<p>
  অদ্য <strong><?= e(substr((string) ($investor['approved_at'] ?? date('Y-m-d')), 0, 10)) ?></strong> তারিখে এই দ্বিপাক্ষিক বিনিয়োগ চুক্তিপত্র সম্পাদিত হলো:
</p>

<div class="section-title">প্রথম পক্ষ (উদ্যোক্তা প্রতিষ্ঠান)</div>
<p>
  <strong>সাপ্লাইলিংক বাংলাদেশ লিমিটেড (Supplylink Bangladesh Ltd.)</strong> — ডোমেইন: <code>sunamshop.com</code>,
  যার পক্ষে স্বাক্ষরকারী চেয়ারম্যান জনাব মো: শুকুর আলী এবং ব্যবস্থাপনা পরিচালক জনাব শাহরিয়ার রুবেল (অতঃপর "প্রথম পক্ষ" হিসেবে অভিহিত)।
</p>

<div class="section-title">দ্বিতীয় পক্ষ (ফাউন্ডার ইনভেস্টর ও নমিনি)</div>
<table class="info-table">
  <tr>
    <td class="lbl">বিনিয়োগকারীর নাম</td>
    <td><?= e($investor['full_name']) ?></td>
    <td class="lbl">পিতা/স্বামীর নাম</td>
    <td><?= e($investor['guardian_name']) ?></td>
  </tr>
  <tr>
    <td class="lbl">এনআইডি (NID) নম্বর</td>
    <td><?= e($investor['nid_number']) ?></td>
    <td class="lbl">মোবাইল নম্বর</td>
    <td><?= e($investor['phone']) ?></td>
  </tr>
  <tr>
    <td class="lbl">বর্তমান ঠিকানা</td>
    <td colspan="3"><?= e($investor['address']) ?></td>
  </tr>
  <tr>
    <td class="lbl">নমিনির নাম ও সম্পর্ক</td>
    <td><?= e($investor['nominee_name']) ?> (<?= e($investor['nominee_relation']) ?>)</td>
    <td class="lbl">নমিনির NID / মোবাইল</td>
    <td><?= e($investor['nominee_nid_phone']) ?></td>
  </tr>
  <tr>
    <td class="lbl">পেমেন্ট মাধ্যম ও TX ID</td>
    <td colspan="3"><?= e(strtoupper((string) ($investor['payment_method'] ?? 'N/A'))) ?> — <strong><?= e($investor['transaction_id'] ?? 'N/A') ?></strong></td>
  </tr>
</table>

<div class="section-title">চুক্তির মূল শর্তাবলি</div>
<ol>
  <li><strong>এক পরিবার, এক স্লট:</strong> <?= e((string) $bnTotalSlots) ?>টি নির্বাচিত পরিবারের কাছ থেকে ৳ <?= e(number_format($bnShareAmt, 0)) ?> করে মোট ৳ <?= e(number_format($bnTargetAmt, 0)) ?> প্রজেক্ট ফান্ড সংগ্রহের আওতায় দ্বিতীয় পক্ষ ১ (এক)টি স্লট (<code><?= e($investor['slot_code']) ?></code>) গ্রহণ করেছেন।</li>
  <li><strong>ফেজ-ভিত্তিক নিট মুনাফা ও শপার বোনাস বণ্টন (৮০:২০ / ৬০:৪০):</strong> মূলধন পুনরুদ্ধারের আগে <strong>ধাপ ১ (৮০:২০)</strong> অনুযায়ী নিট মুনাফার ৫০% স্থায়ীভাবে সকল সক্রিয় স্লটে সমানভাবে, ৩০% কেনাকাটাভিত্তিক শপার বোনাস হিসেবে এবং ২০% কোম্পানির জন্য বরাদ্দ থাকবে। মোট ৳ <?= e(number_format($bnTargetAmt, 0)) ?> রিকভারির পর স্থায়ী <strong>ধাপ ২ (৬০:৪০)</strong> কার্যকর হবে (৫০% স্থায়ী + ১০% শপার বোনাস + ৪০% কোম্পানি)। কোনো মাসে ইনভেস্টর কেনাকাটা না থাকলে অবণ্টিত শপার বোনাস কোম্পানি অংশে যাবে।</li>
  <li><strong>ফ্ল্যাট ডিসকাউন্ট নেই (ধারা ৯):</strong> কোম্পানির চূড়ান্ত নীতিমালা অনুযায়ী কেনাকাটায় আলাদা ২% ফ্ল্যাট ডিসকাউন্ট প্রযোজ্য নয়; বিনিয়োগকারীর সুবিধা অনুমোদিত ফেজ-ভিত্তিক মুনাফা ও শপার বোনাস কাঠামোর মাধ্যমে বণ্টন করা হবে।</li>
  <li><strong>২ (দুই) বছর লক-ইন পিরিয়ড:</strong> ব্যবসার স্থিতিশীলতা ও ইনভেন্টরি সুরক্ষার স্বার্থে বিনিয়োগকৃত ৳ <?= e(number_format($bnShareAmt, 0)) ?> ন্যূনতম ২ (দুই) বছর লক-ইন পিরিয়ডের আওতাধীন থাকবে।</li>
  <li><strong>নমিনির অধিকার:</strong> দ্বিতীয় পক্ষের অবর্তমানে বা অক্ষমতায় উপরিউক্ত নমিনি <strong><?= e($investor['nominee_name']) ?></strong> সকল মুনাফা ও মূলধনের আইনগত উত্তরাধিকারী হিসেবে গণ্য হবেন।</li>
</ol>

<table class="sig-table">
  <tr>
    <td>
      <?php if ($signatureDataUri !== ''): ?>
        <img src="<?= $signatureDataUri ?>" style="height: 44px; max-width: 150px;" alt="Investor Signature" />
      <?php endif; ?>
      <div class="sig-line">দ্বিতীয় পক্ষের স্বাক্ষর<br><?= e($investor['full_name']) ?></div>
    </td>
    <td>
      <div style="height: 44px;"></div>
      <div class="sig-line">জনাব শাহরিয়ার রুবেল<br>ব্যবস্থাপনা পরিচালক, সাপ্লাইলিংক বাংলাদেশ লি.</div>
    </td>
    <td>
      <div style="height: 44px;"></div>
      <div class="sig-line">জনাব মো: শুকুর আলী<br>চেয়ারম্যান, সাপ্লাইলিংক বাংলাদেশ লি.</div>
    </td>
  </tr>
</table>

<div class="audit-footer">
  <table style="width: 100%; border-collapse: collapse;">
    <tr>
      <td style="vertical-align: middle;">
        <strong>ডিজিটাল অডিট ও ভেরিফিকেশন তথ্য:</strong><br>
        স্লট কোড: <?= e($investor['slot_code']) ?> | আবেদনকারীর IP: <?= e((string) ($investor['ip_address'] ?? 'N/A')) ?><br>
        আবেদন সময়: <?= e($investor['created_at']) ?> | অনুমোদন সময়: <?= e($investor['approved_at'] ?? '') ?><br>
        যাচাই লিংক: <?= e($verifyUrl) ?>
      </td>
      <td style="width: 72px; text-align: right; vertical-align: middle;">
        <img src="<?= $qrDataUri ?>" style="width: 66px; height: 66px;" alt="QR" />
      </td>
    </tr>
  </table>
</div>

</body>
</html>

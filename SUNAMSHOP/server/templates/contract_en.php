<?php
/** @var array $investor */
/** @var string $stampMode */
/** @var string $qrDataUri */
/** @var string $signatureDataUri */
/** @var string $verifyUrl */
?>
<!DOCTYPE html>
<html lang="en">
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
    font-size: 10pt;
    line-height: 1.55;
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
    font-size: 12pt;
    font-weight: bold;
    color: #064e3b;
  }
  .stamp-sub {
    font-size: 8.5pt;
    color: #047857;
  }
  h1 {
    text-align: center;
    font-size: 13.5pt;
    font-weight: bold;
    margin: 4px 0 10px 0;
  }
  .meta-bar, .info-table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 10px;
    font-size: 9pt;
  }
  .meta-bar td, .info-table td {
    border: 1px solid #cbd5e1;
    padding: 5px 8px;
  }
  .info-table td.lbl {
    width: 28%;
    font-weight: bold;
    background: #f8fafc;
  }
  .section-title {
    font-size: 10.5pt;
    font-weight: bold;
    color: #065f46;
    margin: 10px 0 4px 0;
    border-bottom: 1px solid #d1fae5;
    padding-bottom: 2px;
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
    font-size: 8.5pt;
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
    font-size: 8pt;
    color: #334155;
  }
</style>
</head>
<body>

<?php if ($stampMode === 'digital'): ?>
  <div class="stamp-box">
    <div class="stamp-title">BDT 300 NON-JUDICIAL DIGITAL STAMP FORMAT</div>
    <div class="stamp-sub">Supplylink Bangladesh Ltd. — Sunamshop.com Project Fund Investment Agreement</div>
  </div>
<?php endif; ?>

<h1>PROJECT INVESTMENT &amp; PARTNERSHIP AGREEMENT</h1>

<?php
  $enShareAmt = (float) ($investor['setting_per_slot_amount'] ?? $investor['paid_amount'] ?? 20000);
  $enTotalSlots = max(1, (int) ($investor['setting_total_slots'] ?? 100));
  $enTargetAmt = (float) ($investor['setting_target_amount'] ?? ($enShareAmt * $enTotalSlots));
?>
<table class="meta-bar">
  <tr>
    <td><strong>Founder Slot ID:</strong> <?= e($investor['slot_code']) ?></td>
    <td><strong>Capital Amount:</strong> BDT <?= e(number_format($enShareAmt, 0)) ?></td>
    <td><strong>Approval Date:</strong> <?= e($investor['approved_at'] ?? date('Y-m-d H:i:s')) ?></td>
  </tr>
</table>

<p>
  This Project Investment Agreement is executed on <strong><?= e(substr((string) ($investor['approved_at'] ?? date('Y-m-d')), 0, 10)) ?></strong> between:
</p>

<div class="section-title">First Party (Managing Company)</div>
<p>
  <strong>Supplylink Bangladesh Ltd.</strong> (<code>sunamshop.com</code>), represented by Chairman Md. Shukur Ali and Managing Director Shahriar Rubel (hereinafter referred to as the "First Party").
</p>

<div class="section-title">Second Party (Founder Investor &amp; Nominee)</div>
<table class="info-table">
  <tr>
    <td class="lbl">Investor Full Name</td>
    <td><?= e($investor['full_name']) ?></td>
    <td class="lbl">Father / Spouse</td>
    <td><?= e($investor['guardian_name']) ?></td>
  </tr>
  <tr>
    <td class="lbl">National ID (NID)</td>
    <td><?= e($investor['nid_number']) ?></td>
    <td class="lbl">Mobile Number</td>
    <td><?= e($investor['phone']) ?></td>
  </tr>
  <tr>
    <td class="lbl">Address</td>
    <td colspan="3"><?= e($investor['address']) ?></td>
  </tr>
  <tr>
    <td class="lbl">Nominee &amp; Relation</td>
    <td><?= e($investor['nominee_name']) ?> (<?= e($investor['nominee_relation']) ?>)</td>
    <td class="lbl">Nominee NID / Phone</td>
    <td><?= e($investor['nominee_nid_phone']) ?></td>
  </tr>
  <tr>
    <td class="lbl">Payment Reference</td>
    <td colspan="3"><?= e(strtoupper((string) ($investor['payment_method'] ?? 'N/A'))) ?> — <strong><?= e($investor['transaction_id'] ?? 'N/A') ?></strong></td>
  </tr>
</table>

<div class="section-title">Key Terms &amp; Conditions</div>
<ol>
  <li><strong>One Family, One Slot Policy:</strong> Under the BDT <?= e(number_format($enTargetAmt, 0)) ?> community super-shop project fund across <?= e((string) $enTotalSlots) ?> selected families, the Second Party holds one verified slot (<code><?= e($investor['slot_code']) ?></code>) against an investment of BDT <?= e(number_format($enShareAmt, 0)) ?>.</li>
  <li><strong>Phase-Based Profit &amp; Shopper Bonus Distribution (80:20 / 60:40):</strong> Under <strong>Phase 1 (80:20 Protection)</strong> until cumulative distributed investor pool reaches BDT <?= e(number_format($enTargetAmt, 0)) ?>, net profit is allocated 50% fixed equally across active slots, 30% as a shopping-linked bonus, and 20% to the Company. Under <strong>Phase 2 (60:40 Permanent)</strong> thereafter, net profit is allocated 50% fixed, 10% shopper bonus, and 40% to the Company. Unallocated shopper bonus (if no investor purchases occur in a period) reverts to the Company share.</li>
  <li><strong>No Flat Discount Policy:</strong> Per official company agreement (Clause 9), there is no flat 2% discount on purchases; investor benefits are distributed via the approved phase-based profit-sharing &amp; shopper bonus model.</li>
  <li><strong>2-Year Lock-In Period:</strong> To ensure operational stability, the invested principal of BDT <?= e(number_format($enShareAmt, 0)) ?> is subject to a minimum lock-in period of 24 months from launch.</li>
  <li><strong>Nominee Succession:</strong> In the event of the Investor's demise or incapacity, the designated nominee <strong><?= e($investor['nominee_name']) ?></strong> shall succeed to all financial rights and benefits under this agreement.</li>
</ol>

<table class="sig-table">
  <tr>
    <td>
      <?php if ($signatureDataUri !== ''): ?>
        <img src="<?= $signatureDataUri ?>" style="height: 44px; max-width: 150px;" alt="Investor Signature" />
      <?php endif; ?>
      <div class="sig-line">Second Party Signature<br><?= e($investor['full_name']) ?></div>
    </td>
    <td>
      <div style="height: 44px;"></div>
      <div class="sig-line">Shahriar Rubel<br>Managing Director, Supplylink Bangladesh Ltd.</div>
    </td>
    <td>
      <div style="height: 44px;"></div>
      <div class="sig-line">Md. Shukur Ali<br>Chairman, Supplylink Bangladesh Ltd.</div>
    </td>
  </tr>
</table>

<div class="audit-footer">
  <table style="width: 100%; border-collapse: collapse;">
    <tr>
      <td style="vertical-align: middle;">
        <strong>Digital Audit &amp; Verification Record:</strong><br>
        Slot: <?= e($investor['slot_code']) ?> | Applicant IP: <?= e((string) ($investor['ip_address'] ?? 'N/A')) ?><br>
        Submitted: <?= e($investor['created_at']) ?> | Approved: <?= e($investor['approved_at'] ?? '') ?><br>
        Verify URL: <?= e($verifyUrl) ?>
      </td>
      <td style="width: 72px; text-align: right; vertical-align: middle;">
        <img src="<?= $qrDataUri ?>" style="width: 66px; height: 66px;" alt="QR" />
      </td>
    </tr>
  </table>
</div>

</body>
</html>

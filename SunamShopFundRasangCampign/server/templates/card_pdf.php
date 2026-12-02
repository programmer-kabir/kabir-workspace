<?php
/** @var array $investor */
/** @var string $qrDataUri */
?>
<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8">
<style>
  @page {
    margin: 6mm;
  }
  body {
    font-family: bengali, sans-serif;
    margin: 0;
    padding: 0;
  }
  .card {
    background: #062e24;
    color: #ffffff;
    border: 2px solid #f5c451;
    border-radius: 10px;
    padding: 14px 16px;
  }
  .top-table {
    width: 100%;
    border-collapse: collapse;
    border-bottom: 1.5px solid #f5c451;
    padding-bottom: 6px;
    margin-bottom: 10px;
  }
  .brand {
    font-size: 14pt;
    font-weight: bold;
    color: #ffffff;
  }
  .sub {
    font-size: 8pt;
    color: #f5c451;
  }
  .badge {
    text-align: right;
    font-size: 9.5pt;
    font-weight: bold;
    color: #34d399;
  }
  .body-table {
    width: 100%;
    border-collapse: collapse;
  }
  .lbl {
    font-size: 7.5pt;
    color: #a7f3d0;
    text-transform: uppercase;
  }
  .slot {
    font-size: 16pt;
    font-weight: bold;
    color: #f5c451;
    margin-bottom: 6px;
  }
  .name {
    font-size: 12pt;
    font-weight: bold;
    color: #ffffff;
    margin-bottom: 6px;
  }
  .meta {
    font-size: 8.5pt;
    color: #e2e8f0;
  }
  .qr-box {
    background: #ffffff;
    padding: 5px;
    border-radius: 6px;
    text-align: center;
    width: 82px;
  }
  .qr-lbl {
    font-size: 6.5pt;
    font-weight: bold;
    color: #0f172a;
    margin-top: 2px;
  }
</style>
</head>
<body>
<div class="card">
  <table class="top-table">
    <tr>
      <td>
        <div class="brand">SUNAMSHOP.COM</div>
        <div class="sub">Supplylink Bangladesh Ltd. • Founder Membership Card</div>
      </td>
      <td class="badge">5% LIFETIME DISCOUNT</td>
    </tr>
  </table>

  <table class="body-table">
    <tr>
      <td style="vertical-align: top;">
        <div class="lbl">Founder Slot ID</div>
        <div class="slot"><?= e($investor['slot_code']) ?></div>

        <div class="lbl">Investor Name</div>
        <div class="name"><?= e($investor['full_name']) ?></div>

        <div class="meta">
          বিনিয়োগ: ৳ ২০,০০০ • ০.৬% নিট লাভ শেয়ার<br>
          মোবাইল: <?= e($investor['phone']) ?> • <strong>VERIFIED &amp; ACTIVE</strong>
        </div>
      </td>
      <td style="width: 92px; text-align: right; vertical-align: middle;">
        <div class="qr-box">
          <img src="<?= $qrDataUri ?>" style="width: 76px; height: 76px;" alt="QR" />
          <div class="qr-lbl">SCAN TO VERIFY</div>
        </div>
      </td>
    </tr>
  </table>
</div>
</body>
</html>

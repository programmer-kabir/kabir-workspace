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
    margin: 0mm;
    background-color: #062e24;
  }
  html, body {
    margin: 0;
    padding: 0;
    background-color: #062e24;
    color: #ffffff;
    font-family: bengali, sans-serif;
  }
  .header-band {
    background-color: #0a4837;
    border-bottom: 1.2mm solid #f5c451;
    padding: 4.5mm 7mm 3.8mm 7mm;
  }
  .top-table {
    width: 100%;
    border-collapse: collapse;
  }
  .brand {
    font-size: 14.5pt;
    font-weight: bold;
    color: #ffffff;
    line-height: 1.15;
  }
  .sub {
    font-size: 8pt;
    color: #f5c451;
    padding-top: 1mm;
  }
  .badge {
    text-align: right;
    vertical-align: middle;
    font-size: 9.5pt;
    font-weight: bold;
    color: #34d399;
  }
  .content-wrap {
    padding: 5mm 7mm 4mm 7mm;
    background-color: #062e24;
  }
  .body-table {
    width: 100%;
    border-collapse: collapse;
  }
  .lbl {
    font-size: 7pt;
    color: #b4d2c6;
    text-transform: uppercase;
    padding-bottom: 0.5mm;
  }
  .slot {
    font-size: 17pt;
    font-weight: bold;
    color: #f5c451;
    line-height: 1.1;
    padding-bottom: 3mm;
  }
  .name {
    font-size: 12.5pt;
    font-weight: bold;
    color: #ffffff;
    line-height: 1.25;
    padding-bottom: 3mm;
  }
  .share {
    font-size: 9.5pt;
    font-weight: bold;
    color: #ffffff;
    padding-bottom: 3mm;
  }
  .status {
    font-size: 9pt;
    font-weight: bold;
    color: #34d399;
  }
  .qr-card {
    width: 40mm;
    background-color: #ffffff;
    border-collapse: collapse;
    margin-left: auto;
  }
  .qr-card td {
    background-color: #ffffff;
    text-align: center;
    padding: 2.5mm 2.5mm 2mm 2.5mm;
  }
  .qr-lbl {
    font-size: 7pt;
    font-weight: bold;
    color: #0f172a;
    padding-top: 1.5mm;
  }
  .footer-note {
    font-size: 7pt;
    color: #b4d2c6;
    padding-top: 3.5mm;
  }
</style>
</head>
<body>
<div class="header-band">
  <table class="top-table">
    <tr>
      <td>
        <div class="brand">SUNAMSHOP.COM</div>
        <div class="sub">SUPPLYLINK BANGLADESH LTD. &nbsp;|&nbsp; FOUNDER INVESTOR CARD</div>
      </td>
      <td class="badge">VERIFIED INVESTOR</td>
    </tr>
  </table>
</div>

<div class="content-wrap">
  <table class="body-table">
    <tr>
      <td style="vertical-align: top; padding-right: 4mm;">
        <div class="lbl">FOUNDER SLOT ID</div>
        <div class="slot"><?= e($investor['slot_code']) ?></div>

        <div class="lbl">INVESTOR NAME</div>
        <div class="name"><?= e($investor['full_name']) ?></div>

        <?php
          $cardShareAmt = (float) ($investor['setting_per_slot_amount'] ?? $investor['paid_amount'] ?? 20000);
        ?>
        <div class="lbl">INVESTMENT &amp; PROFIT SHARE</div>
        <div class="share">BDT <?= e(number_format($cardShareAmt, 0)) ?> &nbsp;&bull;&nbsp; Phase 1 (80:20) / Phase 2 (60:40)</div>

        <div class="lbl">MOBILE &amp; STATUS</div>
        <div class="status"><?= e($investor['phone']) ?> &nbsp;&bull;&nbsp; VERIFIED &amp; ACTIVE</div>
      </td>
      <td style="width: 44mm; text-align: right; vertical-align: middle;">
        <table class="qr-card">
          <tr>
            <td>
              <img src="<?= $qrDataUri ?>" style="width: 35mm; height: 35mm;" alt="QR" />
              <div class="qr-lbl">SCAN TO VERIFY</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>

  <div class="footer-note">
    Scan QR code at Sunamshop.com counter to verify founder investor membership.
  </div>
</div>
</body>
</html>

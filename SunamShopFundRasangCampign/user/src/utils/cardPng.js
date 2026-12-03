import { apiUrl } from './api';

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

/**
 * Renders and downloads a crisp 1500x900 PNG Membership Card on the client canvas
 * so Bengali Unicode text uses full browser HarfBuzz shaping (no broken vowel signs).
 */
export async function downloadMembershipCardPng(investor) {
  const qrRes = await fetch(apiUrl('/api/documents/card.php?format=qr'), {
    method: 'GET',
    credentials: 'include',
  });
  if (!qrRes.ok) {
    throw new Error('কার্ডের QR কোড লোড করা যায়নি।');
  }

  const qrBlob = await qrRes.blob();
  const qrUrl = URL.createObjectURL(qrBlob);

  try {
    const qrImage = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('QR ইমেজ ডিকোড করা যায়নি।'));
      img.src = qrUrl;
    });

    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const W = 1500;
    const H = 900;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('ক্যানভাস তৈরি করা যায়নি।');
    }

    // Full-bleed dark emerald background
    ctx.fillStyle = '#062E24';
    ctx.fillRect(0, 0, W, H);

    // Header band
    ctx.fillStyle = '#0A4837';
    ctx.fillRect(0, 0, W, 188);

    // Gold divider strip
    ctx.fillStyle = '#F5C451';
    ctx.fillRect(0, 183, W, 8);

    // Header texts
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 40px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('SUNAMSHOP.COM', 72, 86);

    ctx.fillStyle = '#F5C451';
    ctx.font = '600 22px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('SUPPLYLINK BANGLADESH LTD.  |  FOUNDER INVESTOR CARD', 72, 138);

    ctx.fillStyle = '#34D399';
    ctx.font = '700 26px "Hind Siliguri", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('5% LIFETIME DISCOUNT', W - 72, 102);
    ctx.textAlign = 'left';

    // Left details column
    const leftX = 72;
    const leftMaxW = 880;

    ctx.fillStyle = '#B4D2C6';
    ctx.font = '600 21px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('FOUNDER SLOT ID', leftX, 276);

    ctx.fillStyle = '#F5C451';
    ctx.font = '700 54px "JetBrains Mono", monospace';
    ctx.fillText(String(investor.slot_code || ''), leftX, 344);

    ctx.fillStyle = '#B4D2C6';
    ctx.font = '600 21px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('INVESTOR NAME', leftX, 428);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 38px "Hind Siliguri", system-ui, sans-serif';
    const safeName = fitText(ctx, String(investor.full_name || ''), leftMaxW);
    ctx.fillText(safeName, leftX, 484);

    ctx.fillStyle = '#B4D2C6';
    ctx.font = '600 21px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('INVESTMENT & SHARE', leftX, 570);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 29px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('BDT 20,000  •  0.6% Net Profit Share', leftX, 620);

    ctx.fillStyle = '#B4D2C6';
    ctx.font = '600 21px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('MOBILE & STATUS', leftX, 704);

    ctx.fillStyle = '#34D399';
    ctx.font = '700 28px "JetBrains Mono", "Hind Siliguri", monospace';
    ctx.fillText(`${investor.phone || ''}  •  VERIFIED & ACTIVE`, leftX, 752);

    ctx.fillStyle = '#B4D2C6';
    ctx.font = '500 20px "Hind Siliguri", system-ui, sans-serif';
    ctx.fillText('Scan QR code at Sunamshop.com counter to verify 5% flat discount eligibility.', leftX, 840);

    // Right QR Card Box
    const boxX = 1005;
    const boxY = 248;
    const boxW = 423;
    const boxH = 490;
    ctx.fillStyle = '#FFFFFF';
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 24);
    ctx.fill();

    const qrSize = 370;
    const qrX = boxX + (boxW - qrSize) / 2;
    const qrY = boxY + 28;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(qrImage, qrX, qrY, qrSize, qrSize);
    ctx.imageSmoothingEnabled = true;

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 22px "Hind Siliguri", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SCAN TO VERIFY', boxX + boxW / 2, boxY + boxH - 34);

    const pngBlob = await new Promise((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('PNG তৈরি করা যায়নি।'))),
        'image/png'
      );
    });

    const downloadUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = `Sunamshop-Card-${investor.slot_code || 'Founder'}.png`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);
  } finally {
    URL.revokeObjectURL(qrUrl);
  }
}

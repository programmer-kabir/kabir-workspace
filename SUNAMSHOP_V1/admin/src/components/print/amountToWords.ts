const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function under1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} Hundred`);
    n %= 100;
  }
  if (n >= 20) {
    parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : ''));
  } else if (n > 0) {
    parts.push(ONES[n]);
  }
  return parts.join(' ');
}

function intToWordsInternational(num: number): string {
  if (num === 0) return 'Zero';
  const scales = ['', 'Thousand', 'Million', 'Billion'];
  const parts: string[] = [];
  let i = 0;
  let n = num;
  while (n > 0 && i < scales.length) {
    const chunk = n % 1000;
    if (chunk > 0) {
      parts.unshift(`${under1000(chunk)}${scales[i] ? ` ${scales[i]}` : ''}`);
    }
    n = Math.floor(n / 1000);
    i++;
  }
  return parts.join(' ');
}

function intToWordsIndian(num: number): string {
  if (num === 0) return 'Zero';
  const parts: string[] = [];
  let n = num;
  const crore = Math.floor(n / 10000000);
  if (crore > 0) {
    parts.push(`${intToWordsIndian(crore)} Crore`);
    n %= 10000000;
  }
  const lakh = Math.floor(n / 100000);
  if (lakh > 0) {
    parts.push(`${under1000(lakh)} Lakh`);
    n %= 100000;
  }
  const thousand = Math.floor(n / 1000);
  if (thousand > 0) {
    parts.push(`${under1000(thousand)} Thousand`);
    n %= 1000;
  }
  if (n > 0) {
    parts.push(under1000(n));
  }
  return parts.join(' ');
}

export function amountToWords(amount: number, format: string = 'international'): string {
  const safe = Math.max(0, Number.isFinite(amount) ? amount : 0);
  const whole = Math.floor(safe);
  const paisa = Math.round((safe - whole) * 100);
  const convert = format === 'indian' ? intToWordsIndian : intToWordsInternational;
  const base = `${convert(whole)} Taka`;
  if (paisa > 0) {
    return `${base} and ${convert(paisa)} Paisa Only`;
  }
  return `${base} Only`;
}

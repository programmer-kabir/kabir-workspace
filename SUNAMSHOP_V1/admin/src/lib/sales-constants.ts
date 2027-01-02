export const PAYMENT_METHODS: [string, string][] = [
  ['cash', 'ক্যাশ (Cash)'],
  ['bkash', 'বিকাশ (bKash)'],
  ['nagad', 'নগদ (Nagad)'],
  ['card', 'কার্ড (Card)'],
  ['cheque', 'চেক (Cheque)'],
  ['bank_transfer', 'ব্যাংক ট্রান্সফার'],
  ['advance', 'Advance'],
  ['other', 'অন্যান্য (Other)'],
  ['custom_pay_1', 'Custom Payment 1'],
  ['custom_pay_2', 'Custom Payment 2'],
  ['custom_pay_3', 'Custom Payment 3'],
  ['custom_pay_4', 'Custom Payment 4'],
  ['custom_pay_5', 'Custom Payment 5'],
  ['custom_pay_6', 'Custom Payment 6'],
  ['custom_pay_7', 'Custom Payment 7'],
];

export const DELIVERY_STATUSES: [string, string][] = [
  ['ordered', 'অর্ডার করা হয়েছে (Ordered)'],
  ['packed', 'Packed'],
  ['shipped', 'Shipped'],
  ['delivered', 'Delivered'],
  ['cancelled', 'বাতিল (Cancelled)'],
  ['returned', 'Returned'],
  ['pending', 'পেন্ডিং (Pending)'],
  ['partial', 'Partial Delivered'],
];

export function paymentMethodLabel(key: string): string {
  return PAYMENT_METHODS.find(([k]) => k === key)?.[1] ?? key;
}

export function deliveryStatusLabel(key: string): string {
  return DELIVERY_STATUSES.find(([k]) => k === key)?.[1] ?? key;
}

/**
 * Convert numeric BDT amount to English words for Expense & Invoice summaries.
 */
export function amountInWords(num: number): string {
  const n = Math.floor(Math.max(0, num));
  if (n === 0) return 'Zero Taka Only';

  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const twoDigits = (x: number): string => {
    if (x < 20) return ones[x];
    return tens[Math.floor(x / 10)] + (x % 10 ? ' ' + ones[x % 10] : '');
  };

  const threeDigits = (x: number): string => {
    if (x === 0) return '';
    if (x < 100) return twoDigits(x);
    return ones[Math.floor(x / 100)] + ' Hundred' + (x % 100 ? ' ' + twoDigits(x % 100) : '');
  };

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;

  if (crore) parts.push(threeDigits(crore) + ' Crore');
  if (lakh) parts.push(twoDigits(lakh) + ' Lakh');
  if (thousand) parts.push(twoDigits(thousand) + ' Thousand');
  if (rest) parts.push(threeDigits(rest));

  const paisa = Math.round((num - n) * 100);
  const decPart = paisa > 0 ? ` and ${twoDigits(paisa)} Paisa` : '';
  return `${parts.join(' ')} Taka${decPart} Only`;
}

/**
 * Parses common EAN-13 weighing scale barcode (e.g. prefix 20/21 + 5-digit SKU + 5-digit weight in grams/1000 + check digit).
 */
export function parseWeighingBarcode(raw: string): { sku: string; weightQty: number } | null {
  const code = raw.trim();
  if (/^(20|21|22|23|24|25|26|27|28|29)\d{11}$/.test(code)) {
    const skuPart = code.slice(2, 7);
    const weightGrams = parseInt(code.slice(7, 12), 10);
    if (weightGrams > 0) {
      return { sku: skuPart, weightQty: Number((weightGrams / 1000).toFixed(3)) };
    }
  }
  return null;
}

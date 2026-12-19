const bnDigits = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(value) {
  return String(value).replace(/\d/g, (d) => bnDigits[Number(d)]);
}

export function formatBdt(amount) {
  const num = Math.round(Number(amount) || 0);
  return '৳ ' + toBnDigits(num.toLocaleString('en-IN'));
}

export function formatFileSize(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

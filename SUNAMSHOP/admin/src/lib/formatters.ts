export interface MoneyFormatConfig {
  symbol: string;
  placement: 'before' | 'after';
  precision: number;
}

let activeMoneyConfig: MoneyFormatConfig = {
  symbol: '৳',
  placement: 'before',
  precision: 2,
};

export function setMoneyFormatConfig(config: Partial<MoneyFormatConfig>): void {
  const precision =
    typeof config.precision === 'number' && Number.isFinite(config.precision)
      ? Math.min(4, Math.max(0, Math.round(config.precision)))
      : activeMoneyConfig.precision;
  activeMoneyConfig = {
    symbol: config.symbol?.trim() || '৳',
    placement: config.placement === 'after' ? 'after' : 'before',
    precision,
  };
}

export function formatBDT(amount: number, symbol?: string): string {
  const sym = symbol !== undefined && symbol !== '' ? symbol : activeMoneyConfig.symbol;
  const numeric = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: activeMoneyConfig.precision,
    maximumFractionDigits: activeMoneyConfig.precision,
  }).format(numeric);
  return activeMoneyConfig.placement === 'after'
    ? `${formatted} ${sym}`
    : `${sym} ${formatted}`;
}

export function formatHeaderDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).formatToParts(date);
  const day = parts.find((p) => p.type === 'day')?.value ?? '';
  const month = parts.find((p) => p.type === 'month')?.value ?? '';
  const year = parts.find((p) => p.type === 'year')?.value ?? '';
  return day && month && year ? `${day}, ${month} ${year}` : date.toDateString();
}

function parseSqlDate(value: string | Date | null | undefined): Date | null {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const raw = String(value).trim();
  if (!raw) return null;
  // Treat MySQL 'YYYY-MM-DD' or 'YYYY-MM-DD HH:MM:SS' as Asia/Dhaka (+06:00)
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? `${raw}T00:00:00+06:00`
    : /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}(:\d{2})?$/.test(raw)
      ? `${raw.replace(/\s+/, 'T')}+06:00`
      : raw;
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function toLocalDateInput(value?: string | Date | null): string {
  const d = value ? parseSqlDate(value) ?? new Date() : new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Dhaka',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${day}`;
}

export function toLocalDateTimeInput(value?: string | Date | null): string {
  const d = value ? parseSqlDate(value) ?? new Date() : new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Dhaka',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value ?? '1970';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  const rawH = parts.find((p) => p.type === 'hour')?.value ?? '00';
  const h = rawH === '24' ? '00' : rawH;
  const min = parts.find((p) => p.type === 'minute')?.value ?? '00';
  return `${y}-${m}-${day}T${h}:${min}`;
}

export function formatBDDate(value: string | Date | null | undefined): string {
  const d = parseSqlDate(value);
  if (!d) return value ? String(value) : '-';
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(d);
}

export function formatBDDateTime(
  value: string | Date | null | undefined
): { date: string; time: string; full: string } {
  const d = parseSqlDate(value);
  if (!d) {
    const fallback = value ? String(value) : '-';
    return { date: fallback, time: '', full: fallback };
  }
  const date = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(d);
  const time = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Dhaka',
  }).format(d);
  return { date, time, full: `${date}, ${time}` };
}

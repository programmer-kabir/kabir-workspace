export interface SchemeRow {
  id: number;
  name: string;
  scheme_type: 'blank' | 'year';
  prefix: string;
  start_number: number;
  invoice_count: number;
  total_digits: number;
  is_default: number;
}

export interface LayoutRow {
  id: number;
  name: string;
  design: 'classic' | 'elegant' | 'detailed' | 'columnize_taxes' | 'slim' | 'slim2';
  is_default: number;
}

export const DESIGN_LABELS: [LayoutRow['design'], string][] = [
  ['classic', 'Classic (For normal printer)'],
  ['elegant', 'Elegant'],
  ['detailed', 'Detailed'],
  ['columnize_taxes', 'Columnize Taxes'],
  ['slim', 'Slim (For Thermal Line Printer 80mm)'],
  ['slim2', 'Slim 2 (Recommended for 80/58mm)'],
];

export function formatSchemePreview(
  s: Pick<SchemeRow, 'scheme_type' | 'prefix' | 'start_number' | 'total_digits'>
) {
  const dig = Math.max(4, Math.min(10, Number(s.total_digits || 4)));
  const num = String(Number(s.start_number || 0)).padStart(dig, '0');
  return s.scheme_type === 'year' ? `${new Date().getFullYear()}-${num}` : `${s.prefix ?? ''}${num}`;
}

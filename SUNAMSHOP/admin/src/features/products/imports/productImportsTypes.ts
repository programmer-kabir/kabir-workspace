export interface ImportProductDraft {
  id: string;
  name: string;
  name_en: string;
  sku: string;
  unit: string;
  category: string;
  sub_category: string;
  purchase_price: string;
  sell_price: string;
  opening_stock: string;
  alert_quantity: string;
  description: string;
  description_en: string;
  brand_id: string;
  warranty_id: string;
  tax_id: string;
  product_type: 'single' | 'variable';
  tax_type: 'exclusive' | 'inclusive';
  enable_stock: boolean;
  not_for_selling: boolean;
  imageFile: File | null;
  previewUrl: string | null;
  image_url: string;
}

export interface ProductImportMeta {
  units: { id: number; actual_name: string; short_name: string }[];
  categories: { id: number; name: string; parent_id: number }[];
  brands: { id: number; name: string }[];
  warranties: { id: number; name: string }[];
  tax_rates: { id: number; name: string; amount: string }[];
  locations: { id: number; name: string }[];
}

export function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cur);
      cur = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && next === '\n') i++;
      row.push(cur);
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur !== '' || row.length > 0) {
    row.push(cur);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }
  return rows;
}

export function mapCsvRowsToDrafts(
  rows: string[][],
  meta?: ProductImportMeta
): ImportProductDraft[] {
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (key: string) => headers.indexOf(key);

  return rows
    .slice(1)
    .map((r, i) => {
      const rawUnit = (r[idx('unit')] ?? 'Pc').trim();
      const rawCat = (r[idx('category')] ?? '').trim();
      const rawSub = (r[idx('sub_category')] ?? '').trim();

      const matchedUnit = meta?.units?.find(
        (u) =>
          u.short_name.toLowerCase() === rawUnit.toLowerCase() ||
          u.actual_name.toLowerCase() === rawUnit.toLowerCase()
      );
      const matchedCat = meta?.categories?.find(
        (c) =>
          c.parent_id === 0 &&
          rawCat !== '' &&
          c.name.toLowerCase().includes(rawCat.toLowerCase())
      );
      const matchedSub = meta?.categories?.find(
        (c) =>
          c.parent_id > 0 &&
          rawSub !== '' &&
          c.name.toLowerCase().includes(rawSub.toLowerCase())
      );

      const rawImgUrl = (r[idx('image')] ?? r[idx('image_url')] ?? '').trim();

      return {
        id: `${Date.now()}-${i}`,
        name: (r[idx('name')] ?? '').trim(),
        name_en: (r[idx('name_en')] ?? '').trim(),
        sku: (r[idx('sku')] ?? '').trim(),
        unit: matchedUnit?.short_name ?? rawUnit,
        category: matchedCat?.name ?? rawCat,
        sub_category: matchedSub?.name ?? rawSub,
        purchase_price: (r[idx('purchase_price')] ?? '0').trim(),
        sell_price: (r[idx('sell_price')] ?? r[idx('selling_price')] ?? '0').trim(),
        opening_stock: (r[idx('opening_stock')] ?? '0').trim(),
        alert_quantity: (r[idx('alert_quantity')] ?? '10').trim(),
        description: (r[idx('description')] ?? '').trim(),
        description_en: (r[idx('description_en')] ?? '').trim(),
        brand_id: '',
        warranty_id: '',
        tax_id: '',
        product_type: 'single' as const,
        tax_type: 'exclusive' as const,
        enable_stock: true,
        not_for_selling: false,
        imageFile: null,
        previewUrl: /^https?:\/\//i.test(rawImgUrl) ? rawImgUrl : null,
        image_url: rawImgUrl,
      };
    })
    .filter((d) => d.name !== '');
}

export function getMissingDraftFields(
  d: ImportProductDraft,
  meta?: ProductImportMeta
): string[] {
  const missing: string[] = [];
  if (!d.name.trim()) missing.push('name');
  if (!(Number(d.sell_price) > 0)) missing.push('sell_price');
  if (!d.unit.trim()) missing.push('unit');
  const hasCat = Boolean(
    meta?.categories?.some(
      (c) =>
        c.parent_id === 0 &&
        d.category !== '' &&
        c.name.toLowerCase() === d.category.toLowerCase()
    )
  );
  if (!hasCat) missing.push('category');
  const hasSub = Boolean(
    meta?.categories?.some(
      (c) =>
        c.parent_id > 0 &&
        d.sub_category !== '' &&
        c.name.toLowerCase() === d.sub_category.toLowerCase()
    )
  );
  if (!hasSub) missing.push('sub_category');
  if (!(Number(d.purchase_price) > 0)) missing.push('purchase_price');
  if (d.opening_stock.trim() === '') missing.push('opening_stock');
  return missing;
}

import { apiRequest } from '../../../lib/api';
import type { ImportProductDraft, ProductImportMeta } from './productImportsTypes';

export function matchDraftsWithMeta(
  prev: ImportProductDraft[],
  meta: ProductImportMeta
): ImportProductDraft[] {
  return prev.map((d) => {
    const matchedUnit = meta.units?.find(
      (u) =>
        u.short_name.toLowerCase() === d.unit.toLowerCase() ||
        u.actual_name.toLowerCase() === d.unit.toLowerCase()
    );
    const matchedCat =
      d.category.trim() !== ''
        ? meta.categories?.find(
            (c) => c.parent_id === 0 && c.name.toLowerCase() === d.category.trim().toLowerCase()
          ) ??
          meta.categories?.find(
            (c) => c.parent_id === 0 && c.name.toLowerCase().includes(d.category.trim().toLowerCase())
          )
        : undefined;
    const matchedSub =
      d.sub_category.trim() !== ''
        ? meta.categories?.find(
            (c) =>
              c.parent_id > 0 &&
              (!matchedCat || c.parent_id === matchedCat.id) &&
              c.name.toLowerCase() === d.sub_category.trim().toLowerCase()
          ) ??
          meta.categories?.find(
            (c) =>
              c.parent_id > 0 &&
              (!matchedCat || c.parent_id === matchedCat.id) &&
              c.name.toLowerCase().includes(d.sub_category.trim().toLowerCase())
          )
        : undefined;
    return {
      ...d,
      unit: matchedUnit?.short_name ?? d.unit,
      category: matchedCat?.name ?? d.category,
      sub_category: matchedSub?.name ?? d.sub_category,
    };
  });
}

export async function saveImportDrafts(
  drafts: ImportProductDraft[],
  meta: ProductImportMeta | undefined,
  onProgress: (done: number, total: number) => void
): Promise<{ savedCount: number; failed: Array<{ name: string; error: string }> }> {
  const defaultUnitId = meta?.units?.[0]?.id ?? 1;
  const defaultLocId = meta?.locations?.[0]?.id ?? 1;
  let savedCount = 0;
  const failed: Array<{ name: string; error: string }> = [];

  for (let i = 0; i < drafts.length; i++) {
    const d = drafts[i];
    const matchedUnit = meta?.units?.find(
      (u) =>
        u.short_name.toLowerCase() === d.unit.toLowerCase() ||
        u.actual_name.toLowerCase() === d.unit.toLowerCase()
    );
    const matchedCat =
      d.category.trim() !== ''
        ? meta?.categories?.find(
            (c) => c.parent_id === 0 && c.name.toLowerCase() === d.category.trim().toLowerCase()
          ) ??
          meta?.categories?.find(
            (c) => c.parent_id === 0 && c.name.toLowerCase().includes(d.category.trim().toLowerCase())
          )
        : undefined;
    const matchedSub =
      d.sub_category.trim() !== ''
        ? meta?.categories?.find(
            (c) =>
              c.parent_id > 0 &&
              (!matchedCat || c.parent_id === matchedCat.id) &&
              c.name.toLowerCase() === d.sub_category.trim().toLowerCase()
          ) ??
          meta?.categories?.find(
            (c) =>
              c.parent_id > 0 &&
              (!matchedCat || c.parent_id === matchedCat.id) &&
              c.name.toLowerCase().includes(d.sub_category.trim().toLowerCase())
          )
        : undefined;
    const pp = Number(d.purchase_price) || 0;
    const sp = Number(d.sell_price) || 0;
    const profitPct = pp > 0 ? (((sp - pp) / pp) * 100).toFixed(2) : '0';

    const customFields: Record<string, string> = {};
    if (d.custom_field_1?.trim()) customFields.custom_field_1 = d.custom_field_1.trim();
    if (d.custom_field_2?.trim()) customFields.custom_field_2 = d.custom_field_2.trim();
    if (d.custom_field_3?.trim()) customFields.custom_field_3 = d.custom_field_3.trim();
    if (d.custom_field_4?.trim()) customFields.custom_field_4 = d.custom_field_4.trim();

    const payload = {
      name: d.name,
      name_en: d.name_en,
      sku: d.sku || undefined,
      barcode_type: d.barcode_type || 'C128',
      unit_id: matchedUnit?.id ?? defaultUnitId,
      category_id: matchedCat?.id ?? null,
      sub_category_id: matchedSub?.id ?? null,
      enable_stock: d.enable_stock ? 1 : 0,
      not_for_selling: d.not_for_selling ? 1 : 0,
      brand_id: d.brand_id ? Number(d.brand_id) : null,
      alert_quantity: Number(d.alert_quantity) || 0,
      opening_stock: Number(d.opening_stock) || 0,
      location_ids: [defaultLocId],
      type: d.product_type,
      tax_id: d.tax_id ? Number(d.tax_id) : null,
      tax_type: d.tax_type,
      warranty_id: d.warranty_id ? Number(d.warranty_id) : null,
      default_purchase_price: pp,
      profit_percent: Number(profitPct),
      default_sell_price: sp,
      description: d.description,
      description_en: d.description_en,
      ...(Object.keys(customFields).length > 0 ? { custom_fields: customFields } : {}),
      ...(d.imageFile ? {} : d.image_url.trim() ? { image_url: d.image_url.trim() } : {}),
    };

    try {
      const fd = new FormData();
      fd.append('payload', JSON.stringify(payload));
      if (d.imageFile) fd.append('image', d.imageFile);
      await apiRequest('/products/create', { method: 'POST', body: fd });
      savedCount++;
    } catch (err) {
      failed.push({
        name: d.name || `Row #${i + 1}`,
        error: err instanceof Error ? err.message : 'Failed to save product',
      });
    }
    onProgress(i + 1, drafts.length);
  }

  return { savedCount, failed };
}

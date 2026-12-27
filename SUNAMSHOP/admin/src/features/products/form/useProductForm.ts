import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, API_ORIGIN } from '../../../lib/api';
import { useLuxuryToast } from '../../../components/ui/LuxuryToast';
import type { ComboItemRow, ProductMeta, VariationRow } from './productFormTypes';

export function useProductForm(isBn: boolean, id?: string) {
  const isEdit = !!id;
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: metaRes } = useQuery({
    queryKey: ['admin-products-meta'],
    queryFn: () => apiRequest<{ meta: ProductMeta }>('/products/list'),
  });

  const { data: detailRes } = useQuery({
    queryKey: ['admin-product-detail', id],
    queryFn: () =>
      apiRequest<{
        product: Record<string, unknown>;
        variations: Record<string, unknown>[];
        location_ids: number[];
        combo_items?: Array<Record<string, unknown>>;
      }>(`/products/show?id=${id}`),
    enabled: isEdit,
  });

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [barcodeType, setBarcodeType] = useState('C128');
  const [unitId, setUnitId] = useState('');
  const [subUnitIds, setSubUnitIds] = useState<number[]>([]);
  const [brandId, setBrandId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [locationIds, setLocationIds] = useState<number[]>([]);
  const [enableStock, setEnableStock] = useState(true);
  const [enableImei, setEnableImei] = useState(false);
  const [alertQty, setAlertQty] = useState('0');
  const [notForSelling, setNotForSelling] = useState(false);
  const [type, setType] = useState('single');
  const [taxId, setTaxId] = useState('');
  const [taxType, setTaxType] = useState('exclusive');
  const [warrantyId, setWarrantyId] = useState('');
  const [weight, setWeight] = useState('');
  const [rack, setRack] = useState('');
  const [rowPos, setRowPos] = useState('');
  const [position, setPosition] = useState('');
  const [expiryPeriod, setExpiryPeriod] = useState('');
  const [expiryPeriodType, setExpiryPeriodType] = useState('');
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [brochureFile, setBrochureFile] = useState<File | null>(null);
  const [existingBrochure, setExistingBrochure] = useState<string | null>(null);
  const [removeBrochure, setRemoveBrochure] = useState(false);
  const [comboItems, setComboItems] = useState<ComboItemRow[]>([]);
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [marginPercent, setMarginPercent] = useState('25.00');
  const [sellPrice, setSellPrice] = useState('0');
  const [openingStock, setOpeningStock] = useState('0');
  const [variations, setVariations] = useState<VariationRow[]>([
    { name: 'Default', sub_sku: '', default_purchase_price: '0', profit_percent: '25.00', default_sell_price: '0', opening_stock: '0' },
  ]);
  const [nameEn, setNameEn] = useState('');
  const [description, setDescription] = useState('');
  const [descriptionEn, setDescriptionEn] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [isDraggingImage, setIsDraggingImage] = useState(false);
  const [existingImage, setExistingImage] = useState<string | null>(null);
  const { toast, clear, success, error: showToastError } = useLuxuryToast();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const meta = metaRes?.meta;
  const taxRate = (() => {
    if (!taxId || !meta?.tax_rates) return 0;
    const found = meta.tax_rates.find((t) => String(t.id) === taxId);
    return found ? Number(found.amount || 0) : 0;
  })();

  useEffect(() => {
    if (isEdit) return;
    setName('');
    setSku('');
    setBarcodeType('C128');
    setSubUnitIds([]);
    setBrandId('');
    setCategoryId('');
    setSubCategoryId('');
    setEnableStock(true);
    setEnableImei(false);
    setAlertQty('0');
    setNotForSelling(false);
    setType('single');
    setTaxId('');
    setTaxType('exclusive');
    setWarrantyId('');
    setWeight('');
    setRack('');
    setRowPos('');
    setPosition('');
    setExpiryPeriod('');
    setExpiryPeriodType('');
    setCustomFields({});
    setBrochureFile(null);
    setExistingBrochure(null);
    setRemoveBrochure(false);
    setComboItems([]);
    setPurchasePrice('0');
    setMarginPercent('25.00');
    setSellPrice('0');
    setOpeningStock('0');
    setVariations([
      { name: 'Default', sub_sku: '', default_purchase_price: '0', profit_percent: '25.00', default_sell_price: '0', opening_stock: '0' },
    ]);
    setNameEn('');
    setDescription('');
    setDescriptionEn('');
    setImageFile(null);
    setExistingImage(null);
    setError(null);
  }, [id, isEdit]);

  useEffect(() => {
    if (!isEdit && meta) {
      if (!unitId && meta.units.length > 0) setUnitId(String(meta.units[0].id));
      if (locationIds.length === 0 && meta.locations.length > 0) setLocationIds([meta.locations[0].id]);
    }
  }, [isEdit, meta, unitId, locationIds.length]);

  useEffect(() => {
    if (!detailRes?.product) return;
    const p = detailRes.product;
    const vars = detailRes.variations ?? [];
    const v = vars[0] ?? {};
    setName(String(p.name ?? ''));
    setSku(String(p.sku ?? ''));
    setBarcodeType(String(p.barcode_type ?? 'C128') || 'C128');
    setUnitId(String(p.unit_id ?? ''));
    setSubUnitIds(Array.isArray(p.sub_unit_ids) ? (p.sub_unit_ids as number[]).map(Number) : []);
    setBrandId(p.brand_id ? String(p.brand_id) : '');
    setCategoryId(p.category_id ? String(p.category_id) : '');
    setSubCategoryId(p.sub_category_id ? String(p.sub_category_id) : '');
    setLocationIds(detailRes.location_ids ?? []);
    setEnableStock(Boolean(p.enable_stock));
    setEnableImei(Boolean(p.enable_imei));
    setAlertQty(String(p.alert_quantity ?? '0'));
    setNotForSelling(Boolean(p.not_for_selling));
    setType(String(p.type ?? 'single'));
    setTaxId(p.tax_id ? String(p.tax_id) : '');
    setTaxType(String(p.tax_type ?? 'exclusive'));
    setWarrantyId(p.warranty_id ? String(p.warranty_id) : '');
    setWeight(p.weight ? String(p.weight) : '');
    setRack(p.rack ? String(p.rack) : '');
    setRowPos(p.row_pos ? String(p.row_pos) : '');
    setPosition(p.position ? String(p.position) : '');
    setExpiryPeriod(p.expiry_period !== null && p.expiry_period !== undefined ? String(p.expiry_period) : '');
    setExpiryPeriodType(p.expiry_period_type ? String(p.expiry_period_type) : '');
    setExistingBrochure(p.brochure_path ? String(p.brochure_path) : null);
    setRemoveBrochure(false);
    if (p.custom_fields_json && typeof p.custom_fields_json === 'object') {
      const cfMap: Record<string, string> = {};
      Object.entries(p.custom_fields_json as Record<string, unknown>).forEach(([k, val]) => {
        cfMap[k] = String(val ?? '');
      });
      setCustomFields(cfMap);
    }
    if (Array.isArray(detailRes.combo_items)) {
      setComboItems(
        detailRes.combo_items.map((ci) => ({
          component_product_id: Number(ci.component_product_id),
          component_variation_id: Number(ci.component_variation_id),
          product_name: String(ci.product_name ?? ''),
          variation_name: ci.variation_name ? String(ci.variation_name) : undefined,
          sku: String(ci.sub_sku ?? ci.sku ?? ''),
          quantity: String(ci.quantity ?? '1'),
          unit_purchase_price: Number(ci.default_purchase_price ?? 0),
          unit_sell_price: Number(ci.default_sell_price ?? 0),
        }))
      );
    }
    setPurchasePrice(String(v.default_purchase_price ?? '0'));
    setMarginPercent(String(v.profit_percent ?? '25.00'));
    setSellPrice(String(v.default_sell_price ?? '0'));
    setNameEn(String(p.name_en ?? ''));
    setDescription(String(p.description ?? ''));
    setDescriptionEn(String(p.description_en ?? ''));
    setExistingImage(p.image ? String(p.image) : null);
    if (vars.length > 0) {
      setVariations(
        vars.map((vr) => ({
          id: Number(vr.id),
          name: String(vr.name ?? 'DUMMY'),
          sub_sku: String(vr.sub_sku ?? ''),
          default_purchase_price: String(vr.default_purchase_price ?? '0'),
          profit_percent: String(vr.profit_percent ?? '25.00'),
          default_sell_price: String(vr.default_sell_price ?? '0'),
          opening_stock: '0',
        }))
      );
    }
  }, [detailRes]);

  const recalcSellFromMargin = (ppStr: string, mStr: string) => {
    const baseExcl = Number(ppStr || 0) * (1 + Number(mStr || 0) / 100);
    const val = taxType === 'inclusive' && taxRate > 0 ? baseExcl * (1 + taxRate / 100) : baseExcl;
    setSellPrice(val.toFixed(2));
  };

  const recalcMarginFromSell = (ppStr: string, spStr: string) => {
    const pp = Number(ppStr || 0);
    const spExcl = taxType === 'inclusive' && taxRate > 0 ? Number(spStr || 0) / (1 + taxRate / 100) : Number(spStr || 0);
    if (pp > 0) setMarginPercent((((spExcl - pp) / pp) * 100).toFixed(2));
  };

  const updateVar = (idx: number, patch: Partial<VariationRow>) => {
    setVariations((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const submitProduct = async (afterAction: 'list' | 'add_another' | 'opening') => {
    setError(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name, sku, barcode_type: barcodeType, unit_id: Number(unitId),
        sub_unit_ids: subUnitIds,
        brand_id: brandId ? Number(brandId) : null,
        category_id: categoryId ? Number(categoryId) : null,
        sub_category_id: subCategoryId ? Number(subCategoryId) : null,
        location_ids: locationIds,
        enable_stock: enableStock ? 1 : 0,
        enable_imei: enableImei ? 1 : 0,
        alert_quantity: Number(alertQty || 0),
        not_for_selling: notForSelling ? 1 : 0,
        type, tax_id: taxId ? Number(taxId) : null, tax_type: taxType,
        warranty_id: warrantyId ? Number(warrantyId) : null,
        weight: weight.trim(),
        rack: rack.trim(),
        row_pos: rowPos.trim(),
        position: position.trim(),
        expiry_period: expiryPeriod.trim() !== '' ? Number(expiryPeriod) : '',
        expiry_period_type: expiryPeriodType,
        custom_fields: customFields,
        name_en: nameEn, description, description_en: descriptionEn,
        ...(isEdit && removeBrochure && !brochureFile ? { remove_brochure: 1 } : {}),
      };
      if (type === 'combo') {
        payload.combo_items = comboItems.map((ci) => ({
          component_product_id: ci.component_product_id,
          component_variation_id: ci.component_variation_id,
          quantity: Number(ci.quantity || 1),
        }));
      }
      if (type === 'variable') {
        payload.variations = variations.map((v) => ({
          id: v.id, name: v.name || 'Default', sub_sku: v.sub_sku,
          default_purchase_price: Number(v.default_purchase_price || 0),
          profit_percent: Number(v.profit_percent || 0),
          default_sell_price: Number(v.default_sell_price || 0),
          opening_stock: Number(v.opening_stock || 0),
        }));
      } else {
        payload.default_purchase_price = Number(purchasePrice || 0);
        payload.profit_percent = Number(marginPercent || 0);
        payload.default_sell_price = Number(sellPrice || 0);
        payload.opening_stock = afterAction === 'opening' || Number(openingStock) > 0 ? Number(openingStock || 0) : 0;
      }

      const endpoint = isEdit ? `/products/update?id=${id}` : '/products/create';
      if (imageFile || brochureFile) {
        const fd = new FormData();
        fd.append('payload', JSON.stringify(payload));
        if (imageFile) fd.append('image', imageFile);
        if (brochureFile) fd.append('brochure', brochureFile);
        await apiRequest(endpoint, { method: 'POST', body: fd });
      } else {
        await apiRequest(endpoint, { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      }

      await qc.invalidateQueries({ queryKey: ['admin-products'] });
      if (isEdit && id) {
        await qc.invalidateQueries({ queryKey: ['admin-product-detail', id] });
      }
      success(
        isEdit
          ? isBn ? 'পণ্য সফলভাবে আপডেট হয়েছে' : 'Product updated successfully'
          : isBn ? 'নতুন পণ্য সফলভাবে যুক্ত হয়েছে' : 'Product created successfully'
      );

      if (afterAction === 'add_another') {
        setName(''); setNameEn(''); setSku(''); setOpeningStock('0');
        setDescription(''); setDescriptionEn(''); setImageFile(null);
        setExistingImage(null); setBrochureFile(null); setExistingBrochure(null); setRemoveBrochure(false);
        setComboItems([]); setCustomFields({});
        setWeight(''); setRack(''); setRowPos(''); setPosition('');
        setExpiryPeriod(''); setExpiryPeriodType(''); setEnableImei(false);
        setSubUnitIds([]);
        setVariations([
          { name: 'Default', sub_sku: '', default_purchase_price: '0', profit_percent: '25.00', default_sell_price: '0', opening_stock: '0' },
        ]);
      } else {
        setTimeout(() => navigate('/products'), 650);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save product.';
      setError(msg);
      showToastError(msg);
    } finally {
      setSaving(false);
    }
  };

  const mainCategories = (meta?.categories ?? []).filter((c) => Number(c.parent_id) === 0);
  const subCategories = (meta?.categories ?? []).filter(
    (c) => categoryId && Number(c.parent_id) === Number(categoryId)
  );
  const effectiveSellExcl = taxType === 'inclusive' && taxRate > 0
    ? Number(sellPrice || 0) / (1 + taxRate / 100)
    : Number(sellPrice || 0);
  const unitProfit = effectiveSellExcl - Number(purchasePrice || 0);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!imageFile) {
      setPreviewObjectUrl(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setPreviewObjectUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const previewUrl = previewObjectUrl
    ? previewObjectUrl
    : existingImage
      ? existingImage.startsWith('http')
        ? existingImage
        : `${API_ORIGIN}${existingImage.startsWith('/') ? '' : '/'}${existingImage}`
      : null;

  const isRequiredFilled =
    name.trim() !== '' &&
    unitId !== '' &&
    (type === 'variable'
      ? variations.length > 0 &&
        variations.every(
          (vr) =>
            vr.name.trim() !== '' &&
            vr.default_purchase_price.trim() !== '' &&
            Number(vr.default_purchase_price) >= 0 &&
            Number(vr.default_sell_price) > 0
        )
      : type === 'combo'
        ? comboItems.length > 0 && comboItems.every((ci) => Number(ci.quantity) > 0) && purchasePrice.trim() !== '' && Number(purchasePrice) >= 0 && Number(sellPrice) > 0
        : purchasePrice.trim() !== '' && Number(purchasePrice) >= 0 && Number(sellPrice) > 0);

  return {
    isEdit, navigate, meta, mainCategories, subCategories, unitProfit, previewUrl, isRequiredFilled, taxRate,
    name, setName, nameEn, setNameEn, sku, setSku, barcodeType, setBarcodeType,
    unitId, setUnitId, subUnitIds, setSubUnitIds, brandId, setBrandId,
    categoryId, setCategoryId, subCategoryId, setSubCategoryId, locationIds, setLocationIds,
    enableStock, setEnableStock, enableImei, setEnableImei, alertQty, setAlertQty,
    notForSelling, setNotForSelling, type, setType, taxId, setTaxId, taxType, setTaxType,
    warrantyId, setWarrantyId, weight, setWeight, rack, setRack, rowPos, setRowPos,
    position, setPosition, expiryPeriod, setExpiryPeriod, expiryPeriodType, setExpiryPeriodType,
    customFields, setCustomFields, brochureFile, setBrochureFile, existingBrochure, removeBrochure, setRemoveBrochure,
    comboItems, setComboItems,
    purchasePrice, setPurchasePrice, marginPercent, setMarginPercent, sellPrice, setSellPrice,
    openingStock, setOpeningStock, variations, setVariations, description, setDescription,
    descriptionEn, setDescriptionEn, imageFile, setImageFile, isDraggingImage, setIsDraggingImage,
    toast, clear, error, saving, recalcSellFromMargin, recalcMarginFromSell, updateVar, submitProduct,
  };
}

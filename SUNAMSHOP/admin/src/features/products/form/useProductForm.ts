import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, API_ORIGIN } from '../../../lib/api';
import { useLuxuryToast } from '../../../components/ui/LuxuryToast';
import type { ProductMeta, VariationRow } from './productFormTypes';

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
      }>(`/products/show?id=${id}`),
    enabled: isEdit,
  });

  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [unitId, setUnitId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subCategoryId, setSubCategoryId] = useState('');
  const [locationIds, setLocationIds] = useState<number[]>([]);
  const [enableStock, setEnableStock] = useState(true);
  const [alertQty, setAlertQty] = useState('0');
  const [notForSelling, setNotForSelling] = useState(false);
  const [type, setType] = useState('single');
  const [taxId, setTaxId] = useState('');
  const [taxType, setTaxType] = useState('exclusive');
  const [warrantyId, setWarrantyId] = useState('');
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
    setUnitId(String(p.unit_id ?? ''));
    setBrandId(p.brand_id ? String(p.brand_id) : '');
    setCategoryId(p.category_id ? String(p.category_id) : '');
    setSubCategoryId(p.sub_category_id ? String(p.sub_category_id) : '');
    setLocationIds(detailRes.location_ids ?? []);
    setEnableStock(Boolean(p.enable_stock));
    setAlertQty(String(p.alert_quantity ?? '0'));
    setNotForSelling(Boolean(p.not_for_selling));
    setType(String(p.type ?? 'single'));
    setTaxId(p.tax_id ? String(p.tax_id) : '');
    setTaxType(String(p.tax_type ?? 'exclusive'));
    setWarrantyId(p.warranty_id ? String(p.warranty_id) : '');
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
    setSellPrice((Number(ppStr || 0) * (1 + Number(mStr || 0) / 100)).toFixed(2));
  };

  const recalcMarginFromSell = (ppStr: string, spStr: string) => {
    const pp = Number(ppStr || 0);
    if (pp > 0) setMarginPercent((((Number(spStr || 0) - pp) / pp) * 100).toFixed(2));
  };

  const updateVar = (idx: number, patch: Partial<VariationRow>) => {
    setVariations((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const submitProduct = async (afterAction: 'list' | 'add_another' | 'opening') => {
    setError(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name, sku, unit_id: Number(unitId),
        brand_id: brandId ? Number(brandId) : null,
        category_id: categoryId ? Number(categoryId) : null,
        sub_category_id: subCategoryId ? Number(subCategoryId) : null,
        location_ids: locationIds,
        enable_stock: enableStock ? 1 : 0,
        alert_quantity: Number(alertQty || 0),
        not_for_selling: notForSelling ? 1 : 0,
        type, tax_id: taxId ? Number(taxId) : null, tax_type: taxType,
        warranty_id: warrantyId ? Number(warrantyId) : null,
        name_en: nameEn, description, description_en: descriptionEn,
      };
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
      if (imageFile) {
        const fd = new FormData();
        fd.append('payload', JSON.stringify(payload));
        fd.append('image', imageFile);
        await apiRequest(endpoint, { method: 'POST', body: fd });
      } else {
        await apiRequest(endpoint, { method: isEdit ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      }

      await qc.invalidateQueries({ queryKey: ['admin-products'] });
      success(
        isEdit
          ? isBn ? 'পণ্য সফলভাবে আপডেট হয়েছে' : 'Product updated successfully'
          : isBn ? 'নতুন পণ্য সফলভাবে যুক্ত হয়েছে' : 'Product created successfully'
      );

      if (afterAction === 'add_another') {
        setName(''); setNameEn(''); setSku(''); setOpeningStock('0');
        setDescription(''); setDescriptionEn(''); setImageFile(null);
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
  const unitProfit = Number(sellPrice || 0) - Number(purchasePrice || 0);
  const previewUrl = imageFile
    ? URL.createObjectURL(imageFile)
    : existingImage
      ? existingImage.startsWith('http')
        ? existingImage
        : `${API_ORIGIN}${existingImage.startsWith('/') ? '' : '/'}${existingImage}`
      : null;

  const isRequiredFilled =
    name.trim() !== '' && Number(sellPrice) > 0 && unitId !== '' && categoryId !== '' &&
    subCategoryId !== '' && Number(purchasePrice) > 0 && openingStock.trim() !== '';

  return {
    isEdit, navigate, meta, mainCategories, subCategories, unitProfit, previewUrl, isRequiredFilled,
    name, setName, nameEn, setNameEn, sku, setSku, unitId, setUnitId, brandId, setBrandId,
    categoryId, setCategoryId, subCategoryId, setSubCategoryId, locationIds, setLocationIds,
    enableStock, setEnableStock, alertQty, setAlertQty, notForSelling, setNotForSelling,
    type, setType, taxId, setTaxId, taxType, setTaxType, warrantyId, setWarrantyId,
    purchasePrice, setPurchasePrice, marginPercent, setMarginPercent, sellPrice, setSellPrice,
    openingStock, setOpeningStock, variations, setVariations, description, setDescription,
    descriptionEn, setDescriptionEn, imageFile, setImageFile, isDraggingImage, setIsDraggingImage,
    toast, clear, error, saving, recalcSellFromMargin, recalcMarginFromSell, updateVar, submitProduct,
  };
}

import { useEffect, useId, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  ImagePlus,
  Layers,
  Loader2,
  Package,
  Plus,
  PlusCircle,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, API_ORIGIN } from '../../lib/api';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { formatBDT } from '../../lib/formatters';
import { SelectField } from '../../components/ui/SelectField';

interface ProductMeta {
  locations: { id: number; location_id: string; name: string }[];
  categories: { id: number; name: string; parent_id: number }[];
  brands: { id: number; name: string }[];
  units: { id: number; actual_name: string; short_name: string }[];
  tax_rates: { id: number; name: string; amount: string }[];
  warranties: { id: number; name: string }[];
}

interface VariationRow {
  id?: number;
  name: string;
  sub_sku: string;
  default_purchase_price: string;
  profit_percent: string;
  default_sell_price: string;
  opening_stock: string;
}

export function ProductFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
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
    {
      name: 'Default',
      sub_sku: '',
      default_purchase_price: '0',
      profit_percent: '25.00',
      default_sell_price: '0',
      opening_stock: '0',
    },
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
      if (locationIds.length === 0 && meta.locations.length > 0) {
        setLocationIds([meta.locations[0].id]);
      }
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
    const pp = Number(ppStr || 0);
    const m = Number(mStr || 0);
    setSellPrice((pp * (1 + m / 100)).toFixed(2));
  };

  const recalcMarginFromSell = (ppStr: string, spStr: string) => {
    const pp = Number(ppStr || 0);
    const sp = Number(spStr || 0);
    if (pp > 0) {
      setMarginPercent((((sp - pp) / pp) * 100).toFixed(2));
    }
  };

  const updateVar = (idx: number, patch: Partial<VariationRow>) => {
    setVariations((prev) => prev.map((row, i) => (i === idx ? { ...row, ...patch } : row)));
  };

  const submitProduct = async (afterAction: 'list' | 'add_another' | 'opening') => {
    setError(null);
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        name,
        sku,
        unit_id: Number(unitId),
        brand_id: brandId ? Number(brandId) : null,
        category_id: categoryId ? Number(categoryId) : null,
        sub_category_id: subCategoryId ? Number(subCategoryId) : null,
        location_ids: locationIds,
        enable_stock: enableStock ? 1 : 0,
        alert_quantity: Number(alertQty || 0),
        not_for_selling: notForSelling ? 1 : 0,
        type,
        tax_id: taxId ? Number(taxId) : null,
        tax_type: taxType,
        warranty_id: warrantyId ? Number(warrantyId) : null,
        name_en: nameEn,
        description,
        description_en: descriptionEn,
      };

      if (type === 'variable') {
        payload.variations = variations.map((v) => ({
          id: v.id,
          name: v.name || 'Default',
          sub_sku: v.sub_sku,
          default_purchase_price: Number(v.default_purchase_price || 0),
          profit_percent: Number(v.profit_percent || 0),
          default_sell_price: Number(v.default_sell_price || 0),
          opening_stock: Number(v.opening_stock || 0),
        }));
      } else {
        payload.default_purchase_price = Number(purchasePrice || 0);
        payload.profit_percent = Number(marginPercent || 0);
        payload.default_sell_price = Number(sellPrice || 0);
        payload.opening_stock =
          afterAction === 'opening' || Number(openingStock) > 0 ? Number(openingStock || 0) : 0;
      }

      const endpoint = isEdit ? `/products/update?id=${id}` : '/products/create';
      if (imageFile) {
        const fd = new FormData();
        fd.append('payload', JSON.stringify(payload));
        fd.append('image', imageFile);
        await apiRequest(endpoint, {
          method: 'POST',
          body: fd,
        });
      } else {
        await apiRequest(endpoint, {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(payload),
        });
      }

      await qc.invalidateQueries({ queryKey: ['admin-products'] });

      success(
        isEdit
          ? isBn
            ? 'পণ্য সফলভাবে আপডেট হয়েছে'
            : 'Product updated successfully'
          : isBn
            ? 'নতুন পণ্য সফলভাবে যুক্ত হয়েছে'
            : 'Product created successfully'
      );

      if (afterAction === 'add_another') {
        setName('');
        setNameEn('');
        setSku('');
        setOpeningStock('0');
        setDescription('');
        setDescriptionEn('');
        setImageFile(null);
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

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void submitProduct('list');
      }}
      className="space-y-4"
    >
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isEdit
                ? isBn
                  ? 'পণ্য এডিট করুন (Edit Product)'
                  : 'Edit Product'
                : isBn
                  ? 'নতুন প্রোডাক্ট যোগ করুন (Add Product)'
                  : 'Add New Product'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'পণ্যের তথ্য, ক্যাটাগরি, স্টক সেটিংস ও ক্রয়-বিক্রয় মূল্য নির্ধারণ করুন'
                : 'Configure product details, categories, stock tracking & pricing margins'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/products')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isBn ? 'তালিকায় ফিরুন' : 'Back to List'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Card 1: Basic Info & Classification */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-5 text-xs">
        <div className="flex items-center gap-2 pb-3 border-b border-slate-500/12">
          <div className="w-7 h-7 rounded-lg bg-sky-500/12 text-sky-600 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <h2 className="text-sm font-bold">
            {isBn ? 'মূল তথ্য ও ক্যাটাগরি' : 'Product Info & Classification'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field
            label={isBn ? 'পণ্যের নাম (বাংলা / মূল) *' : 'Product Name (Primary / BN) *'}
            value={name}
            onChange={setName}
            placeholder={isBn ? 'যেমন: মিনিকেট চাল (৫ কেজি)' : 'e.g., মিনিকেট চাল (৫ কেজি)'}
            required
          />
          <Field
            label={isBn ? 'পণ্যের নাম (ইংরেজি - ঐচ্ছিক)' : 'Product Name (English - Optional)'}
            value={nameEn}
            onChange={setNameEn}
            placeholder="e.g., Miniket Rice (5 Kg Pack)"
          />
          <Field
            label={isBn ? 'SKU / সিরিয়াল কোড' : 'SKU / Barcode'}
            value={sku}
            onChange={setSku}
            placeholder={isBn ? 'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে তৈরি হবে' : 'Blank to auto-generate'}
          />
          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'ইউনিট *' : 'Unit *'}
            </label>
            <SelectField
              value={unitId}
              onChange={setUnitId}
              searchable={true}
              options={(meta?.units ?? []).map((u) => ({
                value: String(u.id),
                label: `${u.actual_name} (${u.short_name})`,
              }))}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'ব্র্যান্ড' : 'Brand'}
            </label>
            <SelectField
              value={brandId}
              onChange={setBrandId}
              searchable={true}
              options={[
                { value: '', label: isBn ? 'বাছাই করুন' : 'Select Brand' },
                ...(meta?.brands ?? []).map((b) => ({ value: String(b.id), label: b.name })),
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'ক্যাটাগরি' : 'Category'}
            </label>
            <SelectField
              value={categoryId}
              onChange={(val) => {
                setCategoryId(val);
                setSubCategoryId('');
              }}
              searchable={true}
              options={[
                { value: '', label: isBn ? 'বাছাই করুন' : 'Select Category' },
                ...mainCategories.map((c) => ({ value: String(c.id), label: c.name })),
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'সাব-ক্যাটাগরি' : 'Sub-Category'}
            </label>
            <SelectField
              value={subCategoryId}
              onChange={setSubCategoryId}
              searchable={true}
              disabled={!categoryId || subCategories.length === 0}
              options={[
                { value: '', label: isBn ? 'বাছাই করুন' : 'Select Sub-Category' },
                ...subCategories.map((c) => ({ value: String(c.id), label: c.name })),
              ]}
            />
          </div>
        </div>

        {/* Locations & Stock Controls */}
        <div className="pt-4 border-t border-slate-500/12 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-4">
            <div className="text-xs font-semibold opacity-75 mb-2">
              {isBn ? 'ব্যবসার শাখা' : 'Business Locations'}
            </div>
            <div className="flex flex-wrap gap-2">
              {(meta?.locations ?? []).map((loc) => {
                const checked = locationIds.includes(loc.id);
                return (
                  <label
                    key={loc.id}
                    style={
                      checked
                        ? {
                            borderColor: 'var(--ss-accent)',
                            backgroundColor: 'rgba(59, 130, 246, 0.08)',
                          }
                        : undefined
                    }
                    className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 text-xs font-medium cursor-pointer transition-colors"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setLocationIds((prev) =>
                          prev.includes(loc.id)
                            ? prev.filter((x) => x !== loc.id)
                            : [...prev, loc.id]
                        )
                      }
                    />
                    <span>
                      {loc.name} <span className="opacity-60 ss-num">({loc.location_id})</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-3 flex flex-wrap gap-3 pb-1">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-500/15 bg-slate-500/5 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={enableStock}
                onChange={(e) => setEnableStock(e.target.checked)}
              />
              <span>{isBn ? 'স্টক হিসাব রাখবেন?' : 'Manage Stock'}</span>
            </label>

            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-500/15 bg-slate-500/5 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={notForSelling}
                onChange={(e) => setNotForSelling(e.target.checked)}
              />
              <span>{isBn ? 'বিক্রয়ের জন্য নয়' : 'Not for selling'}</span>
            </label>
          </div>

          <div className="lg:col-span-2">
            <Field
              label={isBn ? 'সতর্কতার পরিমাণ' : 'Alert Quantity'}
              type="number"
              value={alertQty}
              onChange={setAlertQty}
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'ওয়ারেন্টি (Warranty)' : 'Warranty'}
            </label>
            <SelectField
              value={warrantyId}
              onChange={setWarrantyId}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'বাছাই করুন' : 'None' },
                ...(meta?.warranties ?? []).map((w) => ({ value: String(w.id), label: w.name })),
              ]}
            />
          </div>
        </div>
      </div>

      {/* Card 2: Pricing, Variations & Media */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-5 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-500/12">
          <h2 className="text-sm font-bold">
            {isBn ? 'মূল্য, ট্যাক্স ও পণ্যের ছবি' : 'Pricing, Tax & Media'}
          </h2>
          {type !== 'variable' && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-700 font-bold ss-num">
              {isBn ? 'প্রতি ইউনিটে লাভ:' : 'Unit Profit:'} {formatBDT(unitProfit)}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'পণ্যের ধরন *' : 'Product Type *'}
            </label>
            <SelectField
              value={type}
              disabled={isEdit}
              onChange={setType}
              searchable={false}
              options={[
                { value: 'single', label: isBn ? 'একক (Single)' : 'Single' },
                { value: 'variable', label: isBn ? 'ভ্যারিয়েশন (Variable)' : 'Variable' },
                { value: 'combo', label: 'Combo' },
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'প্রযোজ্য ট্যাক্স' : 'Applicable Tax'}
            </label>
            <SelectField
              value={taxId}
              onChange={setTaxId}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'কোনোটিই নয়' : 'None' },
                ...(meta?.tax_rates ?? []).map((t) => ({
                  value: String(t.id),
                  label: `${t.name} (${t.amount}%)`,
                })),
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'বিক্রয়মূল্যে ট্যাক্সের ধরন *' : 'Selling Price Tax Type *'}
            </label>
            <SelectField
              value={taxType}
              onChange={setTaxType}
              searchable={false}
              options={[
                { value: 'exclusive', label: isBn ? 'আলাদা (Exclusive)' : 'Exclusive' },
                { value: 'inclusive', label: isBn ? 'সহ (Inclusive)' : 'Inclusive' },
              ]}
            />
          </div>
        </div>

        {type === 'variable' ? (
          <div className="space-y-3 pt-2 border-t border-slate-500/12">
            <div className="flex items-center justify-between">
              <span className="font-bold">{isBn ? 'পণ্যের ভ্যারিয়েশন' : 'Product Variations'}</span>
              <button
                type="button"
                onClick={() =>
                  setVariations((p) => [
                    ...p,
                    {
                      name: '',
                      sub_sku: '',
                      default_purchase_price: '0',
                      profit_percent: '25.00',
                      default_sell_price: '0',
                      opening_stock: '0',
                    },
                  ])
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500/12 text-sky-700 hover:bg-sky-500/20 font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isBn ? 'ভ্যারিয়েশন যোগ করুন' : 'Add Variation Row'}</span>
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">Variation Name</th>
                    <th className="py-2.5 px-3 font-bold">Sub SKU</th>
                    <th className="py-2.5 px-3 font-bold">Purchase Price</th>
                    <th className="py-2.5 px-3 font-bold">Margin (%)</th>
                    <th className="py-2.5 px-3 font-bold">Sell Price</th>
                    {!isEdit && enableStock && <th className="py-2.5 px-3 font-bold">Opening Stock</th>}
                    <th className="py-2.5 px-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {variations.map((v, idx) => (
                    <tr key={idx} className="even:bg-slate-500/[0.025]">
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          required
                          placeholder="e.g. Red / XL"
                          value={v.name}
                          onChange={(e) => updateVar(idx, { name: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="text"
                          placeholder="Auto"
                          value={v.sub_sku}
                          onChange={(e) => updateVar(idx, { sub_sku: e.target.value })}
                          className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="any"
                          value={v.default_purchase_price}
                          onChange={(e) => {
                            const pp = Number(e.target.value || 0);
                            const m = Number(v.profit_percent || 0);
                            updateVar(idx, {
                              default_purchase_price: e.target.value,
                              default_sell_price: (pp * (1 + m / 100)).toFixed(2),
                            });
                          }}
                          className="w-24 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="any"
                          value={v.profit_percent}
                          onChange={(e) => {
                            const pp = Number(v.default_purchase_price || 0);
                            const m = Number(e.target.value || 0);
                            updateVar(idx, {
                              profit_percent: e.target.value,
                              default_sell_price: (pp * (1 + m / 100)).toFixed(2),
                            });
                          }}
                          className="w-20 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2 px-3">
                        <input
                          type="number"
                          step="any"
                          value={v.default_sell_price}
                          onChange={(e) => updateVar(idx, { default_sell_price: e.target.value })}
                          className="w-24 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      {!isEdit && enableStock && (
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            step="any"
                            value={v.opening_stock}
                            onChange={(e) => updateVar(idx, { opening_stock: e.target.value })}
                            className="w-20 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                          />
                        </td>
                      )}
                      <td className="py-2 px-2 text-right">
                        {variations.length > 1 && !v.id && (
                          <button
                            type="button"
                            onClick={() => setVariations((p) => p.filter((_, i) => i !== idx))}
                            className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded-xl bg-slate-500/5 border border-slate-500/12">
            <Field
              label={isBn ? 'ডিফল্ট ক্রয়মূল্য (ট্যাক্স ছাড়া) *' : 'Purchase Price (Excl. Tax) *'}
              type="number"
              value={purchasePrice}
              onChange={(v) => {
                setPurchasePrice(v);
                recalcSellFromMargin(v, marginPercent);
              }}
              required
            />
            <Field
              label={isBn ? 'মুনাফার হার — Margin (%)' : 'Margin (%)'}
              type="number"
              value={marginPercent}
              onChange={(v) => {
                setMarginPercent(v);
                recalcSellFromMargin(purchasePrice, v);
              }}
            />
            <Field
              label={isBn ? 'ডিফল্ট বিক্রয়মূল্য (ট্যাক্স ছাড়া) *' : 'Sell Price (Excl. Tax) *'}
              type="number"
              value={sellPrice}
              onChange={(v) => {
                setSellPrice(v);
                recalcMarginFromSell(purchasePrice, v);
              }}
              required
            />
            {!isEdit && enableStock && (
              <Field
                label={isBn ? 'Opening Stock (প্রাথমিক স্টক)' : 'Opening Stock'}
                type="number"
                value={openingStock}
                onChange={setOpeningStock}
              />
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start pt-2 border-t border-slate-500/12">
          <div className="space-y-3">
            <div>
              <label htmlFor="prod_description" className="block text-xs font-semibold opacity-75 mb-1.5">
                {isBn ? 'পণ্যের বিবরণ (বাংলা / মূল)' : 'Description (Primary / BN)'}
              </label>
              <textarea
                id="prod_description"
                name="description"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={isBn ? 'পণ্যের বিস্তারিত নোট বা স্পেসিফিকেশন...' : 'Product notes or specifications...'}
                className="w-full p-3 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
            <div>
              <label htmlFor="prod_description_en" className="block text-xs font-semibold opacity-75 mb-1.5">
                {isBn ? 'পণ্যের বিবরণ (ইংরেজি - ঐচ্ছিক)' : 'Description (English - Optional)'}
              </label>
              <textarea
                id="prod_description_en"
                name="description_en"
                rows={3}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                placeholder="English product description or specifications (optional)..."
                className="w-full p-3 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prod_image_file" className="block text-xs font-semibold opacity-75 mb-1.5">
              {isBn ? 'পণ্যের ছবি (Product Image)' : 'Product Image'}
            </label>
            <div className="flex items-center gap-3">
              {previewUrl && (
                <div className="relative shrink-0">
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-16 h-16 rounded-xl object-cover border border-slate-500/20"
                  />
                  {imageFile && (
                    <button
                      type="button"
                      onClick={() => setImageFile(null)}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              <label
                htmlFor="prod_image_file"
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingImage(true);
                }}
                onDragLeave={() => setIsDraggingImage(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingImage(false);
                  const file = e.dataTransfer.files?.[0];
                  if (file && file.type.startsWith('image/')) {
                    setImageFile(file);
                  }
                }}
                className={`flex-1 flex items-center gap-3 px-4 py-3.5 rounded-xl border border-dashed cursor-pointer transition-colors ${
                  isDraggingImage
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-500/30 bg-slate-500/5 hover:bg-slate-500/10'
                }`}
              >
                <ImagePlus className="w-5 h-5 opacity-60 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold truncate">
                    {imageFile
                      ? imageFile.name
                      : isBn
                        ? 'ছবি ড্র্যাগ করে ছাড়ুন অথবা ক্লিক করুন'
                        : 'Drag & drop or click to upload image'}
                  </p>
                  <p className="text-[11px] opacity-55">PNG, JPG, WEBP</p>
                </div>
                <input
                  id="prod_image_file"
                  name="image"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Actions Card */}
      {(() => {
        const isRequiredFilled =
          name.trim() !== '' &&
          Number(sellPrice) > 0 &&
          unitId !== '' &&
          categoryId !== '' &&
          subCategoryId !== '' &&
          Number(purchasePrice) > 0 &&
          openingStock.trim() !== '';
        return (
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-end gap-2.5">
        {!isEdit && (
          <>
            <button
              type="button"
              disabled={saving || !isRequiredFilled}
              onClick={() => void submitProduct('opening')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/15 text-amber-700 border border-amber-500/25 hover:bg-amber-500/25 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold transition-colors cursor-pointer"
            >
              <span>{isBn ? 'সেভ ও ওপেনিং স্টক যোগ করুন' : 'Save & Add Opening Stock'}</span>
            </button>

            <button
              type="button"
              disabled={saving || !isRequiredFilled}
              onClick={() => void submitProduct('add_another')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-500/20 bg-slate-500/8 hover:bg-slate-500/15 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{isBn ? 'সেভ করে আরেকটি যোগ করুন' : 'Save & Add Another'}</span>
            </button>
          </>
        )}

        <button
          type="submit"
          disabled={saving || !isRequiredFilled}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'পণ্য সেভ করুন' : 'Save Product'}</span>
        </button>
      </div>
        );
      })()}
      <LuxuryToast toast={toast} onClose={clear} />
    </form>
  );
}

function Field({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  const inputId = useId();
  return (
    <div>
      <label htmlFor={inputId} className="block text-xs font-semibold opacity-75 mb-1.5">
        {label}
      </label>
      <input
        id={inputId}
        name={inputId}
        type={type}
        step={type === 'number' ? 'any' : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className={`w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none ${
          type === 'number' ? 'ss-num' : ''
        }`}
      />
    </div>
  );
}

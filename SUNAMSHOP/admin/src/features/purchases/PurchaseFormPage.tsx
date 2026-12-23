import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  PackagePlus,
  Plus,
  ShoppingBag,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { API_ORIGIN, apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { ProductSearchBox, type SearchProductItem } from '../../components/ui/ProductSearchBox';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';

interface PurchaseLine {
  product_id: number;
  variation_id: number;
  name: string;
  sku: string;
  quantity: number;
  current_stock?: number;
  purchase_price: number;
  discount_percent: number;
  sell_price: number;
}

const PAYMENT_METHODS = [
  ['cash', 'নগদ (Cash)'],
  ['advance', 'Advance'],
  ['card', 'কার্ড (Card)'],
  ['cheque', 'চেক (Cheque)'],
  ['bank_transfer', 'ব্যাংক ট্রান্সফার'],
  ['other', 'অন্যান্য'],
  ['custom_pay_1', 'Custom Payment 1'],
  ['custom_pay_2', 'Custom Payment 2'],
  ['custom_pay_3', 'Custom Payment 3'],
];

export function PurchaseFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: metaRes } = useQuery({
    queryKey: ['admin-purchase-meta'],
    queryFn: () =>
      apiRequest<{
        meta: {
          locations: { id: number; location_id: string; name: string }[];
          suppliers: {
            id: number;
            name: string;
            supplier_business_name: string | null;
            advance_balance: string;
            return_credit?: string | number;
          }[];
        };
      }>('/purchases/list'),
  });

  const [locationId, setLocationId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [status, setStatus] = useState('received');
  const [refNo, setRefNo] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<PurchaseLine[]>([]);
  const [note, setNote] = useState('');
  const [discType, setDiscType] = useState<'fixed' | 'percentage'>('fixed');
  const [discValue, setDiscValue] = useState('0');
  const [addCharges, setAddCharges] = useState('0');

  const [paidAmount, setPaidAmount] = useState('0');
  const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState('cash');
  const [payNote, setPayNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [supModal, setSupModal] = useState(false);
  const [newSupName, setNewSupName] = useState('');
  const [newSupMobile, setNewSupMobile] = useState('');

  const [prodModal, setProdModal] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdPp, setNewProdPp] = useState('0');
  const [newProdSp, setNewProdSp] = useState('0');
  const [bulkCatId, setBulkCatId] = useState('all');
  const [onlyZeroStock, setOnlyZeroStock] = useState(false);
  const [docFiles, setDocFiles] = useState<File[]>([]);
  const [existingDocs, setExistingDocs] = useState<string[]>([]);
  const [useReturnCredit, setUseReturnCredit] = useState(false);

  const { data: catalogRes } = useQuery({
    queryKey: ['admin-products-for-purchase'],
    queryFn: () =>
      apiRequest<{
        products: Array<{
          id: number;
          name: string;
          name_en?: string;
          sku: string;
          category_id: number | null;
          primary_variation_id: number;
          default_purchase_price: string | number;
          default_sell_price?: string | number;
          sell_price_inc_tax?: string | number;
          current_stock?: string | number;
        }>;
        meta: {
          categories: Array<{ id: number; name: string; parent_id: number }>;
        };
      }>('/products/list'),
  });

  const { data: editRes } = useQuery({
    queryKey: ['admin-purchase-detail', id],
    queryFn: () =>
      apiRequest<{
        purchase: Record<string, unknown>;
        lines: Record<string, unknown>[];
      }>(`/purchases/show?id=${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    if (!editRes?.purchase) return;
    const p = editRes.purchase;
    setLocationId(String(p.location_id ?? ''));
    setSupplierId(String(p.contact_id ?? ''));
    setStatus(String(p.status ?? 'received'));
    setRefNo(String(p.ref_no ?? ''));
    setTxDate(String(p.transaction_date ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10));
    setNote(String(p.additional_notes ?? ''));
    const rawDoc = p.document;
    if (typeof rawDoc === 'string' && rawDoc.trim() !== '') {
      try {
        const parsed = JSON.parse(rawDoc);
        setExistingDocs(Array.isArray(parsed) ? parsed.map(String) : [rawDoc]);
      } catch {
        setExistingDocs([rawDoc]);
      }
    } else if (Array.isArray(rawDoc)) {
      setExistingDocs(rawDoc.map(String));
    } else {
      setExistingDocs([]);
    }
    const dtype = p.discount_type === 'percentage' ? 'percentage' : 'fixed';
    setDiscType(dtype);
    const sub = Number(p.total_before_tax || 0);
    const damt = Number(p.discount_amount || 0);
    setDiscValue(dtype === 'percentage' && sub > 0 ? String(Number(((damt / sub) * 100).toFixed(2))) : String(damt));
    setAddCharges(String(p.additional_expense_amount ?? '0'));
    setLines(
      (editRes.lines ?? []).map((l) => ({
        product_id: Number(l.product_id),
        variation_id: Number(l.variation_id),
        name: String(l.product_name ?? ''),
        sku: String(l.sub_sku ?? l.sku ?? ''),
        quantity: Number(l.quantity ?? 1),
        purchase_price: Number(l.purchase_price ?? 0),
        discount_percent: 0,
        sell_price: Number(l.purchase_price ?? 0),
      }))
    );
  }, [editRes]);

  useEffect(() => {
    if (!isEdit && metaRes?.meta?.locations?.length && !locationId) {
      setLocationId(String(metaRes.meta.locations[0].id));
    }
    if (!isEdit && metaRes?.meta?.suppliers?.length && !supplierId) {
      setSupplierId(String(metaRes.meta.suppliers[0].id));
    }
  }, [isEdit, metaRes, locationId, supplierId]);

  const addItem = (item: SearchProductItem) => {
    setLines((prev) => {
      const existing = prev.find((l) => l.variation_id === item.variation_id);
      if (existing) {
        return prev.map((l) =>
          l.variation_id === item.variation_id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      return [
        ...prev,
        {
          product_id: item.product_id,
          variation_id: item.variation_id,
          name: item.product_name,
          sku: item.sub_sku,
          quantity: 1,
          purchase_price: Number(item.default_purchase_price || 0),
          discount_percent: 0,
          sell_price: Number(item.default_sell_price || 0),
        },
      ];
    });
  };

  const subTotal = lines.reduce((sum, l) => {
    const netUnit = l.purchase_price * (1 - l.discount_percent / 100);
    return sum + l.quantity * netUnit;
  }, 0);
  const discAmt = discType === 'percentage' ? (subTotal * Number(discValue || 0)) / 100 : Number(discValue || 0);
  const totalBill = Math.max(0, subTotal - discAmt + Number(addCharges || 0));
  const selectedSup = (metaRes?.meta?.suppliers ?? []).find((s) => String(s.id) === supplierId);
  const activeReturnCredit = Number(selectedSup?.return_credit ?? 0);
  const appliedCredit = !isEdit && useReturnCredit ? Math.min(activeReturnCredit, totalBill) : 0;
  const dueAmount = Math.max(0, totalBill - appliedCredit - Number(paidAmount || 0));
  const totalQty = lines.reduce((sum, l) => sum + Number(l.quantity || 0), 0);

  const submitPurchase = async (mode: 'paid' | 'due') => {
    setError(null);
    setSaving(true);
    try {
      const payloadObj = {
        location_id: Number(locationId),
        contact_id: Number(supplierId),
        status,
        ref_no: refNo,
        transaction_date: txDate,
        items: lines,
        additional_notes: note,
        discount_type: discType,
        discount_amount: Number(discValue || 0),
        additional_expense_amount: Number(addCharges || 0),
        ...(isEdit
          ? { existing_documents: existingDocs }
          : {
              paid_amount: mode === 'due' ? 0 : Number(paidAmount || 0),
              use_credit_amount: appliedCredit,
              paid_on: paidOn,
              payment_method: payMethod,
              payment_note: payNote,
              save_mode: mode,
            }),
      };

      if (docFiles.length > 0) {
        const fd = new FormData();
        fd.append('payload', JSON.stringify(payloadObj));
        docFiles.forEach((f) => fd.append('documents[]', f));
        await apiRequest(isEdit ? `/purchases/update?id=${id}` : '/purchases/create', {
          method: 'POST',
          body: fd,
        });
      } else {
        await apiRequest(isEdit ? `/purchases/update?id=${id}` : '/purchases/create', {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify(payloadObj),
        });
      }
      await qc.invalidateQueries({ queryKey: ['admin-purchases'] });
      await qc.invalidateQueries({ queryKey: ['admin-purchases-list'] });
      navigate('/purchases');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save purchase.');
    } finally {
      setSaving(false);
    }
  };

  const createQuickSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiRequest<{ id: number }>('/contacts/create', {
      method: 'POST',
      body: JSON.stringify({ type: 'supplier', first_name: newSupName, mobile: newSupMobile }),
    });
    setSupModal(false);
    setNewSupName('');
    setNewSupMobile('');
    await qc.invalidateQueries({ queryKey: ['admin-purchase-meta'] });
    setSupplierId(String(res.id));
  };

  const createQuickProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/products/create', {
      method: 'POST',
      body: JSON.stringify({
        name: newProdName,
        unit_id: 1,
        default_purchase_price: Number(newProdPp || 0),
        default_sell_price: Number(newProdSp || 0),
        enable_stock: 1,
        opening_stock: 0,
        location_ids: locationId ? [Number(locationId)] : [1],
      }),
    });
    const srch = await apiRequest<{ items: SearchProductItem[] }>(
      `/products/search?q=${encodeURIComponent(newProdName)}&location_id=${Number(locationId || 1)}`
    );
    if (srch.items?.[0]) {
      addItem(srch.items[0]);
    }
    setProdModal(false);
    setNewProdName('');
    setNewProdPp('0');
    setNewProdSp('0');
  };

  const activeSup = metaRes?.meta?.suppliers.find((s) => String(s.id) === supplierId);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/20 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isEdit
                ? isBn
                  ? `ক্রয় এডিট (${refNo || `#${id}`})`
                  : `Edit Purchase (${refNo || `#${id}`})`
                : isBn
                  ? 'নতুন ক্রয় যোগ করুন (Add Purchase)'
                  : 'Add Purchase'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সাপ্লায়ার থেকে নতুন স্টক ক্রয় এন্ট্রি, খরচ ও পেমেন্ট রেকর্ড'
                : 'Record supplier stock intake, purchase discounts, extra charges & payment'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/purchases')}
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

      {/* Meta Fields Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
          </label>
          <SelectField
            value={locationId}
            onChange={setLocationId}
            searchable={false}
            options={(metaRes?.meta?.locations ?? []).map((l) => ({
              value: String(l.id),
              label: `${l.name} (${l.location_id})`,
            }))}
          />
        </div>

        <div className="lg:col-span-2">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'সাপ্লায়ার *' : 'Supplier *'}
          </label>
          <div className="flex gap-1.5">
            <div className="flex-1 min-w-0">
              <SelectField
                value={supplierId}
                onChange={setSupplierId}
                searchable={true}
                placeholder={isBn ? 'সাপ্লায়ার বাছাই করুন' : 'Select supplier'}
                options={(metaRes?.meta?.suppliers ?? []).map((s) => ({
                  value: String(s.id),
                  label: s.supplier_business_name || s.name,
                }))}
              />
            </div>
            <button
              type="button"
              onClick={() => setSupModal(true)}
              className="px-3 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 transition-colors cursor-pointer shrink-0"
              title={isBn ? 'নতুন সাপ্লায়ার' : 'Quick Add Supplier'}
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ক্রয়ের অবস্থা *' : 'Purchase Status *'}
          </label>
          <SelectField
            value={status}
            onChange={setStatus}
            searchable={false}
            options={[
              { value: 'received', label: 'Received' },
              { value: 'pending', label: 'Pending' },
              { value: 'ordered', label: 'Ordered' },
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'তারিখ *' : 'Purchase Date *'}
          </label>
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div className="md:col-span-3 lg:col-span-2">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'রেফারেন্স নং (Purchase Ref. No)' : 'Purchase Ref. No'}
          </label>
          <input
            type="text"
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder={isBn ? 'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে তৈরি হবে' : 'Auto-generated if left blank'}
            className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>
      </div>

      {/* Product Search + Line Items Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex flex-wrap gap-2.5 items-center">
          <div className="flex-1 min-w-[240px]">
            <ProductSearchBox locationId={Number(locationId || 0)} onSelect={addItem} />
          </div>
          <button
            type="button"
            onClick={() => setProdModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 text-xs font-semibold shrink-0 transition-colors cursor-pointer"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{isBn ? 'নতুন পণ্য' : 'New Product'}</span>
          </button>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <select
              value={bulkCatId}
              onChange={(e) => setBulkCatId(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 text-xs font-semibold"
            >
              <option value="all">{isBn ? 'সব ক্যাটাগরি (সব পণ্য)' : 'All Categories'}</option>
              {(catalogRes?.meta?.categories ?? [])
                .filter((c) => c.parent_id === 0)
                .map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
            </select>
            <label className="inline-flex items-center gap-1 px-2 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 text-[11px] font-semibold cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyZeroStock}
                onChange={(e) => setOnlyZeroStock(e.target.checked)}
                className="rounded"
              />
              <span>{isBn ? 'শুধু ০ স্টক' : '0 Stock Only'}</span>
            </label>
            <button
              type="button"
              onClick={() => {
                const prods = catalogRes?.products ?? [];
                const filtered = prods.filter((p) => {
                  const catMatch =
                    bulkCatId === 'all' || String(p.category_id ?? '') === bulkCatId;
                  const stockMatch = !onlyZeroStock || Number(p.current_stock || 0) <= 0;
                  return catMatch && stockMatch;
                });
                if (filtered.length === 0) return;
                setLines((prev) => {
                  const existingVids = new Set(prev.map((l) => l.variation_id));
                  const additions: PurchaseLine[] = [];
                  filtered.forEach((p) => {
                    const vid = Number(p.primary_variation_id || 0);
                    if (!vid || existingVids.has(vid)) return;
                    existingVids.add(vid);
                    additions.push({
                      product_id: p.id,
                      variation_id: vid,
                      name: p.name,
                      sku: p.sku || '',
                      quantity: 1,
                      current_stock: Math.round(Number(p.current_stock || 0)),
                      purchase_price: Number(p.default_purchase_price || 0),
                      discount_percent: 0,
                      sell_price: Number(p.sell_price_inc_tax ?? p.default_sell_price ?? 0),
                    });
                  });
                  return [...prev, ...additions];
                });
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'লোড' : 'Load'}</span>
            </button>
            {lines.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLines((prev) =>
                      prev.map((l) => ({
                        ...l,
                        quantity:
                          l.current_stock && l.current_stock > 0 ? l.current_stock : l.quantity,
                      }))
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-xs font-bold cursor-pointer"
                  title={
                    isBn
                      ? 'প্রতিটি পণ্যের বর্তমান স্টকের সমান পরিমাণ বসান'
                      : 'Set Quantity equal to current stock'
                  }
                >
                  <span>{isBn ? 'স্টক = পরিমাণ' : 'Qty = Stock'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLines([])}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isBn ? 'খালি করুন' : 'Clear'}</span>
                </button>
              </>
            )}
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 text-xs font-bold shrink-0 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{isBn ? 'CSV লোড' : 'Load CSV'}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                const parseLine = (line: string): string[] => {
                  const cells: string[] = [];
                  let cur = '';
                  let inQ = false;
                  for (let i = 0; i < line.length; i++) {
                    const ch = line[i];
                    if (ch === '"') {
                      if (inQ && line[i + 1] === '"') {
                        cur += '"';
                        i++;
                      } else {
                        inQ = !inQ;
                      }
                    } else if (ch === ',' && !inQ) {
                      cells.push(cur.trim());
                      cur = '';
                    } else {
                      cur += ch;
                    }
                  }
                  cells.push(cur.trim());
                  return cells;
                };
                const rows = text
                  .replace(/^\uFEFF/, '')
                  .split(/\r?\n/)
                  .map(parseLine)
                  .filter((r) => r.some(Boolean));
                if (rows.length < 2) return;
                const hdr = rows[0].map((h) => h.toLowerCase());
                const col = (k: string) => hdr.indexOf(k);
                const prods = catalogRes?.products ?? [];
                setLines((prev) => {
                  const existingVids = new Set(prev.map((l) => l.variation_id));
                  const additions: PurchaseLine[] = [];
                  for (let i = 1; i < rows.length; i++) {
                    const r = rows[i];
                    const skuVal = col('sku') >= 0 ? r[col('sku')] ?? '' : '';
                    const nameVal = col('name') >= 0 ? r[col('name')] ?? '' : '';
                    const nameEnVal = col('name_en') >= 0 ? r[col('name_en')] ?? '' : '';
                    const match = prods.find(
                      (p) =>
                        (skuVal && p.sku?.toLowerCase() === skuVal.toLowerCase()) ||
                        (nameVal && p.name?.toLowerCase() === nameVal.toLowerCase()) ||
                        (nameEnVal && p.name_en?.toLowerCase() === nameEnVal.toLowerCase())
                    );
                    if (!match || !match.primary_variation_id || existingVids.has(match.primary_variation_id)) continue;
                    existingVids.add(match.primary_variation_id);
                    const qtyRaw =
                      (col('quantity') >= 0 ? r[col('quantity')] : '') ||
                      (col('opening_stock') >= 0 ? r[col('opening_stock')] : '');
                    const ppRaw = col('purchase_price') >= 0 ? r[col('purchase_price')] : '';
                    const spRaw = col('sell_price') >= 0 ? r[col('sell_price')] : '';
                    additions.push({
                      product_id: match.id,
                      variation_id: match.primary_variation_id,
                      name: match.name,
                      sku: match.sku || '',
                      quantity: Math.max(1, Number(qtyRaw) || 1),
                      current_stock: Math.round(Number(match.current_stock || 0)),
                      purchase_price: ppRaw ? Number(ppRaw) : Number(match.default_purchase_price || 0),
                      discount_percent: 0,
                      sell_price: spRaw ? Number(spRaw) : Number(match.sell_price_inc_tax ?? match.default_sell_price ?? 0),
                    });
                  }
                  return [...prev, ...additions];
                });
                e.target.value = '';
              }}
            />
          </label>
        </div>

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3 px-3 font-bold w-10">#</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্যের নাম' : 'Product Name'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্রয়ের পরিমাণ' : 'Quantity'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ক্রয় মূল্য' : 'Unit Cost'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'ডিসকাউন্ট (%)' : 'Discount (%)'}</th>
                <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'সারির মোট' : 'Line Total'}</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'বিক্রয় মূল্য' : 'Sell Price'}</th>
                <th className="py-3 px-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center opacity-50">
                    {isBn
                      ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে যোগ করুন অথবা + New Product ব্যবহার করুন।'
                      : 'Search products above or click New Product to add items.'}
                  </td>
                </tr>
              ) : (
                lines.map((l, idx) => {
                  const netUnit = l.purchase_price * (1 - l.discount_percent / 100);
                  const rowTotal = l.quantity * netUnit;
                  return (
                    <tr
                      key={l.variation_id}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                    >
                      <td className="py-2.5 px-3 opacity-60 ss-num">{idx + 1}</td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-semibold">{l.name}</div>
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px] opacity-85 ss-num mt-0.5">
                          <span className="opacity-65">{l.sku}</span>
                          {l.current_stock !== undefined && (
                            <>
                              <span className="rounded bg-slate-200/80 px-1.5 py-0.2 font-semibold text-slate-700">
                                {isBn ? `আগের স্টক: ${l.current_stock}` : `In Stock: ${l.current_stock}`}
                              </span>
                              {status === 'received' && (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.2 font-bold text-emerald-800">
                                  {isBn
                                    ? `মোট হবে: ${l.current_stock + Number(l.quantity || 0)}`
                                    : `After: ${l.current_stock + Number(l.quantity || 0)}`}
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <input
                          type="number"
                          min={0.01}
                          step="any"
                          value={l.quantity}
                          onChange={(e) =>
                            setLines((p) =>
                              p.map((x) =>
                                x.variation_id === l.variation_id
                                  ? { ...x, quantity: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="w-24 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2.5 px-3.5">
                        <input
                          type="number"
                          step="any"
                          value={l.purchase_price}
                          onChange={(e) =>
                            setLines((p) =>
                              p.map((x) =>
                                x.variation_id === l.variation_id
                                  ? { ...x, purchase_price: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="w-28 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2.5 px-3.5">
                        <input
                          type="number"
                          step="any"
                          value={l.discount_percent}
                          onChange={(e) =>
                            setLines((p) =>
                              p.map((x) =>
                                x.variation_id === l.variation_id
                                  ? { ...x, discount_percent: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="w-20 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                        {formatBDT(rowTotal)}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <input
                          type="number"
                          step="any"
                          value={l.sell_price}
                          onChange={(e) =>
                            setLines((p) =>
                              p.map((x) =>
                                x.variation_id === l.variation_id
                                  ? { ...x, sell_price: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                          className="w-28 px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </td>
                      <td className="py-2.5 px-2.5 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setLines((p) => p.filter((x) => x.variation_id !== l.variation_id))
                          }
                          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                          title={isBn ? 'সরান' : 'Remove item'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Totals & Notes Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-slate-500/12 text-xs">
          <div className="lg:col-span-5">
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'অতিরিক্ত নোট (Note)' : 'Purchase Note'}
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={isBn ? 'ক্রয় সংক্রান্ত নোট লিখুন...' : 'Write purchase note here...'}
              className="w-full p-3 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>

          <div className="lg:col-span-4 grid grid-cols-1 sm:grid-cols-2 gap-3 content-start">
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'ডিসকাউন্ট ধরন ও মান' : 'Discount Type & Value'}
              </label>
              <div className="flex gap-1.5">
                <div className="w-24 shrink-0">
                  <SelectField
                    size="sm"
                    searchable={false}
                    value={discType}
                    onChange={(val) => setDiscType(val as 'fixed' | 'percentage')}
                    options={[
                      { value: 'fixed', label: 'Fixed' },
                      { value: 'percentage', label: '%' },
                    ]}
                  />
                </div>
                <input
                  type="number"
                  value={discValue}
                  onChange={(e) => setDiscValue(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? '(+) অন্যান্য খরচ' : '(+) Additional Charges'}
              </label>
              <input
                type="number"
                value={addCharges}
                onChange={(e) => setAddCharges(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>

            <div className="sm:col-span-2 pt-1">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label className="font-semibold opacity-75">
                  {isBn
                    ? 'সাপ্লায়ার মেমো / ডকুমেন্ট (একাধিক ছবি বা PDF)'
                    : 'Attach Supplier Memos / Documents (Images or PDF)'}
                </label>
                <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-[11px] font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isBn ? 'মেমো যোগ করুন' : 'Add Memos'}</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = Array.from(e.target.files ?? []);
                      if (files.length > 0) {
                        setDocFiles((prev) => [...prev, ...files]);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              {(existingDocs.length > 0 || docFiles.length > 0) && (
                <div className="flex flex-wrap gap-2 mt-1.5">
                  {existingDocs.map((path, idx) => {
                    const isPdf = path.toLowerCase().endsWith('.pdf');
                    const url = path.startsWith('http')
                      ? path
                      : `${API_ORIGIN}/${path.replace(/^\/+/, '')}`;
                    return (
                      <div
                        key={`ex-${idx}`}
                        className="relative group flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-[11px]"
                      >
                        {isPdf ? (
                          <a href={url} target="_blank" rel="noreferrer" className="font-semibold text-indigo-600 underline">
                            PDF #{idx + 1}
                          </a>
                        ) : (
                          <a href={url} target="_blank" rel="noreferrer">
                            <img src={url} alt={`Memo ${idx + 1}`} className="h-10 w-10 rounded object-cover" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setExistingDocs((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-full bg-rose-600 text-white p-0.5 hover:bg-rose-700 cursor-pointer"
                          title="Remove"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                  {docFiles.map((file, idx) => {
                    const isPdf = file.name.toLowerCase().endsWith('.pdf');
                    const preview = isPdf ? '' : URL.createObjectURL(file);
                    return (
                      <div
                        key={`new-${idx}`}
                        className="relative flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/50 px-2 py-1 text-[11px]"
                      >
                        {isPdf ? (
                          <span className="font-semibold text-indigo-700 truncate max-w-[110px]">{file.name}</span>
                        ) : (
                          <img src={preview} alt={file.name} className="h-10 w-10 rounded object-cover" />
                        )}
                        <button
                          type="button"
                          onClick={() => setDocFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="rounded-full bg-rose-600 text-white p-0.5 hover:bg-rose-700 cursor-pointer"
                          title="Remove"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-3 rounded-xl bg-slate-500/6 border border-slate-500/15 p-3.5 space-y-1.5 ss-num">
            <div className="flex justify-between opacity-75">
              <span>{isBn ? 'মোট আইটেম:' : 'Items:'}</span>
              <span className="font-semibold">
                {lines.length} ({totalQty.toFixed(0)})
              </span>
            </div>
            <div className="flex justify-between opacity-75">
              <span>{isBn ? 'উপমোট:' : 'Subtotal:'}</span>
              <span className="font-semibold">{formatBDT(subTotal)}</span>
            </div>
            <div className="flex justify-between opacity-75">
              <span>{isBn ? 'ডিসকাউন্ট:' : 'Discount:'}</span>
              <span className="font-semibold text-amber-600">- {formatBDT(discAmt)}</span>
            </div>
            <div className="flex justify-between opacity-75">
              <span>{isBn ? 'অতিরিক্ত খরচ:' : 'Additional Charges:'}</span>
              <span className="font-semibold text-emerald-600">+ {formatBDT(Number(addCharges || 0))}</span>
            </div>
            <div className="flex justify-between text-sm font-bold pt-1.5 border-t border-slate-500/15">
              <span>{isBn ? 'সর্বমোট বিল:' : 'Grand Total:'}</span>
              <span style={{ color: 'var(--ss-accent)' }}>{formatBDT(totalBill)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Card (New Purchase only) */}
      {!isEdit && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-500/12">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold">
                  {isBn ? 'পেমেন্ট যোগ করুন (Add Payment)' : 'Add Payment'}
                </h2>
                <p className="text-[11px] opacity-55">
                  {isBn
                    ? 'নগদ বা বাকি পেমেন্ট তথ্য সেট করুন'
                    : 'Enter initial supplier payment or leave 0 for Due'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {activeReturnCredit > 0 && (
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 font-bold text-indigo-800 cursor-pointer ss-num">
                  <input
                    type="checkbox"
                    checked={useReturnCredit}
                    onChange={(e) => setUseReturnCredit(e.target.checked)}
                    className="rounded"
                  />
                  <span>
                    {isBn ? 'রিটার্ন ক্রেডিট ব্যবহার:' : 'Use Return Credit:'}{' '}
                    {formatBDT(activeReturnCredit)}
                  </span>
                </label>
              )}
              <div className="px-3 py-1.5 rounded-xl bg-slate-500/8 border border-slate-500/15 font-semibold ss-num">
                {isBn ? 'অ্যাডভান্স ব্যালেন্স:' : 'Advance Balance:'}{' '}
                <span className="text-emerald-600">
                  {formatBDT(Number(activeSup?.advance_balance ?? 0))}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'টাকার পরিমাণ *' : 'Paid Amount *'}
              </label>
              <input
                type="number"
                step="any"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'পরিশোধের তারিখ *' : 'Paid On *'}
              </label>
              <input
                type="date"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'পেমেন্টের মাধ্যম *' : 'Payment Method *'}
              </label>
              <SelectField
                value={payMethod}
                onChange={setPayMethod}
                searchable={false}
                options={PAYMENT_METHODS.map(([k, lbl]) => ({ value: k, label: lbl }))}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'বকেয়া (Due)' : 'Balance Due'}
              </label>
              <div className="px-3 py-2 text-xs font-bold text-rose-600 bg-rose-500/10 rounded-xl border border-rose-500/20 ss-num">
                {formatBDT(dueAmount)}
              </div>
            </div>
          </div>

          <input
            type="text"
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
            placeholder={isBn ? 'পেমেন্ট নোট (ঐচ্ছিক)...' : 'Payment note (optional)...'}
            className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl"
          />
        </div>
      )}

      {/* Action Footer */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs ss-num">
          <span className="opacity-65">{isBn ? 'মোট প্রদেয় বিল:' : 'Payable Total:'}</span>{' '}
          <strong className="text-base">{formatBDT(totalBill)}</strong>
          {!isEdit && dueAmount > 0 && (
            <span className="ml-3 text-rose-600 font-semibold">
              ({isBn ? 'বকেয়া:' : 'Due:'} {formatBDT(dueAmount)})
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isEdit ? (
            <button
              type="button"
              disabled={saving || lines.length === 0}
              onClick={() => void submitPurchase('due')}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{isBn ? 'ক্রয় আপডেট করুন' : 'Update Purchase'}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={saving || lines.length === 0}
                onClick={() => void submitPurchase('due')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500/15 text-amber-700 border border-amber-500/25 hover:bg-amber-500/25 disabled:opacity-45 text-xs font-bold transition-colors cursor-pointer"
              >
                <Clock className="w-4 h-4" />
                <span>{isBn ? 'বাকিতে সেভ করুন (Due)' : 'Save Purchase (Due)'}</span>
              </button>
              <button
                type="button"
                disabled={saving || lines.length === 0}
                onClick={() => void submitPurchase('paid')}
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                <span>{isBn ? 'পরিশোধসহ সেভ করুন (Paid)' : 'Save Purchase (Paid)'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Quick Supplier Modal */}
      <Modal
        open={supModal}
        title={isBn ? 'নতুন সাপ্লায়ার যোগ করুন' : 'New Supplier'}
        onClose={() => setSupModal(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void createQuickSupplier(e)} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'নাম *' : 'Supplier Name *'}
            </label>
            <input
              type="text"
              required
              value={newSupName}
              onChange={(e) => setNewSupName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'মোবাইল নম্বর' : 'Mobile'}
            </label>
            <input
              type="text"
              value={newSupMobile}
              onChange={(e) => setNewSupMobile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setSupModal(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'সেভ করুন' : 'Save'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Product Modal */}
      <Modal
        open={prodModal}
        title={isBn ? 'দ্রুত নতুন পণ্য যোগ করুন' : 'New Product'}
        onClose={() => setProdModal(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void createQuickProduct(e)} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'পণ্যের নাম *' : 'Product Name *'}
            </label>
            <input
              type="text"
              required
              value={newProdName}
              onChange={(e) => setNewProdName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ক্রয়মূল্য' : 'Purchase Price'}
              </label>
              <input
                type="number"
                step="any"
                value={newProdPp}
                onChange={(e) => setNewProdPp(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'বিক্রয়মূল্য' : 'Sell Price'}
              </label>
              <input
                type="number"
                step="any"
                value={newProdSp}
                onChange={(e) => setNewProdSp(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setProdModal(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-xl font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'সেভ করুন' : 'Save'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

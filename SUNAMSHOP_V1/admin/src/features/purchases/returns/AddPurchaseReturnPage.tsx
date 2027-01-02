import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, FileUp, RotateCcw } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { toLocalDateTimeInput } from '../../../lib/formatters';
import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import { SelectField } from '../../../components/ui/SelectField';
import { AddPurchaseReturnItemsCard } from './AddPurchaseReturnItemsCard';
import type { PurchaseReturnLine, ReturnCatalogProduct } from './purchaseReturnsTypes';

export function AddPurchaseReturnPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: meta } = useQuery({
    queryKey: ['admin-pr-meta'],
    queryFn: () =>
      apiRequest<{
        locations: { id: number; name: string }[];
        suppliers: { id: number; name: string; supplier_business_name: string | null }[];
      }>('/purchases/returns'),
  });

  const [supplierId, setSupplierId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [refNo, setRefNo] = useState('');
  const [txDate, setTxDate] = useState(() => toLocalDateTimeInput());
  const [taxId, setTaxId] = useState('');
  const [taxAmount, setTaxAmount] = useState('0');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [lines, setLines] = useState<PurchaseReturnLine[]>([]);
  const [bulkCatId, setBulkCatId] = useState('all');
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const { data: catalogRes } = useQuery({
    queryKey: ['admin-products-for-return'],
    queryFn: () =>
      apiRequest<{
        products: ReturnCatalogProduct[];
        meta: { categories: Array<{ id: number; name: string; parent_id: number }> };
      }>('/products/list'),
  });

  const { data: taxRes } = useQuery({
    queryKey: ['admin-tax-rates'],
    queryFn: () => apiRequest<{ tax_rates: { id: number; name: string; amount: string }[] }>('/settings/tax-rates'),
  });

  useEffect(() => {
    if (meta?.locations?.length && !locationId) setLocationId(String(meta.locations[0].id));
  }, [meta, locationId]);

  const addItem = (item: SearchProductItem) => {
    setLines((p) =>
      p.some((x) => x.variation_id === item.variation_id)
        ? p
        : [
            ...p,
            {
              product_id: item.product_id,
              variation_id: item.variation_id,
              name: item.product_name,
              current_stock: Math.round(Number(item.qty_available || 0)),
              quantity: 1,
              unit_price: Number(item.default_purchase_price || 0),
              lot_number: '',
            },
          ]
    );
  };

  const subTotal = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const selectedTaxRate = taxId
    ? Number((taxRes?.tax_rates ?? []).find((t) => String(t.id) === taxId)?.amount ?? 0)
    : 0;
  const effectiveTax = taxId ? (subTotal * selectedTaxRate) / 100 : Number(taxAmount || 0);
  const total = subTotal + effectiveTax;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('contact_id', supplierId);
      fd.append('location_id', locationId);
      fd.append('ref_no', refNo);
      fd.append('transaction_date', txDate);
      if (taxId) fd.append('tax_id', taxId);
      fd.append('tax_amount', String(effectiveTax));
      fd.append('items', JSON.stringify(lines));
      if (docFile) fd.append('document', docFile);

      await apiRequest('/purchases/return-create', { method: 'POST', body: fd });
      await qc.invalidateQueries({ queryKey: ['admin-purchase-returns'] });
      navigate('/purchase-return');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Return failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 border border-rose-500/20 flex items-center justify-center shrink-0">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'নতুন ক্রয় ফেরত (Add Purchase Return)' : 'Add Purchase Return'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সাপ্লায়ারকে পণ্য ফেরত পাঠান ও স্টক সমন্বয় করুন'
                : 'Return purchased items to supplier and adjust stock'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/purchase-return')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isBn ? 'তালিকায় ফিরুন' : 'Back to List'}</span>
        </button>
      </div>

      {err && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          {err}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'সাপ্লায়ার *' : 'Supplier *'}</label>
          <SelectField
            value={supplierId}
            onChange={setSupplierId}
            searchable={true}
            placeholder={isBn ? 'বাছাই করুন' : 'Select supplier'}
            options={(meta?.suppliers ?? []).map((s) => ({
              value: String(s.id),
              label: s.supplier_business_name || s.name,
            }))}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}</label>
          <SelectField
            value={locationId}
            onChange={setLocationId}
            searchable={false}
            options={(meta?.locations ?? []).map((l) => ({ value: String(l.id), label: l.name }))}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'রেফারেন্স নং' : 'Reference No'}</label>
          <input
            type="text"
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder={isBn ? 'অটো-জেনারেটেড (ঐচ্ছিক)' : 'Auto-generated if blank'}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'তারিখ ও সময় *' : 'Return Date & Time *'}</label>
          <input
            type="datetime-local"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            required
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ডকুমেন্ট যোগ করুন (PDF/Image, Max 20 MB)' : 'Attach Document (PDF/Image, Max 20 MB)'}
          </label>
          <label className="flex items-center gap-2.5 px-3 py-2 border border-dashed border-slate-500/30 bg-slate-500/5 hover:bg-slate-500/10 rounded-xl cursor-pointer transition-colors">
            <FileUp className="w-4 h-4 opacity-60 shrink-0" />
            <span className="truncate opacity-80">
              {docFile
                ? docFile.name
                : isBn ? 'PDF বা ইমেজ ফাইল নির্বাচন করুন...' : 'Choose a PDF or image file...'}
            </span>
            <input
              type="file"
              accept="application/pdf,image/*"
              onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </label>
        </div>
      </div>

      <AddPurchaseReturnItemsCard
        isBn={isBn}
        locationId={locationId}
        bulkCatId={bulkCatId}
        setBulkCatId={setBulkCatId}
        categories={catalogRes?.meta?.categories ?? []}
        products={catalogRes?.products ?? []}
        lines={lines}
        setLines={setLines}
        onAddItem={addItem}
        taxRates={taxRes?.tax_rates ?? []}
        taxId={taxId}
        setTaxId={setTaxId}
        taxAmount={taxId ? effectiveTax.toFixed(2) : taxAmount}
        setTaxAmount={(v) => {
          setTaxId('');
          setTaxAmount(v);
        }}
        total={total}
        saving={saving}
      />
    </form>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { toLocalDateTimeInput } from '../../../lib/formatters';
import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import { SelectField } from '../../../components/ui/SelectField';
import { AddStockAdjustmentItemsCard } from './AddStockAdjustmentItemsCard';
import type { AdjustmentLine } from './stockAdjustmentsTypes';

export function AddStockAdjustmentPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['admin-sa-meta'],
    queryFn: () => apiRequest<{ locations: { id: number; name: string }[] }>('/stock/adjustments'),
  });

  const [locationId, setLocationId] = useState('');
  const [reason, setReason] = useState('Damage Product');
  const [customReason, setCustomReason] = useState('');
  const [extraNotes, setExtraNotes] = useState('');
  const [refNo, setRefNo] = useState('');
  const [adjDirection, setAdjDirection] = useState<'decrease' | 'increase'>('decrease');
  const [adjType, setAdjType] = useState<'normal' | 'abnormal'>('normal');
  const [txDate, setTxDate] = useState(() => toLocalDateTimeInput());
  const [recovered, setRecovered] = useState('0');
  const [lines, setLines] = useState<AdjustmentLine[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (data?.locations?.length && !locationId) setLocationId(String(data.locations[0].id));
  }, [data, locationId]);

  const addItem = (item: SearchProductItem) => {
    setLines((p) =>
      p.some((x) => x.variation_id === item.variation_id)
        ? p.map((x) => (x.variation_id === item.variation_id ? { ...x, quantity: x.quantity + 1 } : x))
        : [
            ...p,
            {
              product_id: item.product_id,
              variation_id: item.variation_id,
              name: item.product_name,
              quantity: 1,
              unit_price: Number(item.default_purchase_price || 0),
            },
          ]
    );
  };

  const totalAmount = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const totalQty = lines.reduce((s, l) => s + Number(l.quantity || 0), 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      const baseReason = (reason === 'Custom' ? customReason : reason).trim();
      const extra = extraNotes.trim();
      const combinedNotes = extra ? (baseReason ? `${baseReason} — ${extra}` : extra) : baseReason;

      await apiRequest('/stock/adjustment-create', {
        method: 'POST',
        body: JSON.stringify({
          location_id: Number(locationId),
          adj_direction: adjDirection,
          adjustment_type: adjType,
          additional_notes: combinedNotes,
          ref_no: refNo,
          transaction_date: txDate,
          total_amount_recovered: Number(recovered || 0),
          items: lines,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-stock-adjustments'] });
      navigate('/stock-adjustments');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Stock adjustment failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/20 flex items-center justify-center shrink-0">
            <SlidersHorizontal className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'নতুন স্টক অ্যাডজাস্টমেন্ট (Add Stock Adjustment)' : 'Add Stock Adjustment'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'ড্যামেজ, মেয়াদোত্তীর্ণ বা গণনার পার্থক্য অনুযায়ী স্টক বাড়ান বা কমান'
                : 'Adjust inventory quantities up (+) or down (-) with reason & recovery tracking'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/stock-adjustments')}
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
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}</label>
          <SelectField
            value={locationId}
            onChange={setLocationId}
            searchable={false}
            options={(data?.locations ?? []).map((l) => ({ value: String(l.id), label: l.name }))}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'অ্যাডজাস্টমেন্টের কারণ *' : 'Adjustment Reason *'}</label>
          <SelectField
            value={reason}
            onChange={setReason}
            searchable={false}
            options={[
              { value: 'Damage Product', label: 'Damage Product' },
              { value: 'Expired', label: 'Expired' },
              { value: 'Stock Count Correction', label: 'Stock Count Correction' },
              { value: 'Custom', label: isBn ? 'অন্যান্য কারণ লিখুন' : 'Write custom reason' },
            ]}
          />
        </div>

        {reason === 'Custom' && (
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'কারণ লিখুন *' : 'Custom Reason *'}</label>
            <input
              type="text"
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              required
              placeholder={isBn ? 'কারণ উল্লেখ করুন...' : 'Enter reason...'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
        )}

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'রেফারেন্স নং' : 'Reference No'}</label>
          <input
            type="text"
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder={isBn ? 'ফাঁকা রাখলে অটো তৈরি হবে' : 'Auto-generated if blank'}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'অ্যাডজাস্টমেন্ট ধরন *' : 'Adj. Direction *'}</label>
          <SelectField
            value={adjDirection}
            onChange={(val) => setAdjDirection(val as 'decrease' | 'increase')}
            searchable={false}
            options={[
              { value: 'decrease', label: isBn ? 'Product (-) — স্টক কমান' : 'Product (-) — Decrease' },
              { value: 'increase', label: isBn ? 'Product (+) — স্টক বাড়ান' : 'Product (+) — Increase' },
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'ক্যাটাগরি' : 'Adjustment Category'}</label>
          <SelectField
            value={adjType}
            onChange={(val) => setAdjType(val as 'normal' | 'abnormal')}
            searchable={false}
            options={[
              { value: 'normal', label: isBn ? 'Normal (স্বাভাবিক)' : 'Normal' },
              { value: 'abnormal', label: isBn ? 'Abnormal (অস্বাভাবিক)' : 'Abnormal' },
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'তারিখ ও সময় *' : 'Adjustment Date & Time *'}</label>
          <input
            type="datetime-local"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            required
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div className="md:col-span-2 lg:col-span-3">
          <label className="block font-semibold opacity-75 mb-1.5">{isBn ? 'অতিরিক্ত নোট (Additional Notes)' : 'Additional Notes'}</label>
          <textarea
            rows={2}
            value={extraNotes}
            onChange={(e) => setExtraNotes(e.target.value)}
            placeholder={isBn ? 'বিস্তারিত মন্তব্য লিখুন (ঐচ্ছিক)...' : 'Optional detailed adjustment notes...'}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
          />
        </div>
      </div>

      <AddStockAdjustmentItemsCard
        isBn={isBn}
        locationId={locationId}
        onAddItem={addItem}
        lines={lines}
        setLines={setLines}
        recovered={recovered}
        setRecovered={setRecovered}
        totalQty={totalQty}
        totalAmount={totalAmount}
        saving={saving}
        onCancel={() => navigate('/stock-adjustments')}
      />
    </form>
  );
}

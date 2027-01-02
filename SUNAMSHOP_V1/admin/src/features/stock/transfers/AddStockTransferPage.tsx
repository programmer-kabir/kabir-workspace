import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Truck } from 'lucide-react';
import { apiRequest } from '../../../lib/api';
import { toLocalDateTimeInput } from '../../../lib/formatters';
import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import { SelectField } from '../../../components/ui/SelectField';
import type { StockLocationOption, StockTransferLine } from './stockTransfersTypes';
import { StockTransferItemsCard } from './StockTransferItemsCard';

export function AddStockTransferPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['admin-st-meta'],
    queryFn: () =>
      apiRequest<{ locations: StockLocationOption[] }>('/stock/transfers'),
  });

  const [txDate, setTxDate] = useState(() => toLocalDateTimeInput());
  const [refNo, setRefNo] = useState('');
  const [status, setStatus] = useState('completed');
  const [fromLoc, setFromLoc] = useState('');
  const [toLoc, setToLoc] = useState('');
  const [shipping, setShipping] = useState('0');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<StockTransferLine[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const locations = data?.locations ?? [];

  useEffect(() => {
    if (locations.length && !fromLoc) {
      setFromLoc(String(locations[0].id));
      if (locations.length > 1) setToLoc(String(locations[1].id));
    }
  }, [locations, fromLoc]);

  const addItem = (item: SearchProductItem) => {
    setLines((p) =>
      p.some((x) => x.variation_id === item.variation_id)
        ? p.map((x) =>
            x.variation_id === item.variation_id ? { ...x, quantity: x.quantity + 1 } : x
          )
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

  const itemsSubTotal = lines.reduce((s, l) => s + l.quantity * l.unit_price, 0);
  const total = itemsSubTotal + Number(shipping || 0);
  const fromName = locations.find((l) => String(l.id) === fromLoc)?.name ?? '—';
  const toName = locations.find((l) => String(l.id) === toLoc)?.name ?? '—';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    setSaving(true);
    try {
      await apiRequest('/stock/transfer-create', {
        method: 'POST',
        body: JSON.stringify({
          transaction_date: txDate,
          ref_no: refNo,
          status,
          from_location_id: Number(fromLoc),
          to_location_id: Number(toLoc),
          shipping_charges: Number(shipping || 0),
          additional_notes: note,
          items: lines,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-stock-transfers'] });
      navigate('/stock-transfers');
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Stock transfer failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'নতুন স্টক ট্রান্সফার (Add Stock Transfer)' : 'Add Stock Transfer'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'এক শাখা থেকে অন্য শাখায় স্টক স্থানান্তর তৈরি করুন'
                : 'Transfer inventory units between business locations'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/stock-transfers')}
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

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'তারিখ ও সময় *' : 'Transfer Date & Time *'}
            </label>
            <input
              type="datetime-local"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              required
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'রেফারেন্স নং' : 'Reference No'}
            </label>
            <input
              type="text"
              value={refNo}
              onChange={(e) => setRefNo(e.target.value)}
              placeholder={isBn ? 'ফাঁকা থাকলে অটো তৈরি হবে' : 'Auto-generated if blank'}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'স্ট্যাটাস *' : 'Status *'}
            </label>
            <SelectField
              value={status}
              onChange={setStatus}
              searchable={false}
              options={[
                { value: 'completed', label: 'Completed' },
                { value: 'in_transit', label: 'In Transit' },
                { value: 'pending', label: 'Pending' },
              ]}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'যে শাখা থেকে *' : 'Location (From) *'}
            </label>
            <SelectField
              value={fromLoc}
              onChange={setFromLoc}
              searchable={false}
              placeholder={isBn ? 'বাছাই করুন' : 'Select source'}
              options={locations.map((l) => ({
                value: String(l.id),
                label: `${l.name} (${l.location_id})`,
              }))}
            />
          </div>

          <div>
            <label className="block font-semibold opacity-75 mb-1.5">
              {isBn ? 'যে শাখায় *' : 'Location (To) *'}
            </label>
            <SelectField
              value={toLoc}
              onChange={setToLoc}
              searchable={false}
              placeholder={isBn ? 'বাছাই করুন' : 'Select destination'}
              options={locations.map((l) => ({
                value: String(l.id),
                label: `${l.name} (${l.location_id})`,
              }))}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-slate-500/6 border border-slate-500/12">
          <div className="flex items-center gap-2">
            <span className="opacity-65 font-medium">{isBn ? 'ট্রান্সফার রুট:' : 'Transfer Route:'}</span>
            <span className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-500/15 font-bold">
              {fromName}
            </span>
            <ArrowRight className="w-4 h-4 opacity-50" />
            <span
              style={{ color: 'var(--ss-accent)' }}
              className="px-2.5 py-0.5 rounded-lg bg-white border border-slate-500/15 font-bold"
            >
              {toName}
            </span>
          </div>
          {fromLoc && toLoc && fromLoc === toLoc && (
            <span className="text-amber-600 font-semibold">
              {isBn
                ? 'সতর্কতা: একই শাখা থেকে একই শাখায় ট্রান্সফার নির্বাচিত হয়েছে।'
                : 'Note: Source and destination branch are the same.'}
            </span>
          )}
        </div>
      </div>

      <StockTransferItemsCard
        isBn={isBn}
        fromLoc={fromLoc}
        lines={lines}
        setLines={setLines}
        onAddItem={addItem}
        shipping={shipping}
        setShipping={setShipping}
        note={note}
        setNote={setNote}
        itemsSubTotal={itemsSubTotal}
        total={total}
      />

      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={() => navigate('/stock-transfers')}
          className="px-4 py-2.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold cursor-pointer"
        >
          {isBn ? 'বাতিল করুন' : 'Cancel'}
        </button>
        <button
          type="submit"
          disabled={saving || lines.length === 0}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'ট্রান্সফার সেভ করুন' : 'Save Stock Transfer'}</span>
        </button>
      </div>
    </form>
  );
}

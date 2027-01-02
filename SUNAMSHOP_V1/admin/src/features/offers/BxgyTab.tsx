import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Gift, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Modal } from '../../components/ui/Modal';
import {
  formatVariationOptionLabel,
  toDatetimeLocal,
  type BxgyOfferRow,
  type OfferVariationOption,
} from './offersTypes';

export function BxgyTab({ isBn }: { isBn: boolean }) {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [nameBn, setNameBn] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [buyScope, setBuyScope] = useState<'product' | 'variation' | 'category'>('product');
  const [buyTargetId, setBuyTargetId] = useState('');
  const [buyQty, setBuyQty] = useState('2');
  const [getMode, setGetMode] = useState<'same_item' | 'specific_variation'>('same_item');
  const [getVariationId, setGetVariationId] = useState('');
  const [getQty, setGetQty] = useState('1');
  const [maxGift, setMaxGift] = useState('');
  const [priority, setPriority] = useState('0');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-offers-bxgy'],
    queryFn: () =>
      apiRequest<{ offers: BxgyOfferRow[]; migration_pending?: boolean }>('/offers/bxgy'),
  });
  const { data: prodRes } = useQuery({
    queryKey: ['admin-offer-products'],
    queryFn: () => apiRequest<{ products: Array<{ id: number; name: string; sku: string }> }>('/products/list'),
  });
  const { data: varRes } = useQuery({
    queryKey: ['admin-offer-variations'],
    queryFn: () =>
      apiRequest<{ items: OfferVariationOption[] }>('/products/search?sellable_only=1&limit=100'),
  });
  const { data: catRes } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<{ categories: Array<{ id: number; name: string }> }>('/products/categories'),
  });

  const offers = data?.offers ?? [];
  const variations = varRes?.items ?? [];

  const openNew = () => {
    setEditId(null);
    setNameBn('');
    setNameEn('');
    setBuyScope('product');
    setBuyTargetId('');
    setBuyQty('2');
    setGetMode('same_item');
    setGetVariationId('');
    setGetQty('1');
    setMaxGift('');
    setPriority('0');
    setStartsAt('');
    setEndsAt('');
    setIsActive(true);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (o: BxgyOfferRow) => {
    setEditId(o.id);
    setNameBn(o.name_bn);
    setNameEn(o.name_en ?? '');
    setBuyScope(o.buy_scope);
    setBuyTargetId(String(o.buy_target_id));
    setBuyQty(String(o.buy_qty));
    setGetMode(o.get_mode);
    setGetVariationId(o.get_variation_id ? String(o.get_variation_id) : '');
    setGetQty(String(o.get_qty));
    setMaxGift(o.max_gift_qty_per_order !== null ? String(o.max_gift_qty_per_order) : '');
    setPriority(String(o.priority ?? 0));
    setStartsAt(toDatetimeLocal(o.starts_at));
    setEndsAt(toDatetimeLocal(o.ends_at));
    setIsActive(Boolean(o.is_active));
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        id: editId,
        name_bn: nameBn.trim(),
        name_en: nameEn.trim(),
        buy_scope: buyScope,
        buy_target_id: Number(buyTargetId || 0),
        buy_qty: Number(buyQty || 2),
        get_mode: getMode,
        get_variation_id: getMode === 'specific_variation' ? Number(getVariationId || 0) : null,
        get_qty: Number(getQty || 1),
        max_gift_qty_per_order: maxGift !== '' ? Number(maxGift) : null,
        priority: Number(priority || 0),
        starts_at: startsAt || null,
        ends_at: endsAt || null,
        is_active: isActive,
      };
      if (editId) {
        await apiRequest(`/offers/bxgy?id=${editId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/offers/bxgy', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await qc.invalidateQueries({ queryKey: ['admin-offers-bxgy'] });
      setModalOpen(false);
      setBannerMsg({
        type: 'ok',
        text: editId
          ? isBn ? 'অফার আপডেট হয়েছে!' : 'BXGY offer updated!'
          : isBn ? 'নতুন Buy X Get Y অফার তৈরি হয়েছে!' : 'Buy X Get Y offer created!',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save offer.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (o: BxgyOfferRow) => {
    setBannerMsg(null);
    try {
      await apiRequest('/offers/bxgy', {
        method: 'POST',
        body: JSON.stringify({ action: 'toggle', id: o.id, is_active: o.is_active ? 0 : 1 }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-offers-bxgy'] });
    } catch (err) {
      setBannerMsg({ type: 'err', text: err instanceof Error ? err.message : 'Toggle failed.' });
    }
  };

  const handleDelete = async (o: BxgyOfferRow) => {
    if (!window.confirm(isBn ? `অফার "${o.name_bn}" মুছে ফেলবেন?` : `Delete offer "${o.name_en || o.name_bn}"?`)) return;
    setBannerMsg(null);
    try {
      await apiRequest(`/offers/bxgy?id=${o.id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin-offers-bxgy'] });
      setBannerMsg({ type: 'ok', text: isBn ? 'অফার মুছে ফেলা হয়েছে।' : 'Offer deleted.' });
    } catch (err) {
      setBannerMsg({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  return (
    <div className="space-y-4">
      {data?.migration_pending && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {isBn
              ? 'ডাটাবেসে phase7_offers.sql এখনো রান করা হয়নি। phpMyAdmin-এ একবার রান করলেই Buy X Get Y চালু হবে।'
              : 'Database migration phase7_offers.sql is pending. Run it once in phpMyAdmin to enable BXGY offers.'}
          </span>
        </div>
      )}

      {bannerMsg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            bannerMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {bannerMsg.text}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">
            {isBn ? 'Buy X Get Y (ফ্রি গিফট অফার)' : 'Buy X Get Y Offers'}
          </h3>
          <p className="text-[11px] text-slate-500">
            {isBn
              ? 'নির্দিষ্ট পরিমাণ পণ্য কিনলে অতিরিক্ত একই পণ্য বা অন্য পণ্য ফ্রি হিসেবে যুক্ত হবে (স্টক অটো কাটা যাবে)।'
              : 'Customers automatically receive extra free item(s) when buying qualifying quantities (stock auto-deducted).'}
          </p>
        </div>
        <button
          type="button"
          onClick={openNew}
          disabled={Boolean(data?.migration_pending)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          {isBn ? 'নতুন BXGY অফার' : 'Add BXGY Offer'}
        </button>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-400">{isBn ? 'লোড হচ্ছে...' : 'Loading...'}</div>
        ) : offers.length === 0 ? (
          <div className="p-10 text-center">
            <Gift className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <div className="text-xs font-bold text-slate-600">
              {isBn ? 'এখনো কোনো Buy X Get Y অফার নেই।' : 'No Buy X Get Y offers yet.'}
            </div>
          </div>
        ) : (
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{isBn ? 'অফারের নাম' : 'Offer'}</th>
                <th className="px-4 py-3">{isBn ? 'কিনতে হবে (Buy X)' : 'Buy Rule (X)'}</th>
                <th className="px-4 py-3">{isBn ? 'ফ্রি পাবে (Get Y)' : 'Free Gift (Y)'}</th>
                <th className="px-4 py-3">{isBn ? 'অগ্রাধিকার' : 'Priority'}</th>
                <th className="px-4 py-3">{isBn ? 'মেয়াদ' : 'Validity'}</th>
                <th className="px-4 py-3">{isBn ? 'অবস্থা' : 'Status'}</th>
                <th className="px-4 py-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {offers.map((o) => (
                <tr key={o.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-bold text-slate-900">
                    {isBn ? o.name_bn : o.name_en || o.name_bn}
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                      {o.buy_qty}×
                    </span>{' '}
                    <span className="font-semibold text-slate-700">{o.buy_target_label}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      {o.get_qty}× FREE
                    </span>{' '}
                    <span className="font-semibold text-slate-700">{o.get_target_label}</span>
                    {o.max_gift_qty_per_order && (
                      <div className="text-[10px] text-slate-400">
                        Max {o.max_gift_qty_per_order}/order
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 font-bold tabular-nums text-slate-700">{o.priority}</td>
                  <td className="px-4 py-3 text-[11px] text-slate-500">
                    <div>{o.starts_at ? o.starts_at.slice(0, 16) : isBn ? 'এখন থেকেই' : 'Anytime'}</div>
                    <div>→ {o.ends_at ? o.ends_at.slice(0, 16) : isBn ? 'সীমাহীন' : 'No expiry'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        o.is_active
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {o.is_active ? (isBn ? 'চালু' : 'Active') : isBn ? 'বন্ধ' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleToggle(o)}
                        title={o.is_active ? 'Deactivate' : 'Activate'}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(o)}
                        title="Edit"
                        className="rounded-lg border border-slate-200 p-1.5 text-indigo-600 hover:bg-indigo-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(o)}
                        title="Delete"
                        className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? (isBn ? 'BXGY অফার এডিট করুন' : 'Edit BXGY Offer') : isBn ? 'নতুন Buy X Get Y অফার' : 'Create BXGY Offer'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-3 text-xs">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'অফারের নাম (বাংলা) *' : 'Name (Bangla) *'}
              </label>
              <input
                type="text"
                required
                value={nameBn}
                onChange={(e) => setNameBn(e.target.value)}
                placeholder="২টি কিনলে ১টি ফ্রি"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'অফারের নাম (English)' : 'Name (English)'}
              </label>
              <input
                type="text"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Buy 2 Get 1 Free"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'Buy ধরন' : 'Buy Scope'}
              </label>
              <select
                value={buyScope}
                onChange={(e) => {
                  setBuyScope(e.target.value as 'product' | 'variation' | 'category');
                  setBuyTargetId('');
                }}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-indigo-500"
              >
                <option value="product">{isBn ? 'পণ্য (সব ভ্যারিয়েন্ট)' : 'Product'}</option>
                <option value="variation">{isBn ? 'নির্দিষ্ট ভ্যারিয়েন্ট' : 'Variation'}</option>
                <option value="category">{isBn ? 'ক্যাটাগরি' : 'Category'}</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'কোনটি কিনলে (X) *' : 'Qualifying Target (X) *'}
              </label>
              <select
                required
                value={buyTargetId}
                onChange={(e) => setBuyTargetId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-indigo-500"
              >
                <option value="">{isBn ? '-- নির্বাচন করুন --' : '-- Select --'}</option>
                {buyScope === 'product' &&
                  (prodRes?.products ?? []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                {buyScope === 'variation' &&
                  variations.map((v) => (
                    <option key={v.variation_id} value={v.variation_id}>
                      {formatVariationOptionLabel(v)}
                    </option>
                  ))}
                {buyScope === 'category' &&
                  (catRes?.categories ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'কিনতে হবে পরিমাণ (X) *' : 'Buy Qty (X) *'}
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={buyQty}
                onChange={(e) => setBuyQty(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'ফ্রি পাবে পরিমাণ (Y) *' : 'Get Free Qty (Y) *'}
              </label>
              <input
                type="number"
                min="1"
                step="1"
                required
                value={getQty}
                onChange={(e) => setGetQty(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'অর্ডারপ্রতি সর্বোচ্চ ফ্রি' : 'Max Free/Order'}
              </label>
              <input
                type="number"
                min="1"
                step="1"
                value={maxGift}
                onChange={(e) => setMaxGift(e.target.value)}
                placeholder={isBn ? 'সীমাহীন' : 'No cap'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'ফ্রি গিফটের ধরন' : 'Free Gift Mode'}
              </label>
              <select
                value={getMode}
                onChange={(e) => setGetMode(e.target.value as 'same_item' | 'specific_variation')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-indigo-500"
              >
                <option value="same_item">{isBn ? 'একই পণ্য ফ্রি' : 'Same Qualifying Item'}</option>
                <option value="specific_variation">{isBn ? 'অন্য নির্দিষ্ট পণ্য/ভ্যারিয়েন্ট' : 'Specific Product/Variation'}</option>
              </select>
            </div>
            {getMode === 'specific_variation' && (
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  {isBn ? 'ফ্রি গিফট পণ্য (Y) *' : 'Gift Variation (Y) *'}
                </label>
                <select
                  required
                  value={getVariationId}
                  onChange={(e) => setGetVariationId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-indigo-500"
                >
                  <option value="">{isBn ? '-- নির্বাচন করুন --' : '-- Select --'}</option>
                  {variations.map((v) => (
                    <option key={v.variation_id} value={v.variation_id}>
                      {formatVariationOptionLabel(v)} (৳{v.sell_price_inc_tax})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'অগ্রাধিকার (Priority)' : 'Priority'}
              </label>
              <input
                type="number"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">{isBn ? 'শুরুর সময়' : 'Starts At'}</label>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">{isBn ? 'শেষের সময়' : 'Ends At'}</label>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5">
            <label className="flex cursor-pointer items-center gap-2 font-bold text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              {isBn ? 'সক্রিয় (Active)' : 'Active'}
            </label>
            <span className="text-[10.5px] text-slate-400">
              {isBn ? 'একই পণ্যে সর্বোচ্চ Priority-র ১টি রুল চলবে' : 'Highest priority rule wins per item'}
            </span>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600 hover:bg-slate-50"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-5 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Offer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

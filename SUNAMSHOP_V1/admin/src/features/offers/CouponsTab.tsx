import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Pencil,
  Plus,
  Power,
  Shuffle,
  Tag,
  Trash2,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Modal } from '../../components/ui/Modal';
import {
  fmtMoney,
  toDatetimeLocal,
  type CouponRow,
  type CouponsSummary,
} from './offersTypes';

function randomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'SUN';
  for (let i = 0; i < 5; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function CouponsTab({ isBn }: { isBn: boolean }) {
  const qc = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [titleBn, setTitleBn] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [dType, setDType] = useState<'percentage' | 'fixed' | 'free_shipping'>('fixed');
  const [dVal, setDVal] = useState('100');
  const [maxCap, setMaxCap] = useState('');
  const [minOrder, setMinOrder] = useState('0');
  const [limitTotal, setLimitTotal] = useState('');
  const [limitUser, setLimitUser] = useState('1');
  const [firstOrderOnly, setFirstOrderOnly] = useState(false);
  const [scopeType, setScopeType] = useState<'all' | 'category' | 'product'>('all');
  const [scopeIds, setScopeIds] = useState<number[]>([]);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-offers-coupons'],
    queryFn: () =>
      apiRequest<{
        coupons: CouponRow[];
        summary: CouponsSummary;
        migration_pending?: boolean;
      }>('/offers/coupons'),
  });

  const { data: catRes } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<{ categories: Array<{ id: number; name: string }> }>('/products/categories'),
  });
  const { data: prodRes } = useQuery({
    queryKey: ['admin-offer-products'],
    queryFn: () => apiRequest<{ products: Array<{ id: number; name: string; sku: string }> }>('/products/list'),
  });

  const coupons = data?.coupons ?? [];
  const summary = data?.summary ?? { total: 0, active: 0, total_redemptions: 0, total_discount: 0 };

  const openNew = () => {
    setEditId(null);
    setCode('');
    setTitleBn('');
    setTitleEn('');
    setDType('percentage');
    setDVal('10');
    setMaxCap('');
    setMinOrder('0');
    setLimitTotal('');
    setLimitUser('1');
    setFirstOrderOnly(false);
    setScopeType('all');
    setScopeIds([]);
    setStartsAt('');
    setEndsAt('');
    setIsActive(true);
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEdit = (c: CouponRow) => {
    setEditId(c.id);
    setCode(c.code);
    setTitleBn(c.title_bn);
    setTitleEn(c.title_en ?? '');
    setDType(c.discount_type);
    setDVal(String(c.discount_value));
    setMaxCap(c.max_discount_amount !== null ? String(c.max_discount_amount) : '');
    setMinOrder(String(c.min_order_amount ?? 0));
    setLimitTotal(c.usage_limit_total !== null ? String(c.usage_limit_total) : '');
    setLimitUser(c.usage_limit_per_user !== null ? String(c.usage_limit_per_user) : '');
    setFirstOrderOnly(Boolean(c.first_order_only));
    setScopeType(c.applies_to_type);
    setScopeIds(c.applies_to_ids ?? []);
    setStartsAt(toDatetimeLocal(c.starts_at));
    setEndsAt(toDatetimeLocal(c.ends_at));
    setIsActive(Boolean(c.is_active));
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
        code: code.toUpperCase().replace(/\s+/g, ''),
        title_bn: titleBn.trim(),
        title_en: titleEn.trim(),
        discount_type: dType,
        discount_value: dType === 'free_shipping' ? 0 : Number(dVal || 0),
        max_discount_amount: dType === 'percentage' && maxCap !== '' ? Number(maxCap) : null,
        min_order_amount: Number(minOrder || 0),
        usage_limit_total: limitTotal !== '' ? Number(limitTotal) : null,
        usage_limit_per_user: limitUser !== '' ? Number(limitUser) : null,
        first_order_only: firstOrderOnly,
        applies_to_type: scopeType,
        applies_to_ids: scopeType === 'all' ? [] : scopeIds,
        starts_at: startsAt || null,
        ends_at: endsAt || null,
        is_active: isActive,
      };
      if (editId) {
        await apiRequest(`/offers/coupons?id=${editId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/offers/coupons', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      await qc.invalidateQueries({ queryKey: ['admin-offers-coupons'] });
      setModalOpen(false);
      setBannerMsg({
        type: 'ok',
        text: editId
          ? isBn ? 'কুপন আপডেট হয়েছে!' : 'Coupon updated!'
          : isBn ? 'নতুন কুপন তৈরি হয়েছে!' : 'Coupon created!',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save coupon.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (c: CouponRow) => {
    setBannerMsg(null);
    try {
      await apiRequest('/offers/coupons', {
        method: 'POST',
        body: JSON.stringify({ action: 'toggle', id: c.id, is_active: c.is_active ? 0 : 1 }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-offers-coupons'] });
    } catch (err) {
      setBannerMsg({ type: 'err', text: err instanceof Error ? err.message : 'Toggle failed.' });
    }
  };

  const handleDelete = async (c: CouponRow) => {
    if (!window.confirm(isBn ? `কুপন "${c.code}" মুছে ফেলবেন?` : `Delete coupon "${c.code}"?`)) return;
    setBannerMsg(null);
    try {
      await apiRequest(`/offers/coupons?id=${c.id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin-offers-coupons'] });
      setBannerMsg({ type: 'ok', text: isBn ? 'কুপন মুছে ফেলা হয়েছে।' : 'Coupon deleted.' });
    } catch (err) {
      setBannerMsg({ type: 'err', text: err instanceof Error ? err.message : 'Delete failed.' });
    }
  };

  const toggleScopeId = (id: number) => {
    setScopeIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  return (
    <div className="space-y-4">
      {data?.migration_pending && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {isBn
              ? 'ডাটাবেসে phase7_offers.sql এখনো রান করা হয়নি। phpMyAdmin-এ একবার রান করলেই কুপন তৈরি করা যাবে।'
              : 'Database migration phase7_offers.sql is pending. Run it once in phpMyAdmin to enable coupons.'}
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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-bold text-slate-400">{isBn ? 'মোট কুপন' : 'Total Coupons'}</div>
          <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{summary.total}</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-[11px] font-bold text-emerald-700">{isBn ? 'সক্রিয় কুপন' : 'Active Coupons'}</div>
          <div className="mt-1 text-2xl font-black text-emerald-800 tabular-nums">{summary.active}</div>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
          <div className="text-[11px] font-bold text-indigo-700">{isBn ? 'মোট ব্যবহার' : 'Total Uses'}</div>
          <div className="mt-1 text-2xl font-black text-indigo-800 tabular-nums">{summary.total_redemptions}</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-bold text-slate-400">{isBn ? 'মোট ছাড় দেওয়া' : 'Discount Given'}</div>
          <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{fmtMoney(summary.total_discount)}</div>
        </div>
      </div>

      {/* Header + Add CTA */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-extrabold text-slate-900">
          {isBn ? 'কুপন / প্রোমো কোড তালিকা' : 'Coupon & Promo Codes'}
        </h3>
        <button
          type="button"
          onClick={openNew}
          disabled={Boolean(data?.migration_pending)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          {isBn ? 'নতুন কুপন তৈরি করুন' : 'Add Coupon'}
        </button>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        {isLoading ? (
          <div className="p-8 text-center text-xs text-slate-400">{isBn ? 'লোড হচ্ছে...' : 'Loading...'}</div>
        ) : coupons.length === 0 ? (
          <div className="p-10 text-center">
            <Tag className="mx-auto mb-2 h-8 w-8 text-slate-300" />
            <div className="text-xs font-bold text-slate-600">
              {isBn ? 'এখনো কোনো কুপন তৈরি করা হয়নি।' : 'No coupons created yet.'}
            </div>
          </div>
        ) : (
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">{isBn ? 'কোড' : 'Code'}</th>
                <th className="px-4 py-3">{isBn ? 'অফার' : 'Discount'}</th>
                <th className="px-4 py-3">{isBn ? 'ন্যূনতম অর্ডার' : 'Min Order'}</th>
                <th className="px-4 py-3">{isBn ? 'ব্যবহার' : 'Usage'}</th>
                <th className="px-4 py-3">{isBn ? 'মেয়াদ' : 'Validity'}</th>
                <th className="px-4 py-3">{isBn ? 'অবস্থা' : 'Status'}</th>
                <th className="px-4 py-3 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {coupons.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="inline-flex rounded-lg bg-slate-900 px-2.5 py-1 font-mono text-[11px] font-extrabold text-white">
                      {c.code}
                    </div>
                    <div className="mt-1 text-[11px] font-semibold text-slate-600">
                      {isBn ? c.title_bn : c.title_en || c.title_bn}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-bold text-indigo-700">
                    {c.discount_type === 'free_shipping'
                      ? isBn ? 'ফ্রি ডেলিভারি' : 'Free Shipping'
                      : c.discount_type === 'percentage'
                        ? `${c.discount_value}%${c.max_discount_amount ? ` (max ৳${c.max_discount_amount})` : ''}`
                        : fmtMoney(c.discount_value)}
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {Boolean(c.first_order_only) && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                          {isBn ? '১ম অর্ডার' : '1st Order'}
                        </span>
                      )}
                      {c.applies_to_type !== 'all' && (
                        <span className="rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700">
                          {c.applies_to_type} ({c.applies_to_ids.length})
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-slate-700">
                    {fmtMoney(c.min_order_amount)}
                  </td>
                  <td className="px-4 py-3 font-semibold tabular-nums text-slate-700">
                    {c.used_count} / {c.usage_limit_total ?? '∞'}
                    {c.usage_limit_per_user && (
                      <div className="text-[10px] text-slate-400">
                        {isBn ? `জনপ্রতি ${c.usage_limit_per_user}` : `${c.usage_limit_per_user}/user`}
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-500">
                    <div>{c.starts_at ? c.starts_at.slice(0, 16) : isBn ? 'এখন থেকেই' : 'Anytime'}</div>
                    <div>→ {c.ends_at ? c.ends_at.slice(0, 16) : isBn ? 'সীমাহীন' : 'No expiry'}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${
                        c.is_active
                          ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {c.is_active ? (isBn ? 'চালু' : 'Active') : isBn ? 'বন্ধ' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void handleToggle(c)}
                        title={c.is_active ? 'Deactivate' : 'Activate'}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        title="Edit"
                        className="rounded-lg border border-slate-200 p-1.5 text-indigo-600 hover:bg-indigo-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDelete(c)}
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

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? (isBn ? 'কুপন এডিট করুন' : 'Edit Coupon') : isBn ? 'নতুন কুপন তৈরি করুন' : 'Create Coupon'}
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
                {isBn ? 'কুপন কোড *' : 'Coupon Code *'}
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                  placeholder="WELCOME10"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono font-bold uppercase outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setCode(randomCode())}
                  title="Generate code"
                  className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-600 hover:bg-slate-100"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'অফারের ধরন' : 'Discount Type'}
              </label>
              <select
                value={dType}
                onChange={(e) => setDType(e.target.value as 'percentage' | 'fixed' | 'free_shipping')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-semibold outline-none focus:border-indigo-500"
              >
                <option value="percentage">{isBn ? 'শতাংশ (%)' : 'Percentage (%)'}</option>
                <option value="fixed">{isBn ? 'নির্দিষ্ট টাকা (৳)' : 'Fixed Amount (৳)'}</option>
                <option value="free_shipping">{isBn ? 'ফ্রি ডেলিভারি' : 'Free Delivery'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'শিরোনাম (বাংলা) *' : 'Title (Bangla) *'}
              </label>
              <input
                type="text"
                required
                value={titleBn}
                onChange={(e) => setTitleBn(e.target.value)}
                placeholder="প্রথম অর্ডারে ১০% ছাড়"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'শিরোনাম (English)' : 'Title (English)'}
              </label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="10% off first order"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {dType !== 'free_shipping' && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  {dType === 'percentage' ? (isBn ? 'ছাড়ের হার (%) *' : 'Percent (%) *') : isBn ? 'ছাড় (৳) *' : 'Amount (৳) *'}
                </label>
                <input
                  type="number"
                  min="0.01"
                  max={dType === 'percentage' ? '100' : undefined}
                  step="0.01"
                  required
                  value={dVal}
                  onChange={(e) => setDVal(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
                />
              </div>
              {dType === 'percentage' && (
                <div>
                  <label className="mb-1 block font-bold text-slate-700">
                    {isBn ? 'সর্বোচ্চ ছাড় ক্যাপ (৳)' : 'Max Cap (৳)'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={maxCap}
                    onChange={(e) => setMaxCap(e.target.value)}
                    placeholder={isBn ? 'ঐচ্ছিক' : 'Optional'}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
                  />
                </div>
              )}
              <div>
                <label className="mb-1 block font-bold text-slate-700">
                  {isBn ? 'ন্যূনতম অর্ডার (৳)' : 'Min Order (৳)'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={minOrder}
                  onChange={(e) => setMinOrder(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          )}

          {dType === 'free_shipping' && (
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'ন্যূনতম অর্ডার (৳)' : 'Min Order (৳)'}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={minOrder}
                onChange={(e) => setMinOrder(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'মোট ব্যবহার সীমা (খালি = সীমাহীন)' : 'Total Usage Limit'}
              </label>
              <input
                type="number"
                min="1"
                value={limitTotal}
                onChange={(e) => setLimitTotal(e.target.value)}
                placeholder={isBn ? 'সীমাহীন' : 'Unlimited'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">
                {isBn ? 'জনপ্রতি ব্যবহার সীমা' : 'Per-User Limit'}
              </label>
              <input
                type="number"
                min="1"
                value={limitUser}
                onChange={(e) => setLimitUser(e.target.value)}
                placeholder={isBn ? 'সীমাহীন' : 'Unlimited'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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

          <div>
            <label className="mb-1 block font-bold text-slate-700">
              {isBn ? 'কোন পণ্যে প্রযোজ্য' : 'Applies To'}
            </label>
            <select
              value={scopeType}
              onChange={(e) => {
                setScopeType(e.target.value as 'all' | 'category' | 'product');
                setScopeIds([]);
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 outline-none focus:border-indigo-500"
            >
              <option value="all">{isBn ? 'সব পণ্য' : 'All Products'}</option>
              <option value="category">{isBn ? 'নির্দিষ্ট ক্যাটাগরি' : 'Specific Categories'}</option>
              <option value="product">{isBn ? 'নির্দিষ্ট পণ্য' : 'Specific Products'}</option>
            </select>

            {scopeType !== 'all' && (
              <div className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2">
                {(scopeType === 'category'
                  ? (catRes?.categories ?? []).map((c) => ({ id: c.id, label: c.name }))
                  : (prodRes?.products ?? []).map((p) => ({ id: p.id, label: `${p.name} (${p.sku})` }))
                ).map((item) => (
                  <label key={item.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-white">
                    <input
                      type="checkbox"
                      checked={scopeIds.includes(item.id)}
                      onChange={() => toggleScopeId(item.id)}
                      className="accent-indigo-600"
                    />
                    <span className="truncate font-medium text-slate-700">{item.label}</span>
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-5 rounded-xl bg-slate-50 px-3.5 py-2.5">
            <label className="flex cursor-pointer items-center gap-2 font-bold text-slate-700">
              <input
                type="checkbox"
                checked={firstOrderOnly}
                onChange={(e) => setFirstOrderOnly(e.target.checked)}
                className="h-4 w-4 accent-indigo-600"
              />
              {isBn ? 'শুধু প্রথম অর্ডারে' : 'First order only'}
            </label>
            <label className="flex cursor-pointer items-center gap-2 font-bold text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              {isBn ? 'সক্রিয় (Active)' : 'Active'}
            </label>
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
              {saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Coupon'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

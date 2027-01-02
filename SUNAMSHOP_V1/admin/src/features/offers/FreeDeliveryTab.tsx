import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Save, Truck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { fmtMoney, toDatetimeLocal, type DeliveryOfferSettings } from './offersTypes';

export function FreeDeliveryTab({ isBn }: { isBn: boolean }) {
  const qc = useQueryClient();
  const [defaultCharge, setDefaultCharge] = useState('60');
  const [enabled, setEnabled] = useState(false);
  const [minAmount, setMinAmount] = useState('1000');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [allowStack, setAllowStack] = useState(true);
  const [bannerBn, setBannerBn] = useState('৳ ১,০০০+ অর্ডারে সম্পূর্ণ ফ্রি ডেলিভারি!');
  const [bannerEn, setBannerEn] = useState('Free delivery on orders of ৳ 1,000+!');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-offers-delivery'],
    queryFn: () =>
      apiRequest<{ settings: DeliveryOfferSettings; migration_pending?: boolean }>('/offers/delivery'),
  });

  useEffect(() => {
    if (!data?.settings) return;
    const s = data.settings;
    setDefaultCharge(String(s.default_delivery_charge ?? 0));
    setEnabled(Boolean(s.free_delivery_enabled));
    setMinAmount(String(s.free_delivery_min_amount ?? 0));
    setStartsAt(toDatetimeLocal(s.free_delivery_starts_at));
    setEndsAt(toDatetimeLocal(s.free_delivery_ends_at));
    setAllowStack(Boolean(s.allow_coupon_stack_with_bxgy));
    setBannerBn(s.promo_banner_bn || '');
    setBannerEn(s.promo_banner_en || '');
  }, [data?.settings]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest('/offers/delivery', {
        method: 'POST',
        body: JSON.stringify({
          default_delivery_charge: Number(defaultCharge || 0),
          free_delivery_enabled: enabled,
          free_delivery_min_amount: Number(minAmount || 0),
          free_delivery_starts_at: startsAt || null,
          free_delivery_ends_at: endsAt || null,
          allow_coupon_stack_with_bxgy: allowStack,
          promo_banner_bn: bannerBn.trim(),
          promo_banner_en: bannerEn.trim(),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-offers-delivery'] });
      setFeedback({
        type: 'ok',
        text: isBn ? 'ফ্রি ডেলিভারি সেটিংস সফলভাবে সেভ হয়েছে!' : 'Free delivery settings saved!',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-400">
        {isBn ? 'সেটিংস লোড হচ্ছে...' : 'Loading delivery offer settings...'}
      </div>
    );
  }

  const parsedMin = Math.max(0, Number(minAmount || 0));
  const sampleSubtotal = Math.round(parsedMin * 0.6);
  const sampleGap = Math.max(0, parsedMin - sampleSubtotal);

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <Truck className="h-4 w-4 text-indigo-600" />
            <h3 className="text-sm font-extrabold text-slate-900">
              {isBn ? 'ডেলিভারি চার্জ ও ফ্রি ডেলিভারি নিয়ম' : 'Delivery Charge & Free Delivery Rules'}
            </h3>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'ডিফল্ট ডেলিভারি চার্জ (৳)' : 'Default Delivery Charge (৳)'}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={defaultCharge}
                onChange={(e) => setDefaultCharge(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'ফ্রি ডেলিভারির ন্যূনতম অর্ডার (৳)' : 'Free Delivery Minimum Order (৳)'}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={minAmount}
                onChange={(e) => setMinAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
              <p className="mt-1 text-[10px] text-slate-400">
                {isBn ? 'কুপন ছাড়ের পরের টাকার ওপর হিসাব হবে।' : 'Checked against subtotal after coupon discount.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'শুরুর তারিখ (ঐচ্ছিক)' : 'Starts At (optional)'}
              </label>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'শেষের তারিখ (ঐচ্ছিক)' : 'Ends At (optional)'}
              </label>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={(e) => setEndsAt(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="space-y-2.5 rounded-xl bg-slate-50 p-3.5">
            <label className="flex cursor-pointer items-center justify-between gap-3 text-xs font-bold text-slate-800">
              <span>{isBn ? 'অটো ফ্রি ডেলিভারি চালু রাখুন' : 'Enable Auto Free Delivery Threshold'}</span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-slate-200/70 pt-2.5 text-xs font-bold text-slate-800">
              <span>
                {isBn
                  ? 'কুপন ও Buy X Get Y একসাথে কাজ করবে (Stacking)'
                  : 'Allow Coupons to Stack with Buy X Get Y'}
              </span>
              <input
                type="checkbox"
                checked={allowStack}
                onChange={(e) => setAllowStack(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-600"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'স্টোর ব্যানার টেক্সট (বাংলা)' : 'Store Banner Text (Bangla)'}
              </label>
              <input
                type="text"
                value={bannerBn}
                onChange={(e) => setBannerBn(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'স্টোর ব্যানার টেক্সট (English)' : 'Store Banner Text (English)'}
              </label>
              <input
                type="text"
                value={bannerEn}
                onChange={(e) => setBannerEn(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেটিংস সেভ করুন' : 'Save Settings'}
            </button>
          </div>
        </div>

        {/* Live Storefront Preview Card */}
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            {isBn ? 'User Portal লাইভ প্রিভিউ' : 'User Portal Live Preview'}
          </h4>

          <div className="space-y-2 rounded-2xl border border-indigo-200/70 bg-gradient-to-r from-indigo-50 to-emerald-50 p-4">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-800">
              <span className="flex items-center gap-1.5">
                <Truck className="h-4 w-4 text-emerald-600" />
                {enabled
                  ? isBn
                    ? `আর ${fmtMoney(sampleGap)} যোগ করলেই ফ্রি ডেলিভারি!`
                    : `Add ${fmtMoney(sampleGap)} more for Free Delivery!`
                  : isBn
                    ? 'অটো ফ্রি ডেলিভারি বন্ধ আছে'
                    : 'Auto free delivery is disabled'}
              </span>
              {enabled && <span className="text-[11px] font-extrabold text-indigo-700">60%</span>}
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/80">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all"
                style={{ width: enabled ? '60%' : '0%' }}
              />
            </div>
            <p className="text-[11px] text-slate-600">{isBn ? bannerBn : bannerEn}</p>
          </div>

          <div className="rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5 text-slate-600">
            <div className="flex justify-between">
              <span>{isBn ? 'বেস ডেলিভারি চার্জ:' : 'Base Delivery Fee:'}</span>
              <span className="font-bold text-slate-900">{fmtMoney(Number(defaultCharge || 0))}</span>
            </div>
            <div className="flex justify-between">
              <span>{isBn ? 'থ্রেশহোল্ড:' : 'Free Delivery At:'}</span>
              <span className="font-bold text-emerald-700">
                {enabled ? `${fmtMoney(parsedMin)}+` : isBn ? 'বন্ধ' : 'Off'}
              </span>
            </div>
            <div className="flex justify-between">
              <span>{isBn ? 'কুপন + BXGY স্ট্যাক:' : 'Coupon + BXGY Stack:'}</span>
              <span className="font-bold text-indigo-700">
                {allowStack ? (isBn ? 'অনুমোদিত' : 'Allowed') : isBn ? 'নিষিদ্ধ' : 'Blocked'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
}

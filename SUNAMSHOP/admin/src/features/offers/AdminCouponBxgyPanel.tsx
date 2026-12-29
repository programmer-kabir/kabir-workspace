import { useEffect, useState } from 'react';
import { Coins, Gift, Tag, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';

export interface AdminOfferPreviewLine {
  product_id: number;
  variation_id: number;
  quantity: number;
  unit_price_before_discount: number;
  name: string;
  variation_name?: string | null;
  offer_name_bn: string;
  offer_name_en: string;
}

export interface AdminOfferPreview {
  tables_ready: boolean;
  free_lines: AdminOfferPreviewLine[];
  applied_coupon: {
    id: number;
    code: string;
    discount_amount: number;
    free_shipping: boolean;
  } | null;
  coupon_discount: number;
  coupon_error: string | null;
  free_shipping_applied: boolean;
  warnings: string[];
  reward_credit?: {
    eligible: boolean;
    reason?: string | null;
    balance: number;
    taka_value: number;
    min_redeem_credits: number;
    credit_value_taka: number;
    max_redeem_percent: number;
    credits_applied: number;
    discount_amount: number;
    error: string | null;
  };
}

export function useAdminOfferPreview(opts: {
  locationId: number;
  contactId: number;
  items: Array<{ variation_id: number; quantity: number; unit_price: number }>;
  couponCode: string;
  rewardCreditsToUse?: number;
  enabled?: boolean;
}) {
  const { locationId, contactId, items, couponCode, rewardCreditsToUse = 0, enabled = true } = opts;
  const [preview, setPreview] = useState<AdminOfferPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const itemsSig = JSON.stringify(items);

  useEffect(() => {
    if (!enabled || items.length === 0) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      void apiRequest<AdminOfferPreview>('/offers/preview', {
        method: 'POST',
        body: JSON.stringify({
          location_id: locationId,
          contact_id: contactId || null,
          items,
          coupon_code: couponCode || '',
          reward_credits_to_use: rewardCreditsToUse > 0 ? rewardCreditsToUse : 0,
        }),
      })
        .then((res) => {
          if (!cancelled) setPreview(res);
        })
        .catch(() => {
          if (!cancelled) setPreview(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationId, contactId, itemsSig, couponCode, rewardCreditsToUse, enabled]);

  return { preview, loading };
}

export function AdminCouponBxgyPanel({
  couponInput,
  setCouponInput,
  appliedCouponCode,
  onApply,
  onRemove,
  rcInput = '',
  setRcInput,
  appliedRcCredits = 0,
  onApplyRc,
  onClearRc,
  preview,
  loading,
}: {
  couponInput: string;
  setCouponInput: (v: string) => void;
  appliedCouponCode: string;
  onApply: () => void;
  onRemove: () => void;
  rcInput?: string;
  setRcInput?: (v: string) => void;
  appliedRcCredits?: number;
  onApplyRc?: (credits: number) => void;
  onClearRc?: () => void;
  preview: AdminOfferPreview | null;
  loading: boolean;
}) {
  const freeLines = preview?.free_lines ?? [];
  const rcInfo = preview?.reward_credit;
  const hasError = Boolean(appliedCouponCode && preview?.coupon_error);

  return (
    <div className="space-y-2 rounded-xl border border-indigo-200/70 bg-indigo-50/40 p-2.5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-800">
          <Tag className="h-3.5 w-3.5" />
          Promo / Coupon
        </span>
        {loading && <span className="text-[10px] text-slate-400">Checking...</span>}
      </div>

      {preview?.applied_coupon ? (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800">
          <span>
            <span className="font-mono">{preview.applied_coupon.code}</span> ·{' '}
            {preview.applied_coupon.free_shipping
              ? 'Free Delivery'
              : `-${formatBDT(preview.applied_coupon.discount_amount)}`}
          </span>
          <button
            type="button"
            onClick={onRemove}
            className="rounded p-0.5 hover:bg-emerald-100"
            title="Remove coupon"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex gap-1.5">
          <input
            type="text"
            value={couponInput}
            onChange={(e) => setCouponInput(e.target.value.toUpperCase().replace(/\s+/g, ''))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                onApply();
              }
            }}
            placeholder="WELCOME10"
            className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] uppercase outline-none focus:border-indigo-500"
          />
          <button
            type="button"
            disabled={!couponInput.trim() || loading}
            onClick={onApply}
            className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-600 disabled:opacity-40"
          >
            Apply
          </button>
        </div>
      )}

      {hasError && (
        <div className="text-[11px] font-semibold text-rose-600">{preview?.coupon_error}</div>
      )}

      {freeLines.length > 0 && (
        <div className="space-y-1 pt-1">
          {freeLines.map((fl, i) => (
            <div
              key={`${fl.variation_id}-${i}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800"
            >
              <span className="inline-flex items-center gap-1 truncate">
                <Gift className="h-3 w-3 shrink-0" />
                <span className="rounded bg-emerald-600 px-1 text-[9px] font-extrabold text-white">FREE</span>
                <span className="truncate">{fl.name}</span>
              </span>
              <span className="shrink-0 font-bold ss-num">×{fl.quantity} (৳0)</span>
            </div>
          ))}
        </div>
      )}

      {(preview?.warnings ?? []).length > 0 && (
        <div className="space-y-0.5 text-[10.5px] font-semibold text-amber-700">
          {preview!.warnings.map((w, i) => (
            <div key={i}>⚠ {w}</div>
          ))}
        </div>
      )}

      {rcInfo?.eligible && rcInfo.balance > 0 && onApplyRc && setRcInput && (
        <div className="mt-1 space-y-1.5 rounded-lg border border-amber-200 bg-amber-50/75 p-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-amber-900">
            <span className="inline-flex items-center gap-1">
              <Coins className="h-3.5 w-3.5 text-amber-600" />
              Reward Credits
            </span>
            <span className="ss-num">{rcInfo.balance} cr ({formatBDT(rcInfo.taka_value)})</span>
          </div>
          <div className="flex gap-1.5">
            <input
              type="number"
              min="0"
              max={Math.floor(rcInfo.balance)}
              step="1"
              value={rcInput}
              onChange={(e) => setRcInput(e.target.value)}
              placeholder={`Use credits (min ${Math.floor(rcInfo.min_redeem_credits)})`}
              className="w-full rounded-lg border border-amber-200 bg-white px-2 py-1 text-[11px] outline-none focus:border-amber-500"
            />
            <button
              type="button"
              onClick={() => {
                const whole = Math.max(0, Math.floor(Number(rcInput || 0)));
                setRcInput(whole > 0 ? String(whole) : '');
                onApplyRc(whole);
              }}
              className="shrink-0 rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
            >
              Use
            </button>
            <button
              type="button"
              onClick={() => {
                const whole = Math.max(0, Math.floor(rcInfo.balance));
                setRcInput(String(whole));
                onApplyRc(whole);
              }}
              className="shrink-0 rounded-lg border border-amber-300 bg-white px-2 py-1 text-[10.5px] font-bold text-amber-800 hover:bg-amber-100"
            >
              All
            </button>
          </div>
          {rcInfo.discount_amount > 0 && (
            <div className="flex items-center justify-between text-[10.5px] font-bold text-amber-800">
              <span>Applied: {rcInfo.credits_applied} cr (-{formatBDT(rcInfo.discount_amount)})</span>
              {appliedRcCredits > 0 && onClearRc && (
                <button type="button" onClick={onClearRc} className="text-rose-600 hover:underline">Remove</button>
              )}
            </div>
          )}
          {rcInfo.error && <div className="text-[10.5px] font-semibold text-rose-600">{rcInfo.error}</div>}
        </div>
      )}
    </div>
  );
}

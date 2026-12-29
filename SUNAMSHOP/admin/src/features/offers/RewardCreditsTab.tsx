import { useEffect, useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  History,
  Plus,
  Power,
  Save,
  Search,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Modal } from '../../components/ui/Modal';
import { fmtMoney } from './offersTypes';

interface RewardSettings {
  enabled: boolean;
  earn_per_amount: number;
  earn_credits: number;
  credit_value_taka: number;
  min_redeem_credits: number;
  max_redeem_percent: number;
  earn_trigger: 'paid_or_delivered' | 'on_final';
  expiry_days: number | null;
  exclude_delivery_from_earn: boolean;
  allow_stack_with_coupon: boolean;
}

interface RewardCustomerRow {
  id: number;
  code: string | null;
  name: string;
  mobile: string | null;
  reward_credit_balance: number;
  reward_credit_enabled: number;
  is_approved_investor: boolean;
  total_earned: number;
  total_redeemed: number;
}

interface LedgerRow {
  id: number;
  entry_type: string;
  credits: string;
  taka_value: string;
  balance_after: string;
  invoice_no: string | null;
  note: string | null;
  created_at: string;
}

export function RewardCreditsTab({ isBn }: { isBn: boolean }) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [earnPer, setEarnPer] = useState('100');
  const [earnCredits, setEarnCredits] = useState('1');
  const [valueTaka, setValueTaka] = useState('1');
  const [minRedeem, setMinRedeem] = useState('1');
  const [maxPct, setMaxPct] = useState('100');
  const [trigger, setTrigger] = useState<'paid_or_delivered' | 'on_final'>('paid_or_delivered');
  const [expiryDays, setExpiryDays] = useState('');
  const [excludeDelivery, setExcludeDelivery] = useState(true);
  const [stackCoupon, setStackCoupon] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [adjustTarget, setAdjustTarget] = useState<RewardCustomerRow | null>(null);
  const [adjustMode, setAdjustMode] = useState<'add' | 'deduct'>('add');
  const [adjustAmt, setAdjustAmt] = useState('');
  const [adjustNote, setAdjustNote] = useState('');
  const [adjustSaving, setAdjustSaving] = useState(false);
  const [adjustErr, setAdjustErr] = useState<string | null>(null);

  const [ledgerTarget, setLedgerTarget] = useState<RewardCustomerRow | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-offers-rewards', search],
    queryFn: () =>
      apiRequest<{
        migration_pending: boolean;
        settings: RewardSettings;
        summary: {
          eligible_customers: number;
          total_balance: number;
          total_earned: number;
          total_redeemed: number;
        };
        customers: RewardCustomerRow[];
      }>(`/offers/rewards${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ''}`),
  });

  const ledgerQuery = useQuery({
    queryKey: ['admin-offers-rewards-ledger', ledgerTarget?.id],
    enabled: Boolean(ledgerTarget?.id),
    queryFn: () =>
      apiRequest<{ ledger: LedgerRow[] }>(`/offers/rewards?contact_id=${ledgerTarget!.id}`),
  });

  useEffect(() => {
    if (!data?.settings) return;
    const s = data.settings;
    setEnabled(Boolean(s.enabled));
    setEarnPer(String(s.earn_per_amount ?? 100));
    setEarnCredits(String(s.earn_credits ?? 1));
    setValueTaka(String(s.credit_value_taka ?? 1));
    setMinRedeem(String(s.min_redeem_credits ?? 1));
    setMaxPct(String(s.max_redeem_percent ?? 100));
    setTrigger(s.earn_trigger === 'on_final' ? 'on_final' : 'paid_or_delivered');
    setExpiryDays(s.expiry_days ? String(s.expiry_days) : '');
    setExcludeDelivery(Boolean(s.exclude_delivery_from_earn));
    setStackCoupon(Boolean(s.allow_stack_with_coupon));
  }, [data?.settings]);

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await apiRequest('/offers/rewards', {
        method: 'POST',
        body: JSON.stringify({
          action: 'save_settings',
          enabled,
          earn_per_amount: Number(earnPer || 100),
          earn_credits: Math.max(1, Math.floor(Number(earnCredits || 1))),
          credit_value_taka: Number(valueTaka || 1),
          min_redeem_credits: Math.max(0, Math.floor(Number(minRedeem || 0))),
          max_redeem_percent: Number(maxPct || 100),
          earn_trigger: trigger,
          expiry_days: expiryDays.trim() !== '' ? Number(expiryDays) : null,
          exclude_delivery_from_earn: excludeDelivery,
          allow_stack_with_coupon: stackCoupon,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-offers-rewards'] });
      setFeedback({
        type: 'ok',
        text: isBn ? 'Reward Credit সেটিংস সফলভাবে সেভ হয়েছে!' : 'Reward Credit settings saved!',
      });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCustomer = async (c: RewardCustomerRow) => {
    setFeedback(null);
    try {
      await apiRequest('/offers/rewards', {
        method: 'POST',
        body: JSON.stringify({
          action: 'toggle_customer',
          contact_id: c.id,
          enabled: c.reward_credit_enabled ? 0 : 1,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-offers-rewards'] });
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Toggle failed.' });
    }
  };

  const handleAdjust = async (e: FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    setAdjustSaving(true);
    setAdjustErr(null);
    try {
      await apiRequest('/offers/rewards', {
        method: 'POST',
        body: JSON.stringify({
          action: 'adjust',
          contact_id: adjustTarget.id,
          mode: adjustMode,
          credits: Math.max(0, Math.floor(Number(adjustAmt || 0))),
          note: adjustNote.trim(),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-offers-rewards'] });
      setAdjustTarget(null);
      setAdjustAmt('');
      setAdjustNote('');
      setFeedback({
        type: 'ok',
        text: isBn ? 'ক্রেডিট ব্যালেন্স আপডেট হয়েছে!' : 'Customer reward credit updated!',
      });
    } catch (err) {
      setAdjustErr(err instanceof Error ? err.message : 'Adjustment failed.');
    } finally {
      setAdjustSaving(false);
    }
  };

  const summary = data?.summary ?? { eligible_customers: 0, total_balance: 0, total_earned: 0, total_redeemed: 0 };
  const sampleSpend = 500;
  const sampleEarn = Math.floor(sampleSpend / Math.max(0.01, Number(earnPer || 100))) * Math.max(1, Math.floor(Number(earnCredits || 1)));
  const sampleVal = sampleEarn * Math.max(0.01, Number(valueTaka || 1));

  return (
    <div className="space-y-4">
      {data?.migration_pending && (
        <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {isBn
              ? 'ডাটাবেসে phase8_reward_credits.sql এখনো রান করা হয়নি। phpMyAdmin-এ একবার রান করলেই Customer Reward Credit চালু হবে।'
              : 'Database migration phase8_reward_credits.sql is pending. Run it once in phpMyAdmin to enable Reward Credits.'}
          </span>
        </div>
      )}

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

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="text-[11px] font-bold text-slate-400">
            {isBn ? 'যোগ্য কাস্টমার (নন-ইনভেস্টর)' : 'Eligible Customers'}
          </div>
          <div className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{summary.eligible_customers}</div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
          <div className="text-[11px] font-bold text-amber-700">
            {isBn ? 'মোট সক্রিয় ব্যালেন্স' : 'Active Credit Balance'}
          </div>
          <div className="mt-1 text-2xl font-black text-amber-800 tabular-nums">{summary.total_balance} cr</div>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
          <div className="text-[11px] font-bold text-emerald-700">{isBn ? 'মোট অর্জিত' : 'Total Earned'}</div>
          <div className="mt-1 text-2xl font-black text-emerald-800 tabular-nums">{summary.total_earned} cr</div>
        </div>
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-4">
          <div className="text-[11px] font-bold text-indigo-700">{isBn ? 'মোট ব্যবহৃত' : 'Total Redeemed'}</div>
          <div className="mt-1 text-2xl font-black text-indigo-800 tabular-nums">{summary.total_redeemed} cr</div>
        </div>
      </div>

      {/* Settings Form */}
      <form onSubmit={handleSaveSettings} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <Coins className="h-4 w-4 text-amber-600" />
              <h3 className="text-sm font-extrabold text-slate-900">
                {isBn ? 'Customer-Only Reward Credit নিয়ম' : 'Customer-Only Reward Credit Rules'}
              </h3>
            </div>
            <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-extrabold">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              <span className={enabled ? 'text-emerald-700' : 'text-slate-500'}>
                {enabled ? (isBn ? 'সিস্টেম চালু (ON)' : 'Program ON') : isBn ? 'বন্ধ (OFF)' : 'Program OFF'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'কত টাকায় (৳)' : 'Spend Amount (৳)'}
              </label>
              <input type="number" min="1" step="0.01" value={earnPer} onChange={(e) => setEarnPer(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'কত Credit পাবে' : 'Credits Earned'}
              </label>
              <input type="number" min="1" step="1" value={earnCredits} onChange={(e) => setEarnCredits(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? '১ Credit = কত ৳' : '1 Credit Value (৳)'}
              </label>
              <input type="number" min="0.01" step="0.01" value={valueTaka} onChange={(e) => setValueTaka(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'ন্যূনতম রিডিম (Credit)' : 'Min Redeem (Cr)'}
              </label>
              <input type="number" min="0" step="1" value={minRedeem} onChange={(e) => setMinRedeem(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'বিলে সর্বোচ্চ ব্যবহার (%)' : 'Max Bill Cover (%)'}
              </label>
              <input type="number" min="1" max="100" step="1" value={maxPct} onChange={(e) => setMaxPct(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'কখন ক্রেডিট জমবে' : 'Earn Trigger'}
              </label>
              <select value={trigger} onChange={(e) => setTrigger(e.target.value as 'paid_or_delivered' | 'on_final')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500">
                <option value="paid_or_delivered">{isBn ? 'Paid বা Delivered হলে (নিরাপদ)' : 'On Paid or Delivered'}</option>
                <option value="on_final">{isBn ? 'অর্ডার Final হলেই' : 'On Finalized Order'}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-slate-700">
                {isBn ? 'মেয়াদ (দিন, খালি = আজীবন)' : 'Expiry Days (blank = never)'}
              </label>
              <input type="number" min="1" value={expiryDays} onChange={(e) => setExpiryDays(e.target.value)}
                placeholder={isBn ? 'আজীবন' : 'Never'}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-indigo-500" />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-700">
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={excludeDelivery} onChange={(e) => setExcludeDelivery(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
              {isBn ? 'ডেলিভারি চার্জ বাদে ক্রেডিট হিসাব' : 'Exclude delivery fee from earn'}
            </label>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={stackCoupon} onChange={(e) => setStackCoupon(e.target.checked)} className="h-4 w-4 accent-indigo-600" />
              {isBn ? 'কুপনের সাথে ব্যবহার অনুমোদিত' : 'Allow stacking with coupons'}
            </label>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50">
              <Save className="h-3.5 w-3.5" />
              {saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেটিংস সেভ করুন' : 'Save Settings'}
            </button>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
            {isBn ? 'হিসাব উদাহরণ (No Cashout)' : 'Rule Example (No Cashout)'}
          </h4>
          <div className="space-y-2 rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-4 text-xs">
            <div className="font-extrabold text-amber-900">
              {isBn ? `৳ ${sampleSpend} কেনাকাটায় = ${sampleEarn} Credit` : `Spend ৳ ${sampleSpend} = Earn ${sampleEarn} Credit`}
            </div>
            <div className="text-amber-800/85">
              {isBn
                ? `যার সমমূল্য ${fmtMoney(sampleVal)} — শুধু SunamShop কেনাকাটাতেই খরচযোগ্য (কোনো ক্যাশআউট নেই)।`
                : `Worth ${fmtMoney(sampleVal)} — spendable only inside SunamShop (zero cashout).`}
            </div>
          </div>
          <ul className="space-y-1.5 text-[11px] font-medium text-slate-600">
            <li>• {isBn ? 'Approved Investor: অটো বাদ' : 'Approved Investors: auto excluded'}</li>
            <li>• {isBn ? 'Walk-in Customer: অটো বাদ' : 'Walk-in Customer: auto excluded'}</li>
            <li>• {isBn ? `সর্বনিম্ন ${minRedeem || 0} Credit থাকলেই খরচ করা যাবে` : `Spendable from ${minRedeem || 0}+ credits`}</li>
            <li>• {isBn ? 'ক্রেডিট কাটা অংশের ওপর নতুন ক্রেডিট জমবে না' : 'No credits earned on credit-paid portion'}</li>
          </ul>
        </div>
      </form>

      {/* Customer Balances Table */}
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            {isBn ? 'কাস্টমার Reward Credit তালিকা' : 'Customer Reward Balances'}
          </h3>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isBn ? 'নাম বা ফোন খুঁজুন...' : 'Search name or phone...'}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-400">{isBn ? 'লোড হচ্ছে...' : 'Loading...'}</div>
          ) : (data?.customers ?? []).length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {isBn ? 'কোনো কাস্টমার পাওয়া যায়নি।' : 'No customers found.'}
            </div>
          ) : (
            <table className="w-full min-w-[720px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">{isBn ? 'কাস্টমার' : 'Customer'}</th>
                  <th className="px-3 py-2.5">{isBn ? 'ধরন' : 'Type'}</th>
                  <th className="px-3 py-2.5 text-right">{isBn ? 'ব্যালেন্স' : 'Balance'}</th>
                  <th className="px-3 py-2.5 text-right">{isBn ? 'অর্জিত / ব্যবহৃত' : 'Earned / Used'}</th>
                  <th className="px-3 py-2.5">{isBn ? 'অবস্থা' : 'Status'}</th>
                  <th className="px-3 py-2.5 text-right">{isBn ? 'অ্যাকশন' : 'Actions'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data?.customers ?? []).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2.5">
                      <div className="font-bold text-slate-900">{c.name}</div>
                      <div className="text-[11px] text-slate-400">{c.mobile || c.code || '—'}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      {c.is_approved_investor ? (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          Investor (Excluded)
                        </span>
                      ) : (
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          Customer
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right font-extrabold tabular-nums text-amber-700">
                      {c.reward_credit_balance} cr
                      <div className="text-[10px] font-semibold text-slate-400">
                        {fmtMoney(c.reward_credit_balance * Number(valueTaka || 1))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right text-[11px] font-semibold tabular-nums text-slate-600">
                      <span className="text-emerald-700">+{c.total_earned}</span> / <span className="text-rose-600">-{c.total_redeemed}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        !c.is_approved_investor && c.reward_credit_enabled
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}>
                        {c.is_approved_investor ? 'Excluded' : c.reward_credit_enabled ? 'Enabled' : 'Blocked'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => setLedgerTarget(c)} title="History"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100">
                          <History className="h-3.5 w-3.5" />
                        </button>
                        {!c.is_approved_investor && (
                          <>
                            <button type="button" onClick={() => { setAdjustTarget(c); setAdjustMode('add'); setAdjustErr(null); }}
                              title="Adjust credits"
                              className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100">
                              <Plus className="h-3 w-3" /> Adjust
                            </button>
                            <button type="button" onClick={() => void handleToggleCustomer(c)}
                              title={c.reward_credit_enabled ? 'Block' : 'Enable'}
                              className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100">
                              <Power className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Adjust Modal */}
      <Modal open={Boolean(adjustTarget)} onClose={() => setAdjustTarget(null)}
        title={adjustTarget ? `${isBn ? 'ক্রেডিট অ্যাডজাস্ট' : 'Adjust Credits'} — ${adjustTarget.name}` : 'Adjust'} maxWidth="max-w-md">
        <form onSubmit={handleAdjust} className="space-y-3 text-xs">
          {adjustErr && <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-semibold text-rose-700">{adjustErr}</div>}
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setAdjustMode('add')}
              className={`rounded-xl border py-2 font-bold ${adjustMode === 'add' ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-slate-200 text-slate-600'}`}>
              + {isBn ? 'যোগ করুন' : 'Add Credits'}
            </button>
            <button type="button" onClick={() => setAdjustMode('deduct')}
              className={`rounded-xl border py-2 font-bold ${adjustMode === 'deduct' ? 'border-rose-500 bg-rose-50 text-rose-700' : 'border-slate-200 text-slate-600'}`}>
              - {isBn ? 'বিয়োগ করুন' : 'Deduct Credits'}
            </button>
          </div>
          <div>
            <label className="mb-1 block font-bold text-slate-700">{isBn ? 'পরিমাণ (Credit) *' : 'Credits *'}</label>
            <input type="number" min="1" step="1" required value={adjustAmt} onChange={(e) => setAdjustAmt(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500" />
          </div>
          <div>
            <label className="mb-1 block font-bold text-slate-700">{isBn ? 'কারণ / নোট *' : 'Reason / Note *'}</label>
            <input type="text" required value={adjustNote} onChange={(e) => setAdjustNote(e.target.value)}
              placeholder={isBn ? 'যেমন: ওপেনিং বোনাস / সংশোধন' : 'e.g. Opening bonus / correction'}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 outline-none focus:border-indigo-500" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAdjustTarget(null)} className="rounded-xl border border-slate-200 px-4 py-2 font-bold text-slate-600">
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button type="submit" disabled={adjustSaving} className="rounded-xl bg-indigo-600 px-5 py-2 font-bold text-white hover:bg-indigo-700 disabled:opacity-50">
              {adjustSaving ? '...' : isBn ? 'কনফার্ম' : 'Confirm'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Ledger Modal */}
      <Modal open={Boolean(ledgerTarget)} onClose={() => setLedgerTarget(null)}
        title={ledgerTarget ? `${isBn ? 'ক্রেডিট হিস্ট্রি' : 'Credit Ledger'} — ${ledgerTarget.name}` : 'Ledger'} maxWidth="max-w-xl">
        <div className="max-h-96 overflow-y-auto text-xs">
          {ledgerQuery.isLoading ? (
            <div className="p-6 text-center text-slate-400">Loading...</div>
          ) : (ledgerQuery.data?.ledger ?? []).length === 0 ? (
            <div className="p-6 text-center text-slate-500">{isBn ? 'এখনো কোনো লেনদেন নেই।' : 'No credit history yet.'}</div>
          ) : (
            <table className="w-full text-left">
              <thead className="border-b border-slate-100 text-[10px] font-bold uppercase text-slate-400">
                <tr>
                  <th className="py-2">Type</th>
                  <th className="py-2">Note</th>
                  <th className="py-2 text-right">Credits</th>
                  <th className="py-2 text-right">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(ledgerQuery.data?.ledger ?? []).map((r) => {
                  const val = Number(r.credits);
                  return (
                    <tr key={r.id}>
                      <td className="py-2">
                        <div className="font-bold uppercase text-[10px] text-slate-700">{r.entry_type}</div>
                        <div className="text-[10px] text-slate-400">{r.created_at.slice(0, 16)}</div>
                      </td>
                      <td className="py-2 text-slate-600">
                        {r.note || '—'}
                        {r.invoice_no && !(r.note ?? '').includes(r.invoice_no) && (
                          <span className="ml-1 font-mono text-[10px] text-indigo-600">#{r.invoice_no}</span>
                        )}
                      </td>
                      <td className={`py-2 text-right font-extrabold tabular-nums ${val >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                        {val >= 0 ? `+${val}` : val}
                      </td>
                      <td className="py-2 text-right font-semibold tabular-nums text-slate-700">{Number(r.balance_after)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </Modal>
    </div>
  );
}

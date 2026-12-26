import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calculator, CheckCheck, Coins } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { ProfitDistributionTable, type PayoutRow } from './components/ProfitDistributionTable';

interface DistributionSummary {
  id: number;
  start_date: string;
  end_date: string;
  net_profit: string | number;
  phase: number;
  fixed_pct: string | number;
  shopper_pct: string | number;
  company_pct: string | number;
  investor_pool: string | number;
  company_share: string | number;
  total_payouts: number;
  paid_count: number;
  created_at: string;
}

interface ProfitDistResponse {
  start_date: string;
  end_date: string;
  calculated_net_profit?: number;
  cumulative_distributed: number;
  recovery_target: number;
  phase: 1 | 2;
  fixed_pct: number;
  shopper_pct: number;
  company_pct: number;
  investors: Array<{ id: number; slot_code: string; full_name: string; shopping_amount: number }>;
  distributions: DistributionSummary[];
  payouts: PayoutRow[];
}

export function ProfitDistributionPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const startDate = `${month}-01`;
  const endDate = (() => {
    const [y, m] = month.split('-').map(Number);
    if (!y || !m) return `${month}-28`;
    const lastDay = new Date(y, m, 0).getDate();
    return `${month}-${String(lastDay).padStart(2, '0')}`;
  })();
  const [note, setNote] = useState('');
  const [selectedDistId, setSelectedDistId] = useState<number>(0);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-investor-profit-dist', startDate, endDate, selectedDistId],
    queryFn: () =>
      apiRequest<ProfitDistResponse>(
        `/investors/profit-distribution.php?start_date=${startDate}&end_date=${endDate}&distribution_id=${selectedDistId}`
      ),
  });

  const autoNetProfit = Number(data?.calculated_net_profit ?? 0);
  const isMonthLocked = (data?.distributions ?? []).some(
    (d) => d.start_date === startDate && d.end_date === endDate
  );

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<{ message: string; distribution_id: number }>('/investors/profit-distribution.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setMsg({ type: 'ok', text: res.message });
      if (res.distribution_id) setSelectedDistId(res.distribution_id);
      setNote('');
      void qc.invalidateQueries({ queryKey: ['admin-investor-profit-dist'] });
    },
    onError: (err) => setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' }),
  });

  const payMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<{ message: string }>('/investors/profit-distribution.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setMsg({ type: 'ok', text: res.message });
      void qc.invalidateQueries({ queryKey: ['admin-investor-profit-dist'] });
    },
    onError: (err) => setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' }),
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      action: 'create',
      start_date: startDate,
      end_date: endDate,
      net_profit: autoNetProfit,
      note,
    });
  };

  const phase = data?.phase ?? 1;
  const recoveryPct = Math.min(
    100,
    Math.round(((data?.cumulative_distributed ?? 0) / (data?.recovery_target || 2000000)) * 100)
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <Coins className="h-5 w-5 text-emerald-600" />
            {isBn ? 'বিনিয়োগকারী মুনাফা বণ্টন (Profit Distribution)' : 'Investor Profit Distribution'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isBn
              ? 'ধাপ ১ (৮০:২০ — ৫০% স্থায়ী + ৩০% শপার বোনাস + ২০% কোম্পানি) ও ধাপ ২ (৬০:৪০) অনুযায়ী অটো বণ্টন'
              : 'Auto Phase 1 (80:20 — 50% Fixed + 30% Shopper Bonus + 20% Company) & Phase 2 (60:40)'}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs">
          <div className="font-bold text-emerald-800">
            {phase === 1
              ? isBn
                ? 'সক্রিয় ধাপ ১ (সুরক্ষা ছাড় ৮০:২০)'
                : 'Active Phase 1 (80:20 Protection)'
              : isBn
                ? 'সক্রিয় ধাপ ২ (স্থায়ী ৬০:৪০)'
                : 'Active Phase 2 (60:40 Permanent)'}
          </div>
          <div className="text-[11px] text-emerald-700 ss-num">
            {isBn ? 'মোট পরিশোধিত:' : 'Paid Pool:'} {formatBDT(data?.cumulative_distributed ?? 0)} /{' '}
            {formatBDT(data?.recovery_target ?? 2000000)} ({recoveryPct}%)
          </div>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-3 items-end text-xs"
      >
        <div>
          <label className="block font-semibold text-slate-600 mb-1">
            {isBn ? 'মাস নির্বাচন করুন' : 'Select Month'}
          </label>
          <input
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'নোট (ঐচ্ছিক)' : 'Note'}</label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="FY 2026"
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={createMutation.isPending || isLoading || isMonthLocked || autoNetProfit <= 0}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 font-bold text-white cursor-pointer disabled:opacity-50 ${
            isMonthLocked ? 'bg-emerald-600' : 'bg-indigo-600 hover:bg-indigo-700'
          }`}
        >
          <Calculator className="h-4 w-4" />
          {isMonthLocked
            ? isBn
              ? 'ইতিমধ্যে সংরক্ষিত (Saved & Locked)'
              : 'Saved & Locked'
            : isBn
              ? 'সংরক্ষণ ও বণ্টন করুন'
              : 'Save & Distribute'}
        </button>
      </form>

      {isMonthLocked && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-semibold text-emerald-800">
          <span>
            {isBn
              ? 'এই মাসের মুনাফা বণ্টন চূড়ান্তভাবে সংরক্ষিত ও লক করা হয়েছে (Official Saved Ledger)।'
              : 'This month’s profit distribution is finalized and locked (Official Saved Ledger).'}
          </span>
          <span className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white">
            Locked Ledger
          </span>
        </div>
      )}

      {/* Live Monthly Pool Preview Cards */}
      {(() => {
        const previewProfit = autoNetProfit;
        const phase = data?.phase ?? 1;
        const fixedPct = data?.fixed_pct ?? (phase === 1 ? 50 : 35);
        const shopperPct = data?.shopper_pct ?? (phase === 1 ? 30 : 25);
        const companyPct = data?.company_pct ?? (phase === 1 ? 20 : 40);
        const invPool = Math.round(previewProfit * ((fixedPct + shopperPct) / 100) * 100) / 100;
        const compShare = Math.round(previewProfit * (companyPct / 100) * 100) / 100;
        return (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="text-[11px] font-semibold text-slate-500">
                {isBn ? 'মাসিক নিট মুনাফা (অটো হিসাব)' : 'Monthly Net Profit (Auto)'}
              </div>
              <div className="mt-1 text-xl font-extrabold text-slate-900 ss-num">
                ৳ {previewProfit.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 shadow-xs">
              <div className="text-[11px] font-semibold text-emerald-700">
                {isBn
                  ? `ইনভেস্টর পুল (${fixedPct}% + ${shopperPct}%)`
                  : `Investor Pool (${fixedPct}% + ${shopperPct}%)`}
              </div>
              <div className="mt-1 text-xl font-extrabold text-emerald-700 ss-num">
                ৳ {invPool.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 shadow-xs">
              <div className="text-[11px] font-semibold text-indigo-700">
                {isBn ? `কোম্পানি অংশ (${companyPct}%)` : `Company Share (${companyPct}%)`}
              </div>
              <div className="mt-1 text-xl font-extrabold text-indigo-700 ss-num">
                ৳ {compShare.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
          </div>
        );
      })()}

      {(data?.distributions ?? []).length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {(data?.distributions ?? []).map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setSelectedDistId(d.id)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                selectedDistId === d.id
                  ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              #{d.id} · {d.start_date} → {d.end_date} ({formatBDT(Number(d.net_profit))}) · {d.paid_count}/{d.total_payouts} Paid
            </button>
          ))}
          {selectedDistId > 0 && (
            <button
              type="button"
              disabled={payMutation.isPending}
              onClick={() => payMutation.mutate({ action: 'mark_paid', distribution_id: selectedDistId })}
              className="ml-auto inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {isBn ? 'সবগুলো পরিশোধ করুন' : 'Mark All Paid'}
            </button>
          )}
        </div>
      )}

      <ProfitDistributionTable
        isBn={isBn}
        payouts={data?.payouts ?? []}
        pending={payMutation.isPending}
        onMarkPaid={(payoutId) => payMutation.mutate({ action: 'mark_paid', payout_id: payoutId })}
      />
    </div>
  );
}

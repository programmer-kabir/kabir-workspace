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

  const [startDate, setStartDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));
  const [netProfit, setNetProfit] = useState('');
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

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiRequest<{ message: string; distribution_id: number }>('/investors/profit-distribution.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setMsg({ type: 'ok', text: res.message });
      if (res.distribution_id) setSelectedDistId(res.distribution_id);
      setNetProfit('');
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
      net_profit: Number(netProfit || 0),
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
        className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
      >
        <div>
          <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'শুরুর তারিখ' : 'Start Date'}</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'শেষ তারিখ' : 'End Date'}</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-600 mb-1">{isBn ? 'নিট মুনাফা (৳) *' : 'Net Profit (৳) *'}</label>
          <input
            type="number"
            step="any"
            min={1}
            required
            value={netProfit}
            onChange={(e) => setNetProfit(e.target.value)}
            placeholder="e.g. 100000"
            className="w-full rounded-xl border border-slate-300 px-3 py-2 ss-num font-bold"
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
          disabled={createMutation.isPending || isLoading}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
        >
          <Calculator className="h-4 w-4" />
          {isBn ? 'বণ্টন তৈরি করুন' : 'Generate Payouts'}
        </button>
      </form>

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

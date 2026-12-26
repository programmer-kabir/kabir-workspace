import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Calculator, CheckCheck, Coins, Info, Loader2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { usePermission } from '../../lib/permissions';
import { Modal } from '../../components/ui/Modal';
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

interface ProfitBreakdown {
  sales_net_lines: number;
  sell_discount: number;
  standalone_returns: number;
  cogs_total: number;
  stock_adj_net: number;
  expenses_total: number;
  raw_net_profit: number;
  net_profit: number;
}

interface PreviewSummary {
  slot_count: number;
  total_shopping: number;
  fixed_pool: number;
  shopper_pool: number;
  active_shopper_pool: number;
  unallocated_shopper: number;
  investor_pool: number;
  company_share: number;
}

interface InvestorPreviewRow {
  id: number;
  slot_code: string;
  full_name: string;
  phone: string;
  shopping_amount: number;
  fixed_amount: number;
  shopper_bonus: number;
  total_amount: number;
}

interface ProfitDistResponse {
  start_date: string;
  end_date: string;
  calculated_net_profit?: number;
  profit_breakdown?: ProfitBreakdown;
  is_period_locked?: boolean;
  locked_distribution_id?: number | null;
  cumulative_distributed: number;
  recovery_target: number;
  phase: 1 | 2;
  fixed_pct: number;
  shopper_pct: number;
  company_pct: number;
  preview_summary?: PreviewSummary;
  investors: InvestorPreviewRow[];
  distributions: DistributionSummary[];
  payouts: PayoutRow[];
}

function getLocalCurrentMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function ProfitDistributionPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const canManage = usePermission('investor.manage');

  const [month, setMonth] = useState(getLocalCurrentMonth);
  const startDate = `${month}-01`;
  const endDate = (() => {
    const [y, m] = month.split('-').map(Number);
    if (!y || !m) return `${month}-28`;
    const lastDay = new Date(y, m, 0).getDate();
    return `${month}-${String(lastDay).padStart(2, '0')}`;
  })();

  const [note, setNote] = useState('');
  const [selectedDistId, setSelectedDistId] = useState<number>(0);
  const [confirmPayAllOpen, setConfirmPayAllOpen] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const autoSelectedPeriodRef = useRef<string>('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-investor-profit-dist', startDate, endDate, selectedDistId],
    queryFn: () =>
      apiRequest<ProfitDistResponse>(
        `/investors/profit-distribution.php?start_date=${startDate}&end_date=${endDate}&distribution_id=${selectedDistId}`
      ),
    retry: 0,
  });

  // Auto-select the saved distribution once per month when switching periods
  useEffect(() => {
    if (!data) return;
    const periodKey = `${startDate}:${endDate}`;
    if (autoSelectedPeriodRef.current !== periodKey) {
      autoSelectedPeriodRef.current = periodKey;
      if (data.locked_distribution_id) {
        setSelectedDistId(data.locked_distribution_id);
      }
    }
  }, [data, startDate, endDate]);

  const handleMonthChange = (nextMonth: string) => {
    if (!nextMonth) return;
    autoSelectedPeriodRef.current = '';
    setMonth(nextMonth);
    setSelectedDistId(0);
    setMsg(null);
  };

  const autoNetProfit = Number(data?.calculated_net_profit ?? 0);
  const isMonthLocked =
    Boolean(data?.is_period_locked) ||
    (data?.distributions ?? []).some((d) => d.start_date === startDate && d.end_date === endDate);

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
      setConfirmPayAllOpen(false);
      setMsg({ type: 'ok', text: res.message });
      void qc.invalidateQueries({ queryKey: ['admin-investor-profit-dist'] });
    },
    onError: (err) => {
      setConfirmPayAllOpen(false);
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' });
    },
  });

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!canManage) return;
    setMsg(null);
    createMutation.mutate({
      action: 'create',
      start_date: startDate,
      end_date: endDate,
      note,
    });
  };

  const currentPhase = data?.phase ?? 1;
  const currentFixedPct = data?.fixed_pct ?? 50;
  const currentShopperPct = data?.shopper_pct ?? (currentPhase === 1 ? 30 : 10);
  const currentCompanyPct = data?.company_pct ?? (currentPhase === 1 ? 20 : 40);
  const recoveryTarget = data?.recovery_target || 2000000;
  const recoveryPct = Math.min(100, Math.round(((data?.cumulative_distributed ?? 0) / recoveryTarget) * 100));

  const selectedDist = (data?.distributions ?? []).find((d) => Number(d.id) === selectedDistId) ?? null;
  const hasPendingInSelected = selectedDist ? Number(selectedDist.paid_count) < Number(selectedDist.total_payouts) : false;

  const previewSummary = data?.preview_summary;
  const cardInvPool = previewSummary
    ? Number(previewSummary.investor_pool)
    : Math.round(autoNetProfit * ((currentFixedPct + currentShopperPct) / 100) * 100) / 100;
  const cardCompShare = previewSummary
    ? Number(previewSummary.company_share)
    : Math.round((autoNetProfit - cardInvPool) * 100) / 100;

  const showSavedLedger = selectedDistId > 0 && (data?.payouts ?? []).length > 0;
  const tableRows: PayoutRow[] = showSavedLedger
    ? data?.payouts ?? []
    : (data?.investors ?? []).map((inv) => ({
        id: inv.id,
        slot_code: inv.slot_code,
        full_name: inv.full_name,
        phone: inv.phone,
        shopping_amount: inv.shopping_amount,
        fixed_amount: inv.fixed_amount,
        shopper_bonus: inv.shopper_bonus,
        total_amount: inv.total_amount,
        status: 'preview' as const,
        paid_at: null,
      }));

  const tableFixedPct = showSavedLedger && selectedDist ? Number(selectedDist.fixed_pct) : currentFixedPct;
  const tableShopperPct = showSavedLedger && selectedDist ? Number(selectedDist.shopper_pct) : currentShopperPct;
  const breakdown = data?.profit_breakdown;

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
              ? 'ধাপ ১ (৮০:২০ — ৫০% স্থায়ী + ৩০% শপার বোনাস + ২০% কোম্পানি) ও ধাপ ২ (৬০:৪০ — ৫০% স্থায়ী + ১০% শপার বোনাস + ৪০% কোম্পানি)'
              : 'Auto Phase 1 (80:20 — 50% Fixed + 30% Shopper Bonus + 20% Company) & Phase 2 (60:40 — 50% Fixed + 10% Shopper Bonus + 40% Company)'}
          </p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs">
          <div className="font-bold text-emerald-800">
            {currentPhase === 1
              ? isBn
                ? 'সক্রিয় ধাপ ১ (সুরক্ষা ছাড় ৮০:২০)'
                : 'Active Phase 1 (80:20 Protection)'
              : isBn
                ? 'সক্রিয় ধাপ ২ (স্থায়ী ৬০:৪০)'
                : 'Active Phase 2 (60:40 Permanent)'}
          </div>
          <div className="text-[11px] text-emerald-700 ss-num">
            {isBn ? 'মোট পরিশোধিত:' : 'Paid Pool:'} {formatBDT(data?.cumulative_distributed ?? 0)} /{' '}
            {formatBDT(recoveryTarget)} ({recoveryPct}%)
          </div>
        </div>
      </div>

      {isError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <div>
              <div className="font-bold">
                {isBn ? 'মুনাফা বণ্টনের তথ্য লোড করা যায়নি।' : 'Failed to load profit distribution data.'}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-rose-700 break-all">
                {error instanceof Error ? error.message : 'Unknown error'}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refetch()}
            className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
          >
            {isBn ? 'পুনরায় চেষ্টা করুন' : 'Retry'}
          </button>
        </div>
      )}

      {msg && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            msg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{msg.text}</span>
          <button
            type="button"
            onClick={() => setMsg(null)}
            className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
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
            onChange={(e) => handleMonthChange(e.target.value)}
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
            maxLength={255}
            disabled={!canManage || isMonthLocked}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 disabled:bg-slate-50"
          />
        </div>
        <button
          type="submit"
          disabled={
            !canManage ||
            createMutation.isPending ||
            isLoading ||
            isError ||
            isMonthLocked ||
            autoNetProfit <= 0 ||
            (data?.investors ?? []).length === 0
          }
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            isMonthLocked ? 'bg-emerald-600' : 'bg-indigo-600 hover:bg-indigo-700'
          }`}
        >
          {createMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Calculator className="h-4 w-4" />
          )}
          {!canManage
            ? isBn
              ? 'শুধু দেখার অনুমতি (Read Only)'
              : 'Read Only Access'
            : isMonthLocked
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
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="text-[11px] font-semibold text-slate-500">
            {isBn ? 'মাসিক নিট মুনাফা (অটো হিসাব)' : 'Monthly Net Profit (Auto)'}
          </div>
          <div className="mt-1 text-xl font-extrabold text-slate-900 ss-num">
            {isLoading ? '...' : formatBDT(autoNetProfit)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-4 shadow-xs">
          <div className="text-[11px] font-semibold text-emerald-700">
            {isBn
              ? `ইনভেস্টর পুল (${currentFixedPct}% + ${currentShopperPct}%)`
              : `Investor Pool (${currentFixedPct}% + ${currentShopperPct}%)`}
          </div>
          <div className="mt-1 text-xl font-extrabold text-emerald-700 ss-num">
            {isLoading ? '...' : formatBDT(cardInvPool)}
          </div>
        </div>
        <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/50 p-4 shadow-xs">
          <div className="text-[11px] font-semibold text-indigo-700">
            {isBn ? `কোম্পানি অংশ (${currentCompanyPct}%)` : `Company Share (${currentCompanyPct}%)`}
          </div>
          <div className="mt-1 text-xl font-extrabold text-indigo-700 ss-num">
            {isLoading ? '...' : formatBDT(cardCompShare)}
          </div>
        </div>
      </div>

      {/* Transparent Profit Calculation Breakdown */}
      {breakdown && !isLoading && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-[11px] text-slate-600">
          <div className="font-bold text-slate-700 mb-2">
            {isBn ? 'নিট মুনাফার হিসাব বিবরণী' : 'Net Profit Calculation Breakdown'} ({startDate} → {endDate})
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 ss-num">
            <div>
              <div className="text-slate-400">{isBn ? 'নিট বিক্রয়' : 'Net Sales'}</div>
              <div className="font-bold text-slate-800">{formatBDT(breakdown.sales_net_lines)}</div>
            </div>
            <div>
              <div className="text-slate-400">{isBn ? 'অর্ডার ছাড়' : 'Order Discount'}</div>
              <div className="font-bold text-rose-600">− {formatBDT(breakdown.sell_discount)}</div>
            </div>
            <div>
              <div className="text-slate-400">{isBn ? 'স্ট্যান্ডঅ্যালোন রিটার্ন' : 'Returns (Unlinked)'}</div>
              <div className="font-bold text-rose-600">− {formatBDT(breakdown.standalone_returns)}</div>
            </div>
            <div>
              <div className="text-slate-400">{isBn ? 'পণ্যের ক্রয়মূল্য (COGS)' : 'COGS'}</div>
              <div className="font-bold text-rose-600">− {formatBDT(breakdown.cogs_total)}</div>
            </div>
            <div>
              <div className="text-slate-400">{isBn ? 'স্টক ড্যামেজ (নিট)' : 'Stock Adj (Net)'}</div>
              <div className="font-bold text-rose-600">− {formatBDT(breakdown.stock_adj_net)}</div>
            </div>
            <div>
              <div className="text-slate-400">{isBn ? 'মোট খরচ' : 'Expenses'}</div>
              <div className="font-bold text-rose-600">− {formatBDT(breakdown.expenses_total)}</div>
            </div>
          </div>
        </div>
      )}

      {!showSavedLedger &&
        !isLoading &&
        !isError &&
        previewSummary &&
        previewSummary.unallocated_shopper > 0 &&
        autoNetProfit > 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
            <Info className="h-4 w-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              {isBn
                ? `এই মাসে কোনো ইনভেস্টর কেনাকাটা না করায় শপার বোনাস পুল (${formatBDT(previewSummary.unallocated_shopper)}) অবণ্টিত থেকে কোম্পানি অংশে যোগ হয়েছে এবং ৳ ২০,০০,০০০ রিকভারি ট্র্যাকারে গণনা করা হয়নি।`
                : `No investor shopping recorded in this period. The unallocated shopper bonus pool (${formatBDT(previewSummary.unallocated_shopper)}) stays in Company Share and is excluded from the recovery tracker.`}
            </span>
          </div>
        )}

      {(data?.distributions ?? []).length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedDistId(0)}
            className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              selectedDistId === 0
                ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {isBn ? 'বর্তমান মাসের প্রিভিউ' : 'Current Month Preview'}
          </button>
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
              #{d.id} · {d.start_date} → {d.end_date} ({formatBDT(Number(d.net_profit))}) · {d.paid_count}/{d.total_payouts}{' '}
              Paid
            </button>
          ))}
          {selectedDistId > 0 && hasPendingInSelected && canManage && (
            <button
              type="button"
              disabled={payMutation.isPending}
              onClick={() => setConfirmPayAllOpen(true)}
              className="ml-auto inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              {isBn ? 'সবগুলো পরিশোধ করুন' : 'Mark All Paid'}
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white p-10 text-xs text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          {isBn ? 'মুনাফা বণ্টনের তথ্য লোড হচ্ছে...' : 'Loading profit distribution data...'}
        </div>
      ) : (
        <ProfitDistributionTable
          isBn={isBn}
          payouts={tableRows}
          fixedPct={tableFixedPct}
          shopperPct={tableShopperPct}
          isPreview={!showSavedLedger}
          canManage={canManage}
          pending={payMutation.isPending}
          onMarkPaid={(payoutId) => payMutation.mutate({ action: 'mark_paid', payout_id: payoutId })}
        />
      )}

      <Modal
        open={confirmPayAllOpen}
        title={isBn ? 'সবগুলো পেন্ডিং লভ্যাংশ পরিশোধ নিশ্চিত করুন' : 'Confirm Mark All Paid'}
        onClose={() => setConfirmPayAllOpen(false)}
        maxWidth="max-w-md"
      >
        <div className="space-y-4 text-xs text-slate-700">
          <p>
            {isBn
              ? `ডিস্ট্রিবিউশন #${selectedDistId}-এর সবগুলো পেন্ডিং পেআউট পরিশোধিত (Paid) হিসেবে চিহ্নিত হবে এবং সংশ্লিষ্ট বিনিয়োগকারীদের নোটিফিকেশন পাঠানো হবে। আপনি কি নিশ্চিত?`
              : `All pending payouts in distribution #${selectedDistId} will be marked as Paid and investors will be notified. Are you sure?`}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmPayAllOpen(false)}
              className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={payMutation.isPending}
              onClick={() => payMutation.mutate({ action: 'mark_paid', distribution_id: selectedDistId })}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              {payMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {isBn ? 'হ্যাঁ, পরিশোধ করুন' : 'Yes, Mark All Paid'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

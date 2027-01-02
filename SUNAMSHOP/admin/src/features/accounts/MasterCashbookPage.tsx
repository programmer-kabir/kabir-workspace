import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpenCheck,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Filter,
  HandCoins,
  Loader2,
  Printer,
  RotateCcw,
  Search,
  Settings2,
  ShieldCheck,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDT } from '../../lib/formatters';
import { usePermission } from '../../lib/permissions';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { usePaymentAccounts } from './usePaymentAccounts';
import { CashEntryModal, type CashModalMode } from './CashEntryModal';
import { CashApprovalsTab } from './CashApprovalsTab';
import { HawlatTab } from './HawlatTab';
import { DailyCashCloseTab } from './DailyCashCloseTab';
import { RecurringBillsTab } from './RecurringBillsTab';
import { CashReportCharts } from './CashReportCharts';
import { printCashStatement } from './cashPrintHelpers';
import {
  REVERSIBLE_CATEGORIES,
  getCategoryMeta,
  getStatusBadge,
  type CashApprovalSettings,
  type CashLedgerRow,
  type FundSnapshot,
  type HawlatPartyRow,
  type IntegrityReport,
  type RecurringBillsResponse,
} from './cashbookTypes';

interface CashLedgerResponse {
  rows: CashLedgerRow[];
  show_running_balance?: boolean;
  truncated?: boolean;
  period_summary?: {
    start_date: string | null;
    end_date: string | null;
    account_id: number | null;
    opening_balance: number;
    cash_in: number;
    cash_out: number;
    net_change: number;
    closing_balance: number;
  };
  filtered_summary: {
    approved_in: number;
    approved_out: number;
    approved_net: number;
    pending_in: number;
    pending_out: number;
    count: number;
  };
  snapshot: FundSnapshot;
  hawlat: {
    parties: HawlatPartyRow[];
    total_payable: number;
    overdue_count: number;
  };
  settings: CashApprovalSettings;
  active_approvers: number;
}

type TabKey = 'ledger' | 'approvals' | 'hawlat' | 'close' | 'bills' | 'settings';

function getLocalMonthStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function monthToRange(ym: string): { start: string; end: string } {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return { start: '', end: '' };
  const lastDay = new Date(y, m, 0).getDate();
  const mm = String(m).padStart(2, '0');
  return { start: `${y}-${mm}-01`, end: `${y}-${mm}-${String(lastDay).padStart(2, '0')}` };
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map(Number);
  if (!y || !m) return getLocalMonthStr();
  const dt = new Date(y, m - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

export function MasterCashbookPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const canApprove = usePermission('account.approve');
  const canManage = usePermission('account.manage');
  const { locations, business } = useAuth();
  const { data: accounts = [] } = usePaymentAccounts();

  const initMonth = getLocalMonthStr();
  const initRange = monthToRange(initMonth);
  const [tab, setTab] = useState<TabKey>('ledger');
  const [accountFilter, setAccountFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [includeUnlinked, setIncludeUnlinked] = useState(true);
  const [directionFilter, setDirectionFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [activeMonth, setActiveMonth] = useState(initMonth);
  const [startDate, setStartDate] = useState(initRange.start);
  const [endDate, setEndDate] = useState(initRange.end);
  const [search, setSearch] = useState('');

  const applyMonth = (ym: string) => {
    setActiveMonth(ym);
    const r = monthToRange(ym);
    setStartDate(r.start);
    setEndDate(r.end);
  };

  const clearPeriodToAllTime = () => {
    setActiveMonth('');
    setStartDate('');
    setEndDate('');
  };

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<CashModalMode>('in');
  const [prefillParty, setPrefillParty] = useState<{
    name: string;
    phone?: string;
    maxAmount?: number;
    category?: 'hawlat_in' | 'hawlat_repay';
  } | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [verifyOpen, setVerifyOpen] = useState(false);
  const [reverseTarget, setReverseTarget] = useState<CashLedgerRow | null>(null);
  const [reverseReason, setReverseReason] = useState('');

  const [settingsDraft, setSettingsDraft] = useState<CashApprovalSettings>({
    expense_mode: 'all',
    expense_threshold: 0,
    maker_checker: true,
    block_negative_cash: false,
    require_account_for_investor: true,
    lock_closed_dates: true,
  });

  const {
    data: integrity,
    isFetching: verifying,
    refetch: recheckIntegrity,
  } = useQuery({
    queryKey: ['admin-cash-integrity'],
    queryFn: () => apiRequest<IntegrityReport>('/account/cash-ledger.php?view=integrity'),
    enabled: verifyOpen,
  });

  const reverseMut = useMutation({
    mutationFn: (payload: { ledger_id: number; reason: string }) =>
      apiRequest<{ message: string }>('/account/cash-approvals.php', {
        method: 'POST',
        body: JSON.stringify({ action: 'reverse', ...payload }),
      }),
    onSuccess: (res) => {
      setReverseTarget(null);
      setReverseReason('');
      refreshAll(res.message);
    },
    onError: (err) => setToast({ type: 'err', text: err instanceof Error ? err.message : 'Reversal failed.' }),
  });

  const qs = new URLSearchParams();
  if (accountFilter) qs.set('account_id', accountFilter);
  if (locationFilter) {
    qs.set('location_id', locationFilter);
    if (!includeUnlinked) qs.set('include_unlinked', '0');
  }
  if (directionFilter) qs.set('direction', directionFilter);
  if (categoryFilter) qs.set('category', categoryFilter);
  if (statusFilter) qs.set('status', statusFilter);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search.trim()) qs.set('q', search.trim());

  const { data, isLoading } = useQuery({
    queryKey: ['admin-cash-ledger', qs.toString()],
    queryFn: () => apiRequest<CashLedgerResponse>(`/account/cash-ledger.php?${qs.toString()}`),
  });

  useEffect(() => {
    if (data?.settings) {
      setSettingsDraft(data.settings);
    }
  }, [data?.settings]);

  const saveSettingsMut = useMutation({
    mutationFn: (payload: CashApprovalSettings) =>
      apiRequest<{ message: string }>('/account/cash-settings.php', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (res) => {
      setToast({ type: 'ok', text: res.message });
      void qc.invalidateQueries({ queryKey: ['admin-cash-ledger'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-locks'] });
    },
    onError: (err) => setToast({ type: 'err', text: err instanceof Error ? err.message : 'Failed.' }),
  });

  const { data: recurringSummary } = useQuery({
    queryKey: ['admin-cash-recurring'],
    queryFn: () => apiRequest<RecurringBillsResponse>('/account/cash-recurring.php'),
  });
  const dueBillsCount = recurringSummary?.due_count ?? 0;

  const refreshAll = (msg: string) => {
    setToast({ type: 'ok', text: msg });
    void qc.invalidateQueries({ queryKey: ['admin-cash-ledger'] });
    void qc.invalidateQueries({ queryKey: ['admin-cash-approvals'] });
    void qc.invalidateQueries({ queryKey: ['admin-cash-integrity'] });
    void qc.invalidateQueries({ queryKey: ['admin-cash-locks'] });
    void qc.invalidateQueries({ queryKey: ['admin-cash-recurring'] });
    void qc.invalidateQueries({ queryKey: ['admin-accounts'] });
  };

  const openModal = (mode: CashModalMode, prefill: typeof prefillParty = null) => {
    setModalMode(mode);
    setPrefillParty(prefill);
    setModalOpen(true);
  };

  const openAuthBlob = async (url: string, downloadName?: string) => {
    try {
      const token = getStoredToken();
      const resp = await fetch(url, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      if (downloadName) {
        const a = document.createElement('a');
        a.href = objUrl;
        a.download = downloadName;
        a.click();
        setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      } else {
        window.open(objUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (e) {
      setToast({ type: 'err', text: e instanceof Error ? e.message : 'Download failed.' });
    }
  };

  const snap = data?.snapshot;
  const pendCount = snap?.pending_count ?? 0;
  const showRunningBal = Boolean(data?.show_running_balance);
  const ledgerColSpan = showRunningBal ? 7 : 6;

  return (
    <div className="space-y-4">
      {/* Header & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            <BookOpenCheck className="h-5 w-5 text-emerald-600" />
            {isBn ? 'ক্যাশ রিপোর্ট ও অনুমোদন (Cash Report)' : 'Cash Report & Approvals'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isBn
              ? 'পুরো ক্যাশ রিপোর্ট, ২০ লাখ ফান্ড, অনুমোদন কিউ, হাওলাত, দৈনিক ক্লোজিং ও সেটিংস'
              : 'Full cash report, ৳20L fund tracker, approvals queue, Hawlat loans, daily close & settings'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setVerifyOpen(true)}
            className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            {isBn ? 'হিসাব যাচাই' : 'Verify Ledger'}
          </button>
          <Link
            to="/cash/in"
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 font-bold text-emerald-700 hover:bg-emerald-100"
          >
            <ArrowDownLeft className="h-3.5 w-3.5" />
            {isBn ? 'Cash In পেজ' : 'Cash In'}
          </Link>
          <Link
            to="/cash/out"
            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 font-bold text-rose-700 hover:bg-rose-100"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
            {isBn ? 'Cash Out পেজ' : 'Cash Out'}
          </Link>
          {(canManage || canApprove) && (
            <>
              <button
                type="button"
                onClick={() => openModal('in')}
                className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                <ArrowDownLeft className="h-3.5 w-3.5" />
                {isBn ? '+ জমা' : '+ In'}
              </button>
              <button
                type="button"
                onClick={() => openModal('out')}
                className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-3 py-2 font-bold text-white hover:bg-rose-700 cursor-pointer"
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                {isBn ? '− খরচ' : '− Out'}
              </button>
              <button
                type="button"
                onClick={() => openModal('hawlat')}
                className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3 py-2 font-bold text-white hover:bg-violet-700 cursor-pointer"
              >
                <HandCoins className="h-3.5 w-3.5" />
                {isBn ? 'হাওলাত' : 'Hawlat'}
              </button>
              <button
                type="button"
                onClick={() => openModal('transfer')}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2 font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                {isBn ? 'ট্রান্সফার' : 'Transfer'}
              </button>
            </>
          )}
        </div>
      </div>

      {toast && (
        <div
          className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
            toast.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer" aria-label="Dismiss">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Premium 3D Executive KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-100/70 p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_26px_-12px_rgba(15,23,42,0.18),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
            <Wallet className="h-3.5 w-3.5 text-emerald-600" />
            {isBn ? 'মোট ক্যাশ ও ব্যাংক (অনুমোদিত)' : 'Approved Cash & Bank'}
          </div>
          <div className="mt-1.5 text-lg font-extrabold text-slate-900 ss-num">
            {formatBDT(snap?.total_cash_bank ?? 0)}
          </div>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/40 to-emerald-100/50 p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_26px_-12px_rgba(16,185,129,0.3),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="text-[11px] font-bold text-emerald-700">
            {isBn ? 'আজকের নেট ফ্লো' : 'Today Net Flow'}
          </div>
          <div className="mt-1.5 text-lg font-extrabold text-emerald-800 ss-num">
            {formatBDT((snap?.today_in ?? 0) - (snap?.today_out ?? 0))}
          </div>
          <div className="text-[10px] text-emerald-700/80 ss-num">
            +{formatBDT(snap?.today_in ?? 0)} / −{formatBDT(snap?.today_out ?? 0)}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white via-amber-50/45 to-amber-100/45 p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_26px_-12px_rgba(245,158,11,0.28),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="text-[11px] font-bold text-amber-800">
            {isBn ? `অপেক্ষমাণ (${pendCount})` : `Pending Queue (${pendCount})`}
          </div>
          <div className="mt-1 text-sm font-extrabold text-emerald-700 ss-num">+ {formatBDT(snap?.pending_in ?? 0)}</div>
          <div className="text-sm font-extrabold text-rose-700 ss-num">− {formatBDT(snap?.pending_out ?? 0)}</div>
        </div>
        <div className="rounded-2xl border border-violet-200/80 bg-gradient-to-br from-white via-violet-50/40 to-violet-100/45 p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_26px_-12px_rgba(139,92,246,0.28),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="text-[11px] font-bold text-violet-700">
            {isBn ? 'বাকি হাওলাত (দায়)' : 'Hawlat Payable'}
          </div>
          <div className="mt-1.5 text-lg font-extrabold text-violet-900 ss-num">
            {formatBDT(snap?.hawlat_payable ?? 0)}
          </div>
        </div>
        <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-white via-indigo-50/40 to-indigo-100/45 p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_26px_-12px_rgba(99,102,241,0.28),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="text-[11px] font-bold text-indigo-700">
            {isBn ? 'ইনভেস্টর মূলধন (নিট)' : 'Investor Capital (Net)'}
          </div>
          <div className="mt-1.5 text-lg font-extrabold text-indigo-900 ss-num">
            {formatBDT(snap?.investor_net_capital ?? 0)}
          </div>
        </div>
      </div>

      {/* Fund Snapshot Strip (Where the 20L sits right now) */}
      {snap && (
        <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-r from-slate-50 via-white to-slate-50 px-4 py-3 text-[11px] text-slate-600 flex flex-wrap items-center justify-between gap-3 shadow-[0_6px_18px_-12px_rgba(15,23,42,0.14),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <span className="font-extrabold text-slate-700">
            {isBn ? 'ফান্ড স্ন্যাপশট:' : 'Fund Snapshot:'}
          </span>
          <div className="flex flex-wrap gap-x-5 gap-y-1 ss-num">
            <span>{isBn ? 'স্টকে মাল:' : 'Stock:'} <strong className="text-slate-900">{formatBDT(snap.closing_stock)}</strong></span>
            <span>{isBn ? 'মালিকের নিট:' : 'Owner Net:'} <strong className="text-blue-700">{formatBDT(snap.owner_net_capital)}</strong></span>
            <span>{isBn ? 'মোট খরচ:' : 'Expenses Out:'} <strong className="text-rose-700">{formatBDT(snap.total_expenses_out)}</strong></span>
            <span>{isBn ? 'লভ্যাংশ পরিশোধ:' : 'Dividends Paid:'} <strong className="text-purple-700">{formatBDT(snap.investor_dividends)}</strong></span>
          </div>
        </div>
      )}

      {/* 3D Period Cash Statement: Opening + In − Out = Net → Closing */}
      <div className="rounded-3xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-indigo-50/35 p-4 sm:p-5 space-y-3.5 shadow-[0_14px_34px_-16px_rgba(15,23,42,0.18),0_3px_10px_-4px_rgba(15,23,42,0.08),inset_0_1px_0_rgba(255,255,255,0.95)]">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white shadow-[0_6px_14px_-4px_rgba(99,102,241,0.5)]">
              <Calendar className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                {activeMonth
                  ? isBn ? `মাসিক ক্যাশ স্টেটমেন্ট (${activeMonth})` : `Monthly Cash Statement (${activeMonth})`
                  : startDate || endDate
                    ? isBn ? `কাস্টম ক্যাশ স্টেটমেন্ট (${startDate || 'শুরু'} → ${endDate || 'আজ'})` : `Cash Statement (${startDate || 'Start'} → ${endDate || 'Today'})`
                    : isBn ? 'সর্বকালীন ক্যাশ স্টেটমেন্ট (All Time)' : 'All-Time Cash Statement'}
              </h2>
              <p className="text-[10.5px] text-slate-500">
                {isBn
                  ? 'আগের জের + এই সময়ের জমা − এই সময়ের খরচ = মাস শেষে হাতে মোট ক্যাশ (সরাসরি SQL হিসাব)'
                  : 'Opening Balance + Cash In − Cash Out = Closing Balance (exact SQL ledger)'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => applyMonth(shiftMonth(activeMonth || getLocalMonthStr(), -1))}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <input
                type="month"
                value={activeMonth}
                onChange={(e) => e.target.value && applyMonth(e.target.value)}
                aria-label={isBn ? 'মাস নির্বাচন করুন' : 'Select Month'}
                className="bg-transparent px-1.5 py-0.5 text-xs font-bold text-slate-800 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => applyMonth(shiftMonth(activeMonth || getLocalMonthStr(), 1))}
                className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={clearPeriodToAllTime}
              className={`rounded-xl border px-3 py-1.5 font-bold transition cursor-pointer ${
                !startDate && !endDate
                  ? 'border-indigo-500 bg-indigo-50 text-indigo-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {isBn ? 'সব সময়' : 'All Time'}
            </button>

            <div className="w-44">
              <SelectField
                size="sm"
                icon={Wallet}
                searchable={accounts.length > 5}
                value={accountFilter}
                onChange={setAccountFilter}
                placeholder={isBn ? 'সব অ্যাকাউন্ট' : 'All Accounts'}
                options={[
                  { value: '', label: isBn ? 'সব অ্যাকাউন্ট' : 'All Accounts' },
                  ...accounts.map((a) => ({ value: String(a.id), label: a.name })),
                ]}
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <div className="rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-2xs">
            <div className="text-[10.5px] font-bold text-slate-500">
              {isBn ? 'আগের জের (Opening)' : 'Opening Balance'}
            </div>
            <div className="mt-1 text-base font-extrabold text-slate-800 ss-num">
              {formatBDT(data?.period_summary?.opening_balance ?? 0)}
            </div>
          </div>
          <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/55 p-3 shadow-2xs">
            <div className="text-[10.5px] font-bold text-emerald-700">
              {isBn ? '+ এই সময়ের জমা (In)' : '+ Cash In'}
            </div>
            <div className="mt-1 text-base font-extrabold text-emerald-700 ss-num">
              {formatBDT(data?.period_summary?.cash_in ?? 0)}
            </div>
          </div>
          <div className="rounded-2xl border border-rose-200/80 bg-rose-50/55 p-3 shadow-2xs">
            <div className="text-[10.5px] font-bold text-rose-700">
              {isBn ? '− এই সময়ের খরচ (Out)' : '− Cash Out'}
            </div>
            <div className="mt-1 text-base font-extrabold text-rose-700 ss-num">
              {formatBDT(data?.period_summary?.cash_out ?? 0)}
            </div>
          </div>
          <div className="rounded-2xl border border-sky-200/80 bg-sky-50/55 p-3 shadow-2xs">
            <div className="text-[10.5px] font-bold text-sky-700">
              {isBn ? '= নিট পরিবর্তন (Net)' : '= Period Net'}
            </div>
            <div
              className={`mt-1 text-base font-extrabold ss-num ${
                (data?.period_summary?.net_change ?? 0) >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {(data?.period_summary?.net_change ?? 0) > 0 ? '+' : ''}
              {formatBDT(data?.period_summary?.net_change ?? 0)}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-2xl border border-indigo-300/80 bg-gradient-to-br from-indigo-600 to-violet-600 p-3 text-white shadow-[0_10px_22px_-10px_rgba(79,70,229,0.6)]">
            <div className="text-[10.5px] font-bold text-indigo-100">
              {isBn ? '= শেষে হাতে ক্যাশ (Closing)' : '= Closing Balance'}
            </div>
            <div className="mt-1 text-base font-extrabold ss-num">
              {formatBDT(data?.period_summary?.closing_balance ?? 0)}
            </div>
          </div>
        </div>
      </div>

      {/* Premium 3D Analytics Graphs */}
      <CashReportCharts rows={data?.rows ?? []} isBn={isBn} />

      {/* Elevated Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl bg-slate-100/90 p-1.5 text-xs font-bold shadow-inner border border-slate-200/60">
        {(
          [
            ['ledger', isBn ? 'ক্যাশ খাতা (সব হিস্ট্রি)' : 'Cashbook Ledger'],
            ['approvals', isBn ? 'অনুমোদন কিউ' : 'Approvals'],
            ['hawlat', isBn ? 'হাওলাত খাতা' : 'Hawlat Loans'],
            ['close', isBn ? 'দৈনিক ক্লোজিং' : 'Daily Cash Close'],
            ['bills', isBn ? 'মাসিক বিল' : 'Monthly Bills'],
            ['settings', isBn ? 'ক্যাশ সেটিংস' : 'Cash Settings'],
          ] as const
        ).map(([k, lbl]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 transition cursor-pointer ${
              tab === k
                ? 'bg-white text-slate-900 shadow-[0_4px_12px_-4px_rgba(15,23,42,0.18)]'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {lbl}
            {k === 'approvals' && pendCount > 0 && (
              <span className="rounded-full bg-amber-500 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                {pendCount}
              </span>
            )}
            {k === 'hawlat' && (data?.hawlat?.overdue_count ?? 0) > 0 && (
              <span className="rounded-full bg-rose-600 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                {data?.hawlat?.overdue_count}
              </span>
            )}
            {k === 'bills' && dueBillsCount > 0 && (
              <span className="rounded-full bg-indigo-600 px-1.5 py-0.2 text-[10px] font-extrabold text-white">
                {dueBillsCount}
              </span>
            )}
          </button>
        ))}
      </div>

      {tab === 'ledger' && (
        <div className="space-y-3 text-xs">
          {/* Stylish 3D Filter Bar */}
          <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/70 p-3.5 space-y-2.5 shadow-[0_12px_28px_-14px_rgba(15,23,42,0.14),0_2px_6px_-2px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.95)]">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-center">
              <div className="relative lg:col-span-4">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isBn ? 'নাম, ফোন, রেফারেন্স বা নোট...' : 'Search party, ref, note...'}
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-xs shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400 transition"
                />
              </div>
              <div className="lg:col-span-2">
                <SelectField
                  size="sm"
                  icon={Wallet}
                  searchable={accounts.length > 5}
                  value={accountFilter}
                  onChange={setAccountFilter}
                  placeholder={isBn ? 'সব অ্যাকাউন্ট' : 'All Accounts'}
                  options={[
                    { value: '', label: isBn ? 'সব অ্যাকাউন্ট' : 'All Accounts' },
                    ...accounts.map((a) => ({ value: String(a.id), label: a.name })),
                  ]}
                />
              </div>
              <div className="lg:col-span-2">
                <SelectField
                  size="sm"
                  searchable={false}
                  value={directionFilter}
                  onChange={setDirectionFilter}
                  placeholder={isBn ? 'ইন ও আউট' : 'In & Out'}
                  options={[
                    { value: '', label: isBn ? 'ইন ও আউট' : 'In & Out' },
                    { value: 'in', label: isBn ? 'শুধু Cash In (+)' : 'Cash In (+)' },
                    { value: 'out', label: isBn ? 'শুধু Cash Out (−)' : 'Cash Out (−)' },
                  ]}
                />
              </div>
              <div className="lg:col-span-2">
                <SelectField
                  size="sm"
                  icon={Tag}
                  searchable={false}
                  value={categoryFilter}
                  onChange={setCategoryFilter}
                  placeholder={isBn ? 'সব ক্যাটাগরি' : 'All Categories'}
                  options={[
                    { value: '', label: isBn ? 'সব ক্যাটাগরি' : 'All Categories' },
                    { value: 'sale', label: isBn ? 'বিক্রয়' : 'Sale' },
                    { value: 'purchase', label: isBn ? 'ক্রয়' : 'Purchase' },
                    { value: 'expense', label: isBn ? 'খরচ' : 'Expense' },
                    { value: 'investor', label: isBn ? 'ইনভেস্টর (সব)' : 'Investor (All)' },
                    { value: 'hawlat', label: isBn ? 'হাওলাত (সব)' : 'Hawlat (All)' },
                    { value: 'owner', label: isBn ? 'মালিক (সব)' : 'Owner (All)' },
                    { value: 'security_deposit', label: isBn ? 'সিকিউরিটি জামানত' : 'Security Deposit' },
                    { value: 'transfer', label: isBn ? 'ট্রান্সফার' : 'Transfers' },
                    { value: 'mfs_charge', label: isBn ? 'বিকাশ/নগদ চার্জ' : 'MFS/Bank Charge' },
                  ]}
                />
              </div>
              <div className="lg:col-span-2">
                <SelectField
                  size="sm"
                  icon={Filter}
                  searchable={false}
                  value={statusFilter}
                  onChange={setStatusFilter}
                  placeholder={isBn ? 'সব স্ট্যাটাস' : 'All Status'}
                  options={[
                    { value: 'all', label: isBn ? 'সব স্ট্যাটাস' : 'All Status' },
                    { value: 'approved', label: isBn ? 'অনুমোদিত' : 'Approved' },
                    { value: 'pending', label: isBn ? 'অপেক্ষমাণ' : 'Pending' },
                    { value: 'rejected', label: isBn ? 'বাতিলকৃত' : 'Rejected' },
                  ]}
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setActiveMonth('');
                    setStartDate(e.target.value);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]"
                />
                <span className="text-slate-400 font-bold">→</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setActiveMonth('');
                    setEndDate(e.target.value);
                  }}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]"
                />
                {locations.length > 0 && (
                  <div className="w-40">
                    <SelectField
                      size="sm"
                      searchable={locations.length > 5}
                      value={locationFilter}
                      onChange={setLocationFilter}
                      placeholder={isBn ? 'সব শাখা' : 'All Locations'}
                      options={[
                        { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                        ...locations.map((l) => ({ value: String(l.id), label: l.name })),
                      ]}
                    />
                  </div>
                )}
                {locationFilter && (
                  <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeUnlinked}
                      onChange={(e) => setIncludeUnlinked(e.target.checked)}
                      className="h-3.5 w-3.5 accent-indigo-600"
                    />
                    <span>{isBn ? 'ট্রান্সফার/হাওলাত সহ' : 'Include unlinked'}</span>
                  </label>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-[11px] font-semibold text-slate-600 ss-num">
                  {isBn ? 'ফিল্টারড অনুমোদিত:' : 'Filtered Approved:'}{' '}
                  <span className="text-emerald-700">+{formatBDT(data?.filtered_summary.approved_in ?? 0)}</span> /{' '}
                  <span className="text-rose-700">−{formatBDT(data?.filtered_summary.approved_out ?? 0)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const periodLbl = activeMonth
                      ? activeMonth
                      : startDate || endDate
                        ? `${startDate || 'Start'} → ${endDate || 'Today'}`
                        : isBn ? 'সর্বকালীন (All Time)' : 'All Time';
                    const accLbl = accountFilter
                      ? accounts.find((a) => String(a.id) === accountFilter)?.name ?? 'Account'
                      : isBn ? 'সব অ্যাকাউন্ট' : 'All Accounts';
                    printCashStatement({
                      businessName: business?.name ?? 'SunamShop',
                      isBn,
                      periodLabel: periodLbl,
                      accountLabel: accLbl,
                      showRunningBalance: showRunningBal,
                      periodSummary: data?.period_summary,
                      rows: data?.rows ?? [],
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-gradient-to-b from-white to-indigo-50/70 px-3.5 py-1.5 font-bold text-indigo-700 hover:from-indigo-50 hover:to-indigo-100/70 shadow-2xs cursor-pointer transition"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {isBn ? 'PDF / প্রিন্ট' : 'PDF / Print'}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void openAuthBlob(
                      `${API_BASE}/account/cash-ledger.php?${qs.toString()}&export=csv`,
                      `cashbook_${new Date().toISOString().slice(0, 10)}.csv`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-gradient-to-b from-white to-emerald-50/70 px-3.5 py-1.5 font-bold text-emerald-700 hover:from-emerald-50 hover:to-emerald-100/70 shadow-2xs cursor-pointer transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  {isBn ? 'CSV ডাউনলোড' : 'Export CSV'}
                </button>
              </div>
            </div>
          </div>

          {data?.truncated && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-[11px] font-semibold text-amber-800">
              {isBn
                ? 'সর্বশেষ ১,০০০টি এন্ট্রি দেখানো হচ্ছে — পুরনো ডাটা দেখতে তারিখ/মাস ফিল্টার করুন অথবা CSV ডাউনলোড করুন।'
                : 'Showing latest 1,000 entries — narrow the month/date filter or export CSV for older records.'}
            </div>
          )}

          <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-[0_14px_32px_-16px_rgba(15,23,42,0.16),0_3px_10px_-4px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
            <table className="w-full text-left border-collapse">
              <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-3.5 py-2.5">{isBn ? 'তারিখ' : 'Date'}</th>
                  <th className="px-3.5 py-2.5">{isBn ? 'ক্যাটাগরি' : 'Category'}</th>
                  <th className="px-3.5 py-2.5">{isBn ? 'পার্টি / বিবরণ' : 'Party / Details'}</th>
                  <th className="px-3.5 py-2.5">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</th>
                  <th className="px-3.5 py-2.5 text-right">{isBn ? 'টাকা' : 'Amount'}</th>
                  {showRunningBal && (
                    <th className="px-3.5 py-2.5 text-right">{isBn ? 'ব্যালেন্স' : 'Balance'}</th>
                  )}
                  <th className="px-3.5 py-2.5">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={ledgerColSpan} className="px-4 py-10 text-center text-slate-400">
                      <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                      {isBn ? 'ক্যাশ খাতা লোড হচ্ছে...' : 'Loading Cashbook...'}
                    </td>
                  </tr>
                ) : (data?.rows ?? []).length === 0 ? (
                  <tr>
                    <td colSpan={ledgerColSpan} className="px-4 py-10 text-center text-slate-400">
                      {isBn ? 'কোনো ক্যাশ রেকর্ড পাওয়া যায়নি।' : 'No cashbook entries found.'}
                    </td>
                  </tr>
                ) : (
                  (data?.rows ?? []).map((r) => {
                    const cat = getCategoryMeta(r.category, isBn);
                    const st = getStatusBadge(r.approval_status, isBn);
                    return (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600">
                          <div className="font-medium">{r.entry_date.slice(0, 10)}</div>
                          <div className="text-[10px] text-slate-400">{r.entry_date.slice(11, 16)}</div>
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1">
                            <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${cat.cls}`}>
                              {cat.label}
                            </span>
                            {(r.fee_amount ?? 0) > 0 && (
                              <span className="inline-flex rounded-md border border-orange-200 bg-orange-50 px-1.5 py-0.5 text-[9.5px] font-bold text-orange-700 ss-num">
                                {isBn ? 'চার্জ' : 'Fee'} {formatBDT(r.fee_amount ?? 0)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {r.party_name && <span className="font-bold text-slate-800">{r.party_name}</span>}
                            {r.source_ref && <span className="text-[10.5px] font-mono text-slate-400">{r.source_ref}</span>}
                            {r.has_receipt && (
                              <button
                                type="button"
                                onClick={() => void openAuthBlob(`${API_BASE}/account/cash-ledger.php?receipt_id=${r.id}`)}
                                className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-indigo-600 hover:underline cursor-pointer"
                              >
                                <FileText className="h-3 w-3" /> {isBn ? 'স্লিপ' : 'Slip'}
                              </button>
                            )}
                          </div>
                          {r.note && <div className="text-[11px] text-slate-500 mt-0.5">{r.note}</div>}
                          {(r.payment_method || r.location_name || r.created_by_name) && (
                            <div className="text-[10px] text-slate-400 mt-0.5">
                              {[r.payment_method, r.location_name, r.created_by_name].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-slate-700">
                          {r.account_name}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 whitespace-nowrap text-right font-extrabold ss-num ${
                            r.direction === 'in' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {r.direction === 'in' ? '+ ' : '− '}
                          {formatBDT(r.amount)}
                        </td>
                        {showRunningBal && (
                          <td className="px-3.5 py-2.5 whitespace-nowrap text-right font-bold text-slate-800 ss-num">
                            {r.running_balance !== null && r.running_balance !== undefined
                              ? formatBDT(r.running_balance)
                              : '—'}
                          </td>
                        )}
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                              {st.label}
                            </span>
                            {r.reversed_by_id ? (
                              <span className="inline-flex rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[9.5px] font-bold text-rose-700">
                                {isBn ? 'রিভার্সড' : 'Reversed'}
                              </span>
                            ) : r.reversal_of_id ? (
                              <span className="inline-flex rounded-md border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-[9.5px] font-bold text-indigo-700">
                                {isBn ? 'রিভার্সাল' : 'Reversal'}
                              </span>
                            ) : (
                              canApprove &&
                              r.approval_status === 'approved' &&
                              !r.transaction_id &&
                              !r.transaction_payment_id &&
                              REVERSIBLE_CATEGORIES.has(r.category) && (
                                <button
                                  type="button"
                                  title={isBn ? 'উল্টো এন্ট্রি দিয়ে সংশোধন (Reverse)' : 'Reverse this manual entry'}
                                  onClick={() => {
                                    setReverseTarget(r);
                                    setReverseReason('');
                                  }}
                                  className="inline-flex items-center gap-0.5 rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[9.5px] font-bold text-slate-600 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 cursor-pointer transition"
                                >
                                  <RotateCcw className="h-2.5 w-2.5" />
                                  {isBn ? 'রিভার্স' : 'Reverse'}
                                </button>
                              )
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'approvals' && <CashApprovalsTab isBn={isBn} onChanged={refreshAll} />}

      {tab === 'hawlat' && (
        <HawlatTab
          isBn={isBn}
          parties={data?.hawlat?.parties ?? []}
          totalPayable={data?.hawlat?.total_payable ?? 0}
          overdueCount={data?.hawlat?.overdue_count ?? 0}
          onAddNew={() => openModal('hawlat', { name: '', category: 'hawlat_in' })}
          onRepay={(party) =>
            openModal('hawlat', {
              name: party.party_name,
              phone: party.party_phone,
              maxAmount: party.balance,
              category: 'hawlat_repay',
            })
          }
        />
      )}

      {tab === 'close' && <DailyCashCloseTab isBn={isBn} accounts={accounts} onChanged={refreshAll} />}

      {tab === 'bills' && <RecurringBillsTab isBn={isBn} accounts={accounts} onChanged={refreshAll} />}

      {tab === 'settings' && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs max-w-2xl">
          <div className="flex items-center gap-2 font-bold text-slate-900 text-sm">
            <Settings2 className="h-4 w-4 text-indigo-600" />
            {isBn ? 'ক্যাশ অনুমোদন ও নিরাপত্তা সেটিংস' : 'Cash Approval & Safety Settings'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {isBn ? 'খরচ (Expenses) অনুমোদন নিয়ম' : 'Expense Approval Mode'}
              </label>
              <SelectField
                size="sm"
                searchable={false}
                disabled={!canApprove}
                value={settingsDraft.expense_mode}
                onChange={(val) =>
                  setSettingsDraft((p) => ({
                    ...p,
                    expense_mode: val as CashApprovalSettings['expense_mode'],
                  }))
                }
                options={[
                  { value: 'all', label: isBn ? 'সব খরচেই Approval লাগবে' : 'All expenses need approval' },
                  { value: 'above_threshold', label: isBn ? 'নির্দিষ্ট অঙ্কের ওপরে হলে Approval' : 'Above threshold needs approval' },
                  { value: 'auto', label: isBn ? 'অটো অনুমোদিত (দ্রুত)' : 'Auto-approved (fast)' },
                ]}
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {isBn ? 'খরচের সীমা (৳)' : 'Expense Threshold (৳)'}
              </label>
              <input
                type="number"
                min={0}
                value={settingsDraft.expense_threshold}
                disabled={!canApprove || settingsDraft.expense_mode !== 'above_threshold'}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, expense_threshold: Number(e.target.value || 0) }))}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 ss-num disabled:bg-slate-50"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsDraft.maker_checker}
                disabled={!canApprove}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, maker_checker: e.target.checked }))}
                className="mt-0.5 h-4 w-4 accent-indigo-600"
              />
              <span>
                <span className="block font-bold text-slate-800">{isBn ? 'Maker–Checker চালু রাখুন' : 'Enable Maker–Checker'}</span>
                <span className="text-[11px] text-slate-500">
                  {isBn
                    ? '২+ অ্যাপ্রুভার থাকলে যে রিকোয়েস্ট করবে সে নিজে অ্যাপ্রুভ করতে পারবে না (একক অ্যাডমিন হলে অটো অনুমোদিত)।'
                    : 'When 2+ approvers exist, requesters cannot self-approve (auto-allowed in solo mode).'}
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsDraft.block_negative_cash}
                disabled={!canApprove}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, block_negative_cash: e.target.checked }))}
                className="mt-0.5 h-4 w-4 accent-indigo-600"
              />
              <span>
                <span className="block font-bold text-slate-800">{isBn ? 'নেগেটিভ ব্যালেন্স ব্লক করুন' : 'Block Negative Balance'}</span>
                <span className="text-[11px] text-slate-500">
                  {isBn
                    ? 'অ্যাকাউন্টে পর্যাপ্ত ব্যালেন্স না থাকলে Cash Out / Transfer / Dividend পেআউট ব্লক হবে।'
                    : 'Blocks Cash Out / Transfer / Dividend payout when account balance is insufficient.'}
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsDraft.lock_closed_dates !== false}
                disabled={!canApprove}
                onChange={(e) => setSettingsDraft((p) => ({ ...p, lock_closed_dates: e.target.checked }))}
                className="mt-0.5 h-4 w-4 accent-indigo-600"
              />
              <span>
                <span className="block font-bold text-slate-800">
                  {isBn ? 'ক্লোজ করা তারিখে এন্ট্রি লক রাখুন' : 'Lock Closed Dates (Backdate Protection)'}
                </span>
                <span className="text-[11px] text-slate-500">
                  {isBn
                    ? 'Daily Close অনুমোদন হওয়া তারিখে বা তার আগের তারিখে নতুন ক্যাশ এন্ট্রি/পেমেন্ট ব্লক থাকবে (সংশোধনের জন্য Reopen বা Reverse ব্যবহার করুন)।'
                    : 'Blocks new entries/payments on or before an approved Daily Close date (use Reopen or Reverse for corrections).'}
                </span>
              </span>
            </label>
          </div>

          {canApprove && (
            <button
              type="button"
              disabled={saveSettingsMut.isPending}
              onClick={() => saveSettingsMut.mutate(settingsDraft)}
              className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 font-bold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            >
              <CheckCircle2 className="h-4 w-4" />
              {saveSettingsMut.isPending ? '...' : isBn ? 'সেটিংস সেভ করুন' : 'Save Cash Settings'}
            </button>
          )}
        </div>
      )}

      <CashEntryModal
        open={modalOpen}
        isBn={isBn}
        mode={modalMode}
        accounts={accounts}
        prefillParty={prefillParty}
        onClose={() => setModalOpen(false)}
        onSaved={refreshAll}
      />

      {/* Ledger Integrity Verification Modal */}
      <Modal
        open={verifyOpen}
        onClose={() => setVerifyOpen(false)}
        title={isBn ? 'ক্যাশ লেজার হিসাব যাচাই (Integrity Check)' : 'Cash Ledger Integrity Check'}
        maxWidth="max-w-xl"
      >
        <div className="space-y-3 text-xs">
          {verifying && !integrity ? (
            <div className="py-8 text-center text-slate-400">
              <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
              {isBn ? 'হিসাব মেলানো হচ্ছে...' : 'Verifying ledger parity...'}
            </div>
          ) : integrity ? (
            <>
              <div
                className={`rounded-xl border px-3.5 py-2.5 font-bold flex items-center justify-between ${
                  integrity.matched
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-700'
                }`}
              >
                <span>
                  {integrity.matched
                    ? isBn ? '✓ সব হিসাব ১০০% মিলে গেছে (৳ 0.00 অমিল)' : '✓ Ledger 100% Matched (৳ 0.00 diff)'
                    : isBn ? '⚠ হিসাবে অমিল পাওয়া গেছে — নিচে দেখুন' : '⚠ Mismatch detected — see details below'}
                </span>
                <span className="text-[10px] font-medium opacity-75">{integrity.checked_at}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                <div className="rounded-xl border border-slate-200 p-2">
                  <div className="text-[10px] text-slate-500">{isBn ? 'Ledger রো' : 'Ledger Rows'}</div>
                  <div className="text-sm font-extrabold ss-num text-slate-900">{integrity.approved_ledger_count}</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-2">
                  <div className="text-[10px] text-slate-500">{isBn ? 'Account Tx' : 'Account Tx'}</div>
                  <div className="text-sm font-extrabold ss-num text-slate-900">{integrity.account_tx_count}</div>
                </div>
                <div className="rounded-xl border border-slate-200 p-2">
                  <div className="text-[10px] text-slate-500">{isBn ? 'Orphan / অমিল' : 'Orphans / Bad'}</div>
                  <div className={`text-sm font-extrabold ss-num ${(integrity.orphan_ledger_ids.length + integrity.orphan_account_tx_ids.length + integrity.duplicate_link_count + integrity.mismatch_row_ids.length) === 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {integrity.orphan_ledger_ids.length + integrity.orphan_account_tx_ids.length + integrity.duplicate_link_count + integrity.mismatch_row_ids.length}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 p-2">
                  <div className="text-[10px] text-slate-500">{isBn ? 'মোট ব্যালেন্স পার্থক্য' : 'Total Diff'}</div>
                  <div className={`text-sm font-extrabold ss-num ${Math.abs(integrity.total_balance_diff) < 0.01 ? 'text-emerald-700' : 'text-rose-700'}`}>
                    {formatBDT(integrity.total_balance_diff)}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50 text-[10.5px] font-bold text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</th>
                      <th className="px-3 py-2 text-right">{isBn ? 'Cash Ledger' : 'Cash Ledger'}</th>
                      <th className="px-3 py-2 text-right">{isBn ? 'Account Tx' : 'Account Tx'}</th>
                      <th className="px-3 py-2 text-right">{isBn ? 'পার্থক্য' : 'Diff'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {integrity.accounts.map((a) => (
                      <tr key={a.id}>
                        <td className="px-3 py-2 font-semibold text-slate-800">{a.name}</td>
                        <td className="px-3 py-2 text-right ss-num">{formatBDT(a.ledger_balance)}</td>
                        <td className="px-3 py-2 text-right ss-num">{formatBDT(a.account_balance)}</td>
                        <td className={`px-3 py-2 text-right ss-num font-bold ${a.matched ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {a.matched ? '✓ ৳ 0.00' : formatBDT(a.diff)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                <span>{isBn ? 'Pending Cash:' : 'Pending Cash:'} <strong>{integrity.pending_cash_count}</strong></span>
                <span>{isBn ? 'Pending Close:' : 'Pending Close:'} <strong>{integrity.pending_closing_count}</strong></span>
                {integrity.last_closed_date && (
                  <span>
                    {isBn ? 'শেষ ক্লোজিং:' : 'Last Closed:'} <strong>{integrity.last_closed_date}</strong> ({formatBDT(integrity.last_closed_variance ?? 0)})
                  </span>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void recheckIntegrity()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 font-bold text-white hover:bg-indigo-700 cursor-pointer disabled:opacity-50"
                >
                  {verifying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isBn ? 'আবার যাচাই করুন' : 'Re-check'}
                </button>
              </div>
            </>
          ) : null}
        </div>
      </Modal>

      {/* Safe Reversal Modal */}
      <Modal
        open={Boolean(reverseTarget)}
        onClose={() => setReverseTarget(null)}
        title={isBn ? 'ম্যানুয়াল ক্যাশ এন্ট্রি রিভার্স করুন' : 'Reverse Manual Cash Entry'}
        maxWidth="max-w-md"
      >
        {reverseTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              reverseMut.mutate({ ledger_id: reverseTarget.id, reason: reverseReason.trim() });
            }}
            className="space-y-3 text-xs"
          >
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-800 font-medium">
              {isBn
                ? 'মূল এন্ট্রি কখনো ডিলিট হবে না। আজকের তারিখে উল্টো দিকে একটি নতুন অনুমোদিত Reversal এন্ট্রি যোগ হয়ে ব্যালেন্স সংশোধন হবে (ট্রান্সফার হলে ২টি লেগই একসাথে রিভার্স হবে)।'
                : 'The original entry is never deleted. A counter-entry dated today will be posted atomically to restore the balance (both legs reverse together for transfers).'}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="flex justify-between">
                <span className="text-slate-500">{isBn ? 'ক্যাটাগরি' : 'Category'}</span>
                <span className="font-bold text-slate-800">{getCategoryMeta(reverseTarget.category, isBn).label}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</span>
                <span className="font-semibold text-slate-800">{reverseTarget.account_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">{isBn ? 'নতুন উল্টো প্রভাব' : 'Counter Effect'}</span>
                <span className={`font-extrabold ss-num ${reverseTarget.direction === 'in' ? 'text-rose-700' : 'text-emerald-700'}`}>
                  {reverseTarget.direction === 'in' ? '− ' : '+ '}
                  {formatBDT(reverseTarget.amount)}
                </span>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {isBn ? 'রিভার্স করার কারণ (কমপক্ষে ৫ অক্ষর) *' : 'Reason for reversal (min 5 chars) *'}
              </label>
              <textarea
                rows={2}
                required
                minLength={5}
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder={isBn ? 'যেমন: ৫,০০০ এর জায়গায় ভুল করে ৫০,০০০ এন্ট্রি হয়েছে' : 'e.g. Entered 50,000 instead of 5,000'}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 font-semibold text-slate-700 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={reverseMut.isPending || reverseReason.trim().length < 5}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 font-bold text-white hover:bg-rose-700 cursor-pointer disabled:opacity-50"
              >
                {reverseMut.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {isBn ? 'নিশ্চিত রিভার্স' : 'Confirm Reverse'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

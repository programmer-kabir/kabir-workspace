import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BarChart3,
  Download,
  FileText,
  Filter,
  HandCoins,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Tag,
  Wallet,
  X,
} from 'lucide-react';
import { API_BASE, apiRequest, getStoredToken } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { usePermission } from '../../lib/permissions';
import { SelectField } from '../../components/ui/SelectField';
import { usePaymentAccounts } from './usePaymentAccounts';
import { CashEntryModal, type CashModalMode } from './CashEntryModal';
import { getCategoryMeta, getStatusBadge, type CashLedgerRow, type FundSnapshot } from './cashbookTypes';

interface CashDirectionResponse {
  rows: CashLedgerRow[];
  filtered_summary: {
    approved_in: number;
    approved_out: number;
    approved_net: number;
    pending_in: number;
    pending_out: number;
    count: number;
  };
  snapshot: FundSnapshot;
}

const IN_CATEGORIES: [string, string, string][] = [
  ['sale', 'Sale', 'বিক্রয়'],
  ['online_order', 'Online Order', 'অনলাইন অর্ডার'],
  ['due_collection', 'Due Collection', 'বকেয়া আদায়'],
  ['customer_advance', 'Customer Advance', 'কাস্টমার অ্যাডভান্স'],
  ['purchase_return', 'Purchase Return', 'ক্রয় ফেরত'],
  ['investor_capital', 'Investor Capital', 'ইনভেস্টর মূলধন'],
  ['owner_in', 'Owner Deposit', 'মালিক জমা'],
  ['hawlat_in', 'Hawlat Taken', 'হাওলাত গ্রহণ'],
  ['damage_recovery', 'Damage Recovery', 'ক্ষতিপূরণ আদায়'],
  ['deposit', 'Deposit', 'জমা (Deposit)'],
  ['transfer_in', 'Transfer In', 'ট্রান্সফার ইন'],
  ['opening_balance', 'Opening Balance', 'শুরুর ব্যালেন্স'],
  ['other_in', 'Other In', 'অন্যান্য জমা'],
];

const OUT_CATEGORIES: [string, string, string][] = [
  ['purchase', 'Purchase', 'পণ্য ক্রয়'],
  ['supplier_payment', 'Supplier Payment', 'সাপ্লায়ার পেমেন্ট'],
  ['expense', 'Expense', 'খরচ'],
  ['security_deposit', 'Security Deposit', 'সিকিউরিটি জামানত'],
  ['sell_return', 'Sell Return', 'বিক্রয় ফেরত'],
  ['investor_refund', 'Investor Refund', 'ইনভেস্টর রিফান্ড'],
  ['investor_dividend', 'Dividend Paid', 'লভ্যাংশ পেআউট'],
  ['owner_out', 'Owner Withdrawal', 'মালিক উত্তোলন'],
  ['hawlat_repay', 'Hawlat Repay', 'হাওলাত ফেরত'],
  ['withdrawal', 'Withdrawal', 'উত্তোলন'],
  ['transfer_out', 'Transfer Out', 'ট্রান্সফার আউট'],
  ['other_out', 'Other Out', 'অন্যান্য খরচ'],
];

export function CashDirectionPage({ direction }: { direction: 'in' | 'out' }) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const isIn = direction === 'in';
  const qc = useQueryClient();
  const canManage = usePermission('account.manage');
  const canApprove = usePermission('account.approve');
  const { data: accounts = [] } = usePaymentAccounts();

  const [accountFilter, setAccountFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<CashModalMode>(isIn ? 'in' : 'out');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const qs = new URLSearchParams();
  qs.set('direction', direction);
  if (accountFilter) qs.set('account_id', accountFilter);
  if (categoryFilter) qs.set('category', categoryFilter);
  if (statusFilter) qs.set('status', statusFilter);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (search.trim()) qs.set('q', search.trim());

  const { data, isLoading } = useQuery({
    queryKey: ['admin-cash-direction', direction, qs.toString()],
    queryFn: () => apiRequest<CashDirectionResponse>(`/account/cash-ledger.php?${qs.toString()}`),
  });

  const openModal = (mode: CashModalMode) => {
    setModalMode(mode);
    setModalOpen(true);
  };

  const handleSaved = (msg: string) => {
    setToast({ type: 'ok', text: msg });
    void qc.invalidateQueries({ queryKey: ['admin-cash-direction'] });
    void qc.invalidateQueries({ queryKey: ['admin-cash-ledger'] });
    void qc.invalidateQueries({ queryKey: ['admin-cash-approvals'] });
    void qc.invalidateQueries({ queryKey: ['admin-accounts'] });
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

  const categories = isIn ? IN_CATEGORIES : OUT_CATEGORIES;
  const approvedTotal = isIn ? data?.filtered_summary.approved_in ?? 0 : data?.filtered_summary.approved_out ?? 0;
  const pendingTotal = isIn ? data?.filtered_summary.pending_in ?? 0 : data?.filtered_summary.pending_out ?? 0;
  const rows = data?.rows ?? [];

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 flex items-center gap-2">
            {isIn ? (
              <ArrowDownLeft className="h-5 w-5 text-emerald-600" />
            ) : (
              <ArrowUpRight className="h-5 w-5 text-rose-600" />
            )}
            {isIn
              ? isBn ? 'ক্যাশ ইন (টাকা জমা)' : 'Cash In (Money Received)'
              : isBn ? 'ক্যাশ আউট (টাকা বের হওয়া)' : 'Cash Out (Money Paid Out)'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isIn
              ? isBn
                ? 'বিক্রয়, বকেয়া আদায়, ইনভেস্টর মূলধন, মালিকের জমা ও হাওলাত গ্রহণ — সব জমা এক জায়গায়'
                : 'Sales, due collections, investor capital, owner deposits & Hawlat taken'
              : isBn
                ? 'পণ্য ক্রয়, খরচ (ভাড়া, বেতন, বিল), বিক্রয় ফেরত, লভ্যাংশ, উত্তোলন ও হাওলাত ফেরত'
                : 'Purchases, expenses (rent, salary, bills), sell returns, dividends, withdrawals & Hawlat repaid'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(canManage || canApprove) && (
            <>
              <button
                type="button"
                onClick={() => openModal(isIn ? 'in' : 'out')}
                className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 font-bold text-white cursor-pointer ${
                  isIn ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                <Plus className="h-3.5 w-3.5" />
                {isIn ? (isBn ? 'নতুন Cash In' : 'New Cash In') : (isBn ? 'নতুন Cash Out' : 'New Cash Out')}
              </button>
              <button
                type="button"
                onClick={() => openModal('hawlat')}
                className="inline-flex items-center gap-1 rounded-xl bg-violet-600 px-3.5 py-2 font-bold text-white hover:bg-violet-700 cursor-pointer"
              >
                <HandCoins className="h-3.5 w-3.5" />
                {isIn ? (isBn ? 'হাওলাত গ্রহণ' : 'Hawlat In') : (isBn ? 'হাওলাত ফেরত' : 'Hawlat Repay')}
              </button>
              {!isIn && (
                <Link
                  to="/expenses/create"
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 font-bold text-amber-800 hover:bg-amber-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {isBn ? 'খরচ যোগ (Expense)' : 'Add Expense'}
                </Link>
              )}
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
          <Link
            to="/cash/report"
            className="inline-flex items-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 font-bold text-indigo-700 hover:bg-indigo-100"
          >
            <BarChart3 className="h-3.5 w-3.5" />
            {isBn ? 'ক্যাশ রিপোর্ট' : 'Cash Report'}
          </Link>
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

      {/* Premium 3D KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
        <div
          className={`rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 ${
            isIn
              ? 'border-emerald-200/80 bg-gradient-to-br from-white via-emerald-50/40 to-emerald-100/50 shadow-[0_12px_26px_-12px_rgba(16,185,129,0.32),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]'
              : 'border-rose-200/80 bg-gradient-to-br from-white via-rose-50/40 to-rose-100/50 shadow-[0_12px_26px_-12px_rgba(244,63,94,0.3),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]'
          }`}
        >
          <div className={`text-[11px] font-bold ${isIn ? 'text-emerald-700' : 'text-rose-700'}`}>
            {isIn
              ? isBn ? 'ফিল্টারড অনুমোদিত জমা (+)' : 'Approved Cash In (+)'
              : isBn ? 'ফিল্টারড অনুমোদিত খরচ (−)' : 'Approved Cash Out (−)'}
          </div>
          <div className={`mt-1.5 text-xl font-extrabold ss-num ${isIn ? 'text-emerald-800' : 'text-rose-800'}`}>
            {formatBDT(approvedTotal)}
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white via-amber-50/40 to-amber-100/45 p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_26px_-12px_rgba(245,158,11,0.28),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="text-[11px] font-bold text-amber-800">
            {isIn
              ? isBn ? 'অনুমোদনের অপেক্ষায় জমা' : 'Pending Cash In'
              : isBn ? 'অনুমোদনের অপেক্ষায় খরচ' : 'Pending Cash Out'}
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-amber-900 ss-num">{formatBDT(pendingTotal)}</div>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-br from-white via-white to-slate-100/60 p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_26px_-12px_rgba(15,23,42,0.16),0_2px_6px_-2px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="text-[11px] font-bold text-slate-500">
            {isBn ? 'মোট এন্ট্রি সংখ্যা' : 'Total Entries'}
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900 ss-num">{data?.filtered_summary.count ?? 0}</div>
        </div>
        <div className="rounded-2xl border border-indigo-200/80 bg-gradient-to-br from-white via-indigo-50/35 to-indigo-100/45 p-4 transition-all duration-200 hover:-translate-y-0.5 shadow-[0_12px_26px_-12px_rgba(99,102,241,0.26),0_2px_6px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
          <div className="text-[11px] font-bold text-indigo-700 flex items-center gap-1">
            <Wallet className="h-3.5 w-3.5 text-indigo-600" />
            {isBn ? 'মোট ক্যাশ ও ব্যাংক' : 'Total Cash & Bank'}
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900 ss-num">
            {formatBDT(data?.snapshot.total_cash_bank ?? 0)}
          </div>
        </div>
      </div>

      {/* Stylish 3D Filter Bar with Custom SelectField Dropdowns */}
      <div className="rounded-2xl border border-slate-200/80 bg-gradient-to-b from-white to-slate-50/70 p-3.5 space-y-2.5 text-xs shadow-[0_12px_28px_-14px_rgba(15,23,42,0.14),0_2px_6px_-2px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.95)]">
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
          <div className="lg:col-span-3">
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
          <div className="lg:col-span-3">
            <SelectField
              size="sm"
              icon={Tag}
              searchable={true}
              value={categoryFilter}
              onChange={setCategoryFilter}
              placeholder={isBn ? 'সব ধরন' : 'All Categories'}
              options={[
                { value: '', label: isBn ? 'সব ধরন' : 'All Categories' },
                ...categories.map(([key, en, bn]) => ({ value: key, label: isBn ? bn : en })),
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
              onChange={(e) => setStartDate(e.target.value)}
              aria-label={isBn ? 'শুরুর তারিখ' : 'Start Date'}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
            />
            <span className="text-slate-400 font-bold">→</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label={isBn ? 'শেষ তারিখ' : 'End Date'}
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)] focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-400"
            />
            {(accountFilter || categoryFilter || statusFilter !== 'all' || startDate || endDate || search) && (
              <button
                type="button"
                onClick={() => {
                  setAccountFilter('');
                  setCategoryFilter('');
                  setStatusFilter('all');
                  setStartDate('');
                  setEndDate('');
                  setSearch('');
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer transition"
              >
                <RotateCcw className="h-3 w-3" />
                {isBn ? 'রিসেট' : 'Reset'}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() =>
              void openAuthBlob(
                `${API_BASE}/account/cash-ledger.php?${qs.toString()}&export=csv`,
                `cash_${direction}_${new Date().toISOString().slice(0, 10)}.csv`
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-gradient-to-b from-white to-emerald-50/70 px-3.5 py-1.5 font-bold text-emerald-700 hover:from-emerald-50 hover:to-emerald-100/70 shadow-2xs cursor-pointer transition"
          >
            <Download className="h-3.5 w-3.5" />
            {isBn ? 'CSV ডাউনলোড' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* Elevated 3D Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white text-xs shadow-[0_14px_32px_-16px_rgba(15,23,42,0.16),0_3px_10px_-4px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.95)]">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 border-b border-slate-200">
            <tr>
              <th className="px-3.5 py-2.5">{isBn ? 'তারিখ' : 'Date'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'ক্যাটাগরি' : 'Category'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'পার্টি / বিবরণ' : 'Party / Details'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</th>
              <th className="px-3.5 py-2.5 text-right">{isBn ? 'টাকা' : 'Amount'}</th>
              <th className="px-3.5 py-2.5">{isBn ? 'স্ট্যাটাস' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin inline mr-2" />
                  {isBn ? 'লোড হচ্ছে...' : 'Loading...'}
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                  {isIn
                    ? isBn ? 'কোনো Cash In রেকর্ড পাওয়া যায়নি।' : 'No Cash In records found.'
                    : isBn ? 'কোনো Cash Out রেকর্ড পাওয়া যায়নি।' : 'No Cash Out records found.'}
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const cat = getCategoryMeta(r.category, isBn);
                const st = getStatusBadge(r.approval_status, isBn);
                return (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2.5 whitespace-nowrap text-slate-600">
                      <div className="font-medium">{r.entry_date.slice(0, 10)}</div>
                      <div className="text-[10px] text-slate-400">{r.entry_date.slice(11, 16)}</div>
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${cat.cls}`}>
                        {cat.label}
                      </span>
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
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap font-semibold text-slate-700">{r.account_name}</td>
                    <td className={`px-3.5 py-2.5 whitespace-nowrap text-right font-extrabold ss-num ${isIn ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {isIn ? '+ ' : '− '}
                      {formatBDT(r.amount)}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap">
                      <span className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <CashEntryModal
        open={modalOpen}
        isBn={isBn}
        mode={modalMode}
        accounts={accounts}
        prefillParty={modalMode === 'hawlat' ? { name: '', category: isIn ? 'hawlat_in' : 'hawlat_repay' } : null}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  );
}

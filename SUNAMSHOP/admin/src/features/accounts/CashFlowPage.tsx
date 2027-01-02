import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Activity, Download, Loader2, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import { usePaymentAccounts } from './usePaymentAccounts';

interface CashFlowRow {
  id: number;
  account_id: number;
  account_name: string;
  account_number: string | null;
  type: 'debit' | 'credit';
  sub_type: string;
  amount: number;
  debit: number;
  credit: number;
  running_balance: number;
  operation_date: string;
  note: string | null;
  tx_type: string | null;
  invoice_no: string | null;
  ref_no: string | null;
  location_name: string | null;
  payment_method: string | null;
  payment_ref_no: string | null;
  cl_source_ref?: string | null;
  cl_category?: string | null;
  created_by_name: string | null;
}

export function CashFlowPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const [sp] = useSearchParams();
  const { data: accounts = [] } = usePaymentAccounts(true);

  const [accountId, setAccountId] = useState(sp.get('account_id') ?? '');
  const [locationId, setLocationId] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [includeUnlinked, setIncludeUnlinked] = useState(true);

  const qs = new URLSearchParams();
  if (accountId) qs.set('account_id', accountId);
  if (locationId) qs.set('location_id', locationId);
  if (typeFilter) qs.set('type', typeFilter);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (!includeUnlinked) qs.set('include_unlinked', '0');

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-cash-flow', accountId, locationId, typeFilter, startDate, endDate, includeUnlinked],
    queryFn: () =>
      apiRequest<{
        summary: {
          opening_balance: number;
          total_credit: number;
          total_debit: number;
          closing_balance: number;
          net_change: number;
        };
        rows: CashFlowRow[];
      }>(`/account/cash-flow?${qs.toString()}`),
  });

  const rows = data?.rows ?? [];
  const sum = data?.summary;

  const handleExportCsv = () => {
    const header = ['Date', 'Account', 'Sub Type', 'Reference', 'Method', 'Note', 'Debit', 'Credit', 'Balance'];
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      header.map(esc).join(','),
      ...rows.map((r) =>
        [
          r.operation_date,
          r.account_name,
          r.sub_type,
          r.invoice_no || r.ref_no || r.payment_ref_no || '',
          r.payment_method || '',
          r.note || '',
          r.debit.toFixed(2),
          r.credit.toFixed(2),
          r.running_balance.toFixed(2),
        ].map(esc).join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cash-flow-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{isBn ? 'ক্যাশ ফ্লো (Cash Flow)' : 'Cash Flow'}</h1>
            <p className="text-xs opacity-60">
              {isBn ? 'অ্যাকাউন্ট অনুযায়ী ডেবিট, ক্রেডিট ও রানিং ব্যালেন্স বিবরণী' : 'Account-wise debit, credit & true running balance ledger'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <button type="button" onClick={handleExportCsv} disabled={rows.length === 0} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold disabled:opacity-50 cursor-pointer">
            <Download className="w-3.5 h-3.5" />
            <span>CSV</span>
          </button>
          <button type="button" onClick={() => void refetch()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 font-semibold cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs items-end">
        <div>
          <label className="block font-semibold opacity-70 mb-1">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</label>
          <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white">
            <option value="">{isBn ? 'সব অ্যাকাউন্ট' : 'All Accounts'}</option>
            {accounts.map((a) => (
              <option key={a.id} value={String(a.id)}>
                {a.name}{a.is_closed ? ' (Closed)' : ''}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block font-semibold opacity-70 mb-1">{isBn ? 'শাখা' : 'Location'}</label>
          <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white">
            <option value="">{isBn ? 'সব শাখা' : 'All Locations'}</option>
            {locations.map((l) => <option key={l.id} value={String(l.id)}>{l.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block font-semibold opacity-70 mb-1">{isBn ? 'ধরন' : 'Type'}</label>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-xl bg-white">
            <option value="">{isBn ? 'সব (Debit & Credit)' : 'All'}</option>
            <option value="credit">{isBn ? 'জমা (Credit / IN)' : 'Credit (IN)'}</option>
            <option value="debit">{isBn ? 'খরচ (Debit / OUT)' : 'Debit (OUT)'}</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold opacity-70 mb-1">{isBn ? 'শুরুর তারিখ' : 'Start Date'}</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-xl" />
        </div>
        <div>
          <label className="block font-semibold opacity-70 mb-1">{isBn ? 'শেষ তারিখ' : 'End Date'}</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="w-full px-2.5 py-2 border border-slate-300 rounded-xl" />
        </div>
        <label className="inline-flex items-center gap-2 py-2 px-2 cursor-pointer font-medium">
          <input type="checkbox" checked={includeUnlinked} onChange={(e) => setIncludeUnlinked(e.target.checked)} />
          <span>{isBn ? 'ট্রান্সফার/জমা সহ' : 'Include unlinked'}</span>
        </label>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4"><div className="opacity-65">{isBn ? 'শুরুর ব্যালেন্স' : 'Opening Balance'}</div><div className="text-lg font-bold ss-num mt-0.5">{formatBDT(sum?.opening_balance ?? 0)}</div></div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-4"><div className="text-emerald-700 font-semibold">{isBn ? 'মোট জমা (+ IN)' : 'Total Credit (+ IN)'}</div><div className="text-lg font-bold text-emerald-700 ss-num mt-0.5">{formatBDT(sum?.total_credit ?? 0)}</div></div>
        <div className="bg-white rounded-2xl border border-rose-200 p-4"><div className="text-rose-700 font-semibold">{isBn ? 'মোট খরচ (− OUT)' : 'Total Debit (− OUT)'}</div><div className="text-lg font-bold text-rose-700 ss-num mt-0.5">{formatBDT(sum?.total_debit ?? 0)}</div></div>
        <div className="bg-white rounded-2xl border border-indigo-200 p-4"><div className="text-indigo-700 font-semibold">{isBn ? 'সমাপনী ব্যালেন্স' : 'Closing Balance'}</div><div className="text-lg font-bold text-indigo-700 ss-num mt-0.5">{formatBDT(sum?.closing_balance ?? 0)}</div></div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs overflow-x-auto text-xs">
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase whitespace-nowrap">
            <tr>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'তারিখ' : 'Date'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'অ্যাকাউন্ট' : 'Account'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'বিবরণ' : 'Description'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'মেথড / রেফ' : 'Method / Ref'}</th>
              <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'ডেবিট (OUT)' : 'Debit'}</th>
              <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'ক্রেডিট (IN)' : 'Credit'}</th>
              <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'ব্যালেন্স' : 'Balance'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr><td colSpan={7} className="py-8 text-center opacity-55"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Loading...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={7} className="py-10 text-center opacity-55">{isBn ? 'কোনো ক্যাশ ফ্লো এন্ট্রি নেই।' : 'No cash flow entries found.'}</td></tr>
            ) : (
              rows.map((r) => {
                const dt = formatBDDateTime(r.operation_date);
                return (
                  <tr key={r.id} className="hover:bg-slate-500/[0.025]">
                    <td className="py-2.5 px-3 whitespace-nowrap ss-num"><div className="font-semibold">{dt.date}</div><div className="text-[10.5px] opacity-55">{dt.time}</div></td>
                    <td className="py-2.5 px-3 font-semibold">{r.account_name}</td>
                    <td className="py-2.5 px-3"><div className="font-medium">{r.note || r.sub_type}</div><div className="text-[10.5px] opacity-55">{r.sub_type}{r.location_name ? ` • ${r.location_name}` : ''}</div></td>
                    <td className="py-2.5 px-3 ss-num">{r.payment_method ? `${r.payment_method} ` : ''}{r.invoice_no || r.ref_no || r.payment_ref_no || r.cl_source_ref || r.cl_category || ''}</td>
                    <td className="py-2.5 px-3 text-right ss-num text-rose-600 font-semibold">{r.debit > 0 ? formatBDT(r.debit) : '—'}</td>
                    <td className="py-2.5 px-3 text-right ss-num text-emerald-700 font-semibold">{r.credit > 0 ? formatBDT(r.credit) : '—'}</td>
                    <td className="py-2.5 px-3 text-right ss-num font-bold">{formatBDT(r.running_balance)}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

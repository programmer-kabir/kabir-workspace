import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Loader2, RefreshCw, Scale } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDT } from '../../lib/formatters';

interface BalanceSheetRes {
  end_date: string;
  liabilities: { supplier_due: number; customer_advance: number; hawlat_payable?: number; total: number };
  equity?: { investor_net_capital: number; owner_net_capital: number };
  assets: {
    customer_due: number;
    supplier_advance: number;
    closing_stock: number;
    account_balances: Array<{
      id: number;
      name: string;
      account_number: string;
      account_type_name: string;
      is_closed: number;
      balance: number;
    }>;
    accounts_total: number;
    total: number;
  };
  net_worth: number;
}

export function BalanceSheetPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const [locationId, setLocationId] = useState('');
  const [endDate, setEndDate] = useState('');

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-balance-sheet', locationId, endDate],
    queryFn: () => apiRequest<BalanceSheetRes>(`/account/balance-sheet?${qs.toString()}`),
  });

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-violet-500/12 text-violet-600 flex items-center justify-center">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{isBn ? 'ব্যালেন্স শিট (Balance Sheet)' : 'Balance Sheet'}</h1>
            <p className="text-xs opacity-60">
              {isBn ? 'দায় (Liability) বনাম সম্পদ (Assets) — তারিখ অনুযায়ী' : 'Liabilities vs Assets snapshot'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {locations.length > 1 && (
            <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl bg-white">
              <option value="">{isBn ? 'সব শাখা' : 'All Locations'}</option>
              {locations.map((l) => <option key={l.id} value={String(l.id)}>{l.name}</option>)}
            </select>
          )}
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-2 border border-slate-300 rounded-xl bg-white" />
          <button type="button" onClick={() => void refetch()} className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-xl hover:bg-slate-50 font-semibold cursor-pointer">
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-500/15 p-12 text-center text-xs opacity-60">
          <Loader2 className="w-5 h-5 animate-spin inline mr-2" /> Loading...
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            {/* Liabilities */}
            <div className="bg-white rounded-2xl border border-rose-200 shadow-2xs overflow-hidden">
              <div className="bg-rose-50 px-5 py-3 border-b border-rose-200 font-bold text-rose-800 text-sm">
                {isBn ? 'দায় (Liabilities)' : 'Liabilities'}
              </div>
              <div className="divide-y divide-slate-100">
                <div className="flex justify-between px-5 py-3">
                  <span>{isBn ? 'সাপ্লায়ার বাকি (Supplier Due)' : 'Supplier Due'}</span>
                  <span className="font-bold ss-num">{formatBDT(data?.liabilities.supplier_due ?? 0)}</span>
                </div>
                <div className="flex justify-between px-5 py-3">
                  <span>{isBn ? 'কাস্টমার অগ্রিম (Customer Advance)' : 'Customer Advance'}</span>
                  <span className="font-bold ss-num">{formatBDT(data?.liabilities.customer_advance ?? 0)}</span>
                </div>
                <div className="flex justify-between px-5 py-3">
                  <span>{isBn ? 'বাকি হাওলাত (Hawlat Payable)' : 'Hawlat Payable (Personal Loans)'}</span>
                  <span className="font-bold ss-num text-violet-700">{formatBDT(data?.liabilities.hawlat_payable ?? 0)}</span>
                </div>
              </div>
              <div className="bg-rose-50/60 px-5 py-3 border-t border-rose-200 flex justify-between font-extrabold text-sm text-rose-800">
                <span>{isBn ? 'মোট দায়' : 'Total Liabilities'}</span>
                <span className="ss-num">{formatBDT(data?.liabilities.total ?? 0)}</span>
              </div>
            </div>

            {/* Assets */}
            <div className="bg-white rounded-2xl border border-emerald-200 shadow-2xs overflow-hidden">
              <div className="bg-emerald-50 px-5 py-3 border-b border-emerald-200 font-bold text-emerald-800 text-sm">
                {isBn ? 'সম্পদ (Assets)' : 'Assets'}
              </div>
              <div className="divide-y divide-slate-100">
                <div className="flex justify-between px-5 py-3">
                  <span>{isBn ? 'কাস্টমার বাকি (Customer Due)' : 'Customer Due'}</span>
                  <span className="font-bold ss-num">{formatBDT(data?.assets.customer_due ?? 0)}</span>
                </div>
                <div className="flex justify-between px-5 py-3">
                  <span>{isBn ? 'সাপ্লায়ার অগ্রিম (Supplier Advance)' : 'Supplier Advance'}</span>
                  <span className="font-bold ss-num">{formatBDT(data?.assets.supplier_advance ?? 0)}</span>
                </div>
                <div className="flex justify-between px-5 py-3">
                  <span>{isBn ? 'ক্লোজিং স্টক (Closing Stock — ক্রয়মূল্যে)' : 'Closing Stock (at purchase cost)'}</span>
                  <span className="font-bold ss-num">{formatBDT(data?.assets.closing_stock ?? 0)}</span>
                </div>
                <div className="px-5 py-3 bg-slate-50/70">
                  <div className="flex justify-between font-bold mb-2">
                    <span>{isBn ? 'অ্যাকাউন্ট ব্যালেন্সসমূহ' : 'Account Balances'}</span>
                    <span className="ss-num">{formatBDT(data?.assets.accounts_total ?? 0)}</span>
                  </div>
                  {(data?.assets.account_balances ?? []).length === 0 ? (
                    <div className="text-[11px] opacity-55">{isBn ? 'কোনো অ্যাকাউন্ট তৈরি হয়নি' : 'No accounts'}</div>
                  ) : (
                    <div className="space-y-1 pl-3 border-l-2 border-emerald-200">
                      {(data?.assets.account_balances ?? []).map((a) => (
                        <div key={a.id} className="flex justify-between text-[11px]">
                          <span>
                            {a.name}
                            {a.is_closed === 1 && <span className="ml-1 text-rose-600">(Closed)</span>}
                          </span>
                          <span className="font-semibold ss-num">{formatBDT(a.balance)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
              <div className="bg-emerald-50/60 px-5 py-3 border-t border-emerald-200 flex justify-between font-extrabold text-sm text-emerald-800">
                <span>{isBn ? 'মোট সম্পদ' : 'Total Assets'}</span>
                <span className="ss-num">{formatBDT(data?.assets.total ?? 0)}</span>
              </div>
            </div>
          </div>

          {data?.equity && (
            <div className="bg-white rounded-2xl border border-indigo-200 shadow-2xs overflow-hidden text-xs">
              <div className="bg-indigo-50 px-5 py-2.5 border-b border-indigo-200 font-bold text-indigo-800">
                {isBn ? 'মূলধন ও মালিকানা উৎস (Capital & Equity Sources)' : 'Capital & Equity Sources'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
                <div className="flex justify-between px-5 py-3">
                  <span>{isBn ? 'ইনভেস্টর নিট মূলধন (Investor Net Capital)' : 'Investor Net Capital'}</span>
                  <span className="font-bold ss-num text-indigo-700">{formatBDT(data.equity.investor_net_capital ?? 0)}</span>
                </div>
                <div className="flex justify-between px-5 py-3">
                  <span>{isBn ? 'মালিকের নিট জমা (Owner Net Capital)' : 'Owner Net Capital'}</span>
                  <span className="font-bold ss-num text-blue-700">{formatBDT(data.equity.owner_net_capital ?? 0)}</span>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs opacity-65 font-semibold">{isBn ? 'নিট সম্পদ (Assets − Liabilities)' : 'Net Worth (Assets − Liabilities)'}</div>
              <div className="text-[11px] opacity-50">{isBn ? `তারিখ পর্যন্ত: ${data?.end_date}` : `As of: ${data?.end_date}`}</div>
            </div>
            <div className={`text-2xl font-extrabold ss-num ${(data?.net_worth ?? 0) < 0 ? 'text-rose-600' : 'text-indigo-700'}`}>
              {formatBDT(data?.net_worth ?? 0)}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

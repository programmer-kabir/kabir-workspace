import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, Loader2, RefreshCw } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import { Can } from '../../lib/permissions';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { usePaymentAccounts } from './usePaymentAccounts';

interface PayAccReportRow {
  payment_id: number;
  transaction_id: number | null;
  amount: number;
  method: string;
  account_id: number | null;
  account_name: string | null;
  payment_ref_no: string | null;
  paid_on: string;
  note: string | null;
  tx_type: string | null;
  invoice_no: string | null;
  ref_no: string | null;
  location_name: string | null;
  contact_name: string | null;
  direction: 'credit' | 'debit';
}

export function PaymentAccountReportPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();
  const { toast, clear, success, error: showErr } = useLuxuryToast();
  const { data: accounts = [] } = usePaymentAccounts(true);

  const [accountId, setAccountId] = useState('');
  const [locationId, setLocationId] = useState('');
  const [linkStatus, setLinkStatus] = useState('all');
  const [txType, setTxType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [linkingId, setLinkingId] = useState<number | null>(null);

  const qs = new URLSearchParams();
  if (accountId) qs.set('account_id', accountId);
  if (locationId) qs.set('location_id', locationId);
  if (linkStatus !== 'all') qs.set('link_status', linkStatus);
  if (txType) qs.set('type', txType);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['admin-pay-acc-report', accountId, locationId, linkStatus, txType, startDate, endDate],
    queryFn: () =>
      apiRequest<{
        summary: { total_net: number; linked_count: number; unlinked_count: number; total_rows: number };
        rows: PayAccReportRow[];
      }>(`/account/payment-account-report?${qs.toString()}`),
  });

  const rows = data?.rows ?? [];

  const handleLink = async (paymentId: number, nextAid: string) => {
    setLinkingId(paymentId);
    try {
      await apiRequest('/account/payment-account-report', {
        method: 'PUT',
        body: JSON.stringify({ payment_id: paymentId, account_id: nextAid ? Number(nextAid) : null }),
      });
      void qc.invalidateQueries({ queryKey: ['admin-pay-acc-report'] });
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-flow'] });
      success(isBn ? 'অ্যাকাউন্ট লিংক আপডেট হয়েছে' : 'Account link updated');
    } catch (e) {
      showErr(e instanceof Error ? e.message : 'Failed to update link.');
    } finally {
      setLinkingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{isBn ? 'পেমেন্ট অ্যাকাউন্ট রিপোর্ট' : 'Payment Account Report'}</h1>
            <p className="text-xs opacity-60">
              {isBn ? 'সব পেমেন্ট ও পুরোনো আনলিংকড পেমেন্ট অ্যাকাউন্টের সাথে লিংক করুন' : 'Inspect all payments & link unlinked records to accounts'}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => void refetch()} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 hover:bg-slate-50 text-xs font-semibold cursor-pointer">
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          <span>{isBn ? 'রিফ্রেশ' : 'Refresh'}</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
        <select value={accountId} onChange={(e) => setAccountId(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-xl bg-white">
          <option value="">{isBn ? 'সব অ্যাকাউন্ট' : 'All Accounts'}</option>
          {accounts.map((a) => <option key={a.id} value={String(a.id)}>{a.name}</option>)}
        </select>
        <select value={linkStatus} onChange={(e) => setLinkStatus(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-xl bg-white">
          <option value="all">{isBn ? 'সব (Linked/Unlinked)' : 'All Link Status'}</option>
          <option value="linked">{isBn ? 'লিংকড (Linked)' : 'Linked'}</option>
          <option value="unlinked">{isBn ? 'আনলিংকড (Unlinked)' : 'Unlinked'}</option>
        </select>
        <select value={txType} onChange={(e) => setTxType(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-xl bg-white">
          <option value="">{isBn ? 'সব ধরন' : 'All Types'}</option>
          <option value="sell">Sell</option>
          <option value="sell_return">Sell Return</option>
          <option value="purchase">Purchase</option>
          <option value="purchase_return">Purchase Return</option>
          <option value="expense">Expense</option>
        </select>
        <select value={locationId} onChange={(e) => setLocationId(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-xl bg-white">
          <option value="">{isBn ? 'সব শাখা' : 'All Locations'}</option>
          {locations.map((l) => <option key={l.id} value={String(l.id)}>{l.name}</option>)}
        </select>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-xl" />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-2.5 py-2 border border-slate-300 rounded-xl" />
      </div>

      <div className="grid grid-cols-3 gap-3 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4"><div className="opacity-65">{isBn ? 'নিট পরিমাণ' : 'Net Amount'}</div><div className="text-lg font-bold ss-num mt-0.5">{formatBDT(data?.summary.total_net ?? 0)}</div></div>
        <div className="bg-white rounded-2xl border border-emerald-200 p-4"><div className="text-emerald-700 font-semibold">{isBn ? 'লিংকড পেমেন্ট' : 'Linked'}</div><div className="text-lg font-bold text-emerald-700 ss-num mt-0.5">{data?.summary.linked_count ?? 0}</div></div>
        <div className="bg-white rounded-2xl border border-amber-200 p-4"><div className="text-amber-700 font-semibold">{isBn ? 'আনলিংকড পেমেন্ট' : 'Unlinked'}</div><div className="text-lg font-bold text-amber-700 ss-num mt-0.5">{data?.summary.unlinked_count ?? 0}</div></div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs overflow-x-auto text-xs">
        <table className="w-full text-left">
          <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase whitespace-nowrap">
            <tr>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'তারিখ' : 'Date'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'রেফ / ইনভয়েস' : 'Ref / Invoice'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'কন্টাক্ট' : 'Contact'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'মেথড' : 'Method'}</th>
              <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'পরিমাণ' : 'Amount'}</th>
              <th className="py-2.5 px-3 font-bold">{isBn ? 'অ্যাকাউন্ট লিংক' : 'Account'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr><td colSpan={6} className="py-8 text-center opacity-55"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Loading...</td></tr>
            ) : rows.length === 0 ? (
              <tr><td colSpan={6} className="py-10 text-center opacity-55">{isBn ? 'কোনো পেমেন্ট পাওয়া যায়নি।' : 'No payments found.'}</td></tr>
            ) : (
              rows.map((r) => {
                const dt = formatBDDateTime(r.paid_on);
                return (
                  <tr key={r.payment_id} className="hover:bg-slate-500/[0.025]">
                    <td className="py-2.5 px-3 whitespace-nowrap ss-num"><div className="font-semibold">{dt.date}</div><div className="text-[10.5px] opacity-55">{dt.time}</div></td>
                    <td className="py-2.5 px-3 ss-num"><div className="font-semibold">{r.invoice_no || r.ref_no || r.payment_ref_no}</div><div className="text-[10.5px] opacity-55">{r.tx_type || 'contact_payment'}</div></td>
                    <td className="py-2.5 px-3">{r.contact_name || '—'}</td>
                    <td className="py-2.5 px-3">{r.method}</td>
                    <td className={`py-2.5 px-3 text-right font-bold ss-num ${r.direction === 'credit' ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {r.direction === 'credit' ? '+' : '−'}{formatBDT(r.amount)}
                    </td>
                    <td className="py-2.5 px-3">
                      <Can permission="account.manage" fallback={<span>{r.account_name || '—'}</span>}>
                        <select
                          disabled={linkingId === r.payment_id}
                          value={r.account_id ? String(r.account_id) : ''}
                          onChange={(e) => void handleLink(r.payment_id, e.target.value)}
                          className="px-2 py-1 rounded-lg border border-slate-300 bg-white text-[11px]"
                        >
                          <option value="">{isBn ? '— আনলিংকড —' : '— Unlinked —'}</option>
                          {r.account_id && !accounts.some((a) => Number(a.id) === Number(r.account_id)) && (
                            <option value={String(r.account_id)}>
                              {r.account_name || `Account #${r.account_id}`}
                            </option>
                          )}
                          {accounts.map((a) => (
                            <option key={a.id} value={String(a.id)}>
                              {a.name}{a.is_closed ? ' (Closed)' : ''}
                            </option>
                          ))}
                        </select>
                      </Can>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}

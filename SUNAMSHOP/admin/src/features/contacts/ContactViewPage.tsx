import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Hash,
  Mail,
  MapPin,
  Phone,
  Printer,
  Receipt,
  Shield,
  Users,
  Wallet,
} from 'lucide-react';
import { API_ORIGIN, apiRequest } from '../../lib/api';
import { formatBDDateTime, formatBDT } from '../../lib/formatters';
import { paymentMethodLabel } from '../../lib/sales-constants';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import {
  ReceiptPrintModal,
  type PrintableSaleDetail,
} from '../../components/print/ReceiptPrintModal';
import type { ContactRow } from './ContactsListPage';

interface ContactTxRow {
  id: number;
  type: string;
  status?: string;
  invoice_no: string | null;
  ref_no: string | null;
  transaction_date: string;
  final_total: string;
  payment_status: string;
}

interface ContactPayRow {
  id: number;
  transaction_id?: number;
  amount: string;
  method: string;
  payment_ref_no?: string | null;
  paid_on: string;
  note: string | null;
  is_return?: number;
  tx_type?: string | null;
}

interface LedgerEntry {
  key: string;
  date: string;
  particulars: string;
  ref: string;
  debit: number;
  credit: number;
  balance: number;
  kind: 'opening' | 'debit' | 'credit';
}

function payStatusBadge(status: string): string {
  switch (status.toLowerCase()) {
    case 'paid':
      return 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20';
    case 'partial':
      return 'bg-amber-500/12 text-amber-700 border-amber-500/20';
    default:
      return 'bg-rose-500/12 text-rose-700 border-rose-500/20';
  }
}

function docStatusBadge(status?: string): string {
  switch ((status ?? '').toLowerCase()) {
    case 'final':
    case 'received':
      return 'bg-emerald-500/10 text-emerald-700';
    case 'draft':
      return 'bg-amber-500/12 text-amber-700';
    case 'quotation':
      return 'bg-indigo-500/12 text-indigo-700';
    default:
      return 'bg-slate-500/10 opacity-75';
  }
}

export function ContactViewPage() {
  const { id: paramId } = useParams();
  const [searchParams] = useSearchParams();
  const id = searchParams.get('details') || paramId;
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const location = useLocation();

  const [tab, setTab] = useState<'ledger' | 'tx' | 'payments'>('ledger');
  const [txStatusFilter, setTxStatusFilter] = useState<'all' | 'final' | 'draft' | 'quotation'>('all');
  const [txSearch, setTxSearch] = useState('');
  const [paySearch, setPaySearch] = useState('');
  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);

  const txTable = useDataTableState(25);
  const payTable = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-contact-view', id],
    queryFn: () =>
      apiRequest<{
        contact: ContactRow;
        ledger: {
          opening_balance: number;
          total_invoiced: number;
          total_returns?: number;
          total_paid: number;
          balance_due: number;
        };
        transactions: ContactTxRow[];
        payments: ContactPayRow[];
      }>(`/contacts/show?id=${id}`),
  });

  const c = data?.contact;
  const isSupplier = c?.type === 'supplier';

  useEffect(() => {
    if (!c) return;
    const expectedPath = `/contacts/${c.type === 'supplier' ? 'suppliers' : 'customers'}`;
    const expectedSearch = `?details=${c.id}`;
    if (location.pathname !== expectedPath || location.search !== expectedSearch) {
      navigate(`${expectedPath}${expectedSearch}`, { replace: true });
    }
  }, [c, location.pathname, location.search, navigate]);

  const ledgerStatement = useMemo(() => {
    if (!data || !c) return [];
    const opening = Number(data.ledger.opening_balance || 0);

    type RawEvent = {
      key: string;
      date: string;
      particulars: string;
      ref: string;
      debit: number;
      credit: number;
      kind: 'opening' | 'debit' | 'credit';
    };

    const events: RawEvent[] = [];

    for (const t of data.transactions) {
      const amt = Number(t.final_total || 0);
      const st = (t.status ?? '').toLowerCase();
      if (t.type === 'sell' && st !== 'final') continue;
      if (t.type === 'purchase' && st !== 'received') continue;

      const isDebit = isSupplier
        ? t.type === 'purchase_return'
        : t.type === 'sell';
      const label =
        t.type === 'sell'
          ? isBn
            ? 'বিক্রয় ইনভয়েস'
            : 'Sales Invoice'
          : t.type === 'sell_return'
            ? isBn
              ? 'বিক্রয় ফেরত'
              : 'Sell Return'
            : t.type === 'purchase'
              ? isBn
                ? 'ক্রয় বিল'
                : 'Purchase Bill'
              : isBn
                ? 'ক্রয় ফেরত'
                : 'Purchase Return';

      events.push({
        key: `tx-${t.id}`,
        date: t.transaction_date,
        particulars: label,
        ref: t.invoice_no || t.ref_no || `#${t.id}`,
        debit: isDebit ? amt : 0,
        credit: isDebit ? 0 : amt,
        kind: isDebit ? 'debit' : 'credit',
      });
    }

    for (const p of data.payments) {
      const amt = Number(p.amount || 0);
      const isReturn = p.tx_type === 'sell_return' || p.tx_type === 'purchase_return' || p.is_return === 1;
      const isDebit = isSupplier ? !isReturn : isReturn;
      events.push({
        key: `pay-${p.id}`,
        date: p.paid_on,
        particulars: `${isBn ? 'পেমেন্ট' : 'Payment'} (${paymentMethodLabel(p.method)})`,
        ref: p.payment_ref_no || `PAY-${p.id}`,
        debit: isDebit ? amt : 0,
        credit: isDebit ? 0 : amt,
        kind: isDebit ? 'debit' : 'credit',
      });
    }

    events.sort((a, b) => a.date.localeCompare(b.date));

    let running = opening;
    const out: LedgerEntry[] = [
      {
        key: 'opening',
        date: c.created_at || '',
        particulars: isBn ? 'প্রারম্ভিক জের (Opening Balance)' : 'Opening Balance',
        ref: 'OPENING',
        debit: opening > 0 ? opening : 0,
        credit: opening < 0 ? Math.abs(opening) : 0,
        balance: running,
        kind: 'opening',
      },
    ];

    for (const ev of events) {
      running = running + ev.debit - ev.credit;
      out.push({ ...ev, balance: running });
    }
    return out;
  }, [data, c, isSupplier, isBn]);

  const filteredTx = useMemo(() => {
    const q = txSearch.trim().toLowerCase();
    return (data?.transactions ?? []).filter((t) => {
      const st = (t.status ?? '').toLowerCase();
      if (txStatusFilter === 'final' && st !== 'final' && st !== 'received') return false;
      if (txStatusFilter === 'draft' && st !== 'draft') return false;
      if (txStatusFilter === 'quotation' && st !== 'quotation') return false;
      if (!q) return true;
      return `${t.invoice_no ?? ''} ${t.ref_no ?? ''} ${t.type} ${t.payment_status}`
        .toLowerCase()
        .includes(q);
    });
  }, [data?.transactions, txStatusFilter, txSearch]);

  const filteredPayments = useMemo(() => {
    const q = paySearch.trim().toLowerCase();
    return (data?.payments ?? []).filter((p) => {
      if (!q) return true;
      return `${p.payment_ref_no ?? ''} ${p.method} ${p.note ?? ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [data?.payments, paySearch]);

  const handlePrintSale = async (txId: number) => {
    const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
      method: 'POST',
      body: JSON.stringify({ ids: [txId] }),
    });
    if (res.invoices?.length) {
      setPrintDocs(res.invoices);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-500/15 p-10 text-center text-xs opacity-60">
        {isBn ? 'কন্টাক্ট তথ্য লোড হচ্ছে...' : 'Loading contact profile...'}
      </div>
    );
  }

  if (!c || !data) {
    return (
      <div className="bg-white rounded-2xl border border-rose-500/20 p-10 text-center text-xs text-rose-600 font-semibold">
        {isBn ? 'কন্টাক্ট পাওয়া যায়নি।' : 'Contact not found.'}
      </div>
    );
  }

  const initial = (c.name || c.first_name || '?').trim().charAt(0).toUpperCase();
  const fullAddress =
    [c.address_line_1, c.address_line_2, c.city, c.state, c.country, c.zip_code]
      .filter(Boolean)
      .join(', ') || '—';
  const hasDue = Number(data.ledger.balance_due) > 0.009;
  const pagedTx = txTable.paginateRows(filteredTx);
  const pagedPay = payTable.paginateRows(filteredPayments);

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          {(() => {
            const rec = c as unknown as Record<string, unknown>;
            let imgPath = typeof rec.image === 'string' ? rec.image : '';
            if (!imgPath) {
              try {
                const rawCf = rec.custom_fields_json;
                const cf = typeof rawCf === 'string' ? JSON.parse(rawCf) : rawCf;
                if (cf && typeof cf === 'object' && typeof (cf as Record<string, unknown>).image === 'string') {
                  imgPath = (cf as Record<string, unknown>).image as string;
                }
              } catch {
                imgPath = '';
              }
            }
            return imgPath ? (
              <img
                src={imgPath.startsWith('http') ? imgPath : `${API_ORIGIN}/${imgPath.replace(/^\/+/, '')}`}
                alt={c.name}
                className="w-12 h-12 rounded-2xl object-cover shrink-0 shadow-xs border border-slate-300"
              />
            ) : (
              <div
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="w-12 h-12 rounded-2xl flex items-center justify-center text-base font-extrabold shrink-0 shadow-xs"
              >
                {initial}
              </div>
            );
          })()}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">{c.name}</h1>
              <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px] font-bold">
                {c.contact_id}
              </code>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                  isSupplier
                    ? 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                    : 'bg-sky-500/12 text-sky-700 border-sky-500/20'
                }`}
              >
                {c.type}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs opacity-65 mt-0.5 ss-num">
              <span className="inline-flex items-center gap-1">
                <Phone className="w-3 h-3" /> {c.mobile || (isBn ? 'ফোন নেই' : 'No phone')}
              </span>
              {c.supplier_business_name && (
                <span className="inline-flex items-center gap-1">
                  <Building2 className="w-3 h-3" /> {c.supplier_business_name}
                </span>
              )}
              {c.customer_group_name && (
                <span className="inline-flex items-center gap-1">
                  <Users className="w-3 h-3" /> {c.customer_group_name}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isBn ? 'প্রিন্ট' : 'Print'}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(isSupplier ? '/contacts?type=supplier' : '/contacts?type=customer')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিরে যান' : 'Back'}</span>
          </button>
        </div>
      </div>

      {/* 4-Card Ledger KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'ওপেনিং ব্যালেন্স' : 'Opening Balance'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">
              {formatBDT(data.ledger.opening_balance)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-500/10 opacity-75 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ইনভয়েস / বিল' : 'Total Invoiced'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">
              {formatBDT(data.ledger.total_invoiced)}
            </p>
            {Number(data.ledger.total_returns ?? 0) > 0 && (
              <p className="text-[11px] opacity-55 mt-0.5 ss-num">
                {isBn ? 'ফেরত:' : 'Returns:'} {formatBDT(Number(data.ledger.total_returns))}
              </p>
            )}
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            <Receipt className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট পরিশোধ' : 'Total Paid'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(data.ledger.total_paid)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div
          className={`bg-white rounded-2xl border p-4 shadow-2xs flex items-center justify-between gap-3 ${
            hasDue ? 'border-rose-500/25' : 'border-emerald-500/25'
          }`}
        >
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নিট বাকি (Balance Due)' : 'Balance Due'}
            </p>
            <p
              className={`text-xl font-bold mt-1 ss-num ${
                hasDue ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {formatBDT(data.ledger.balance_due)}
            </p>
          </div>
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              hasDue ? 'bg-rose-500/12 text-rose-600' : 'bg-emerald-500/12 text-emerald-600'
            }`}
          >
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Content Card with Segmented Tabs */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-500/12">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/15 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setTab('ledger')}
              style={
                tab === 'ledger'
                  ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'ledger' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isBn ? 'খতিয়ান (Ledger)' : 'Ledger'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('tx')}
              style={
                tab === 'tx'
                  ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'tx' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isBn ? 'লেনদেন (Transactions)' : 'Transactions'}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ss-num ${
                  tab === 'tx' ? 'bg-black/15' : 'bg-slate-500/15'
                }`}
              >
                {data.transactions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab('payments')}
              style={
                tab === 'payments'
                  ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'payments' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{isBn ? 'পেমেন্ট (Payments)' : 'Payments'}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] ss-num ${
                  tab === 'payments' ? 'bg-black/15' : 'bg-slate-500/15'
                }`}
              >
                {data.payments.length}
              </span>
            </button>
          </div>

          {tab === 'tx' && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/6 border border-slate-500/12 text-xs">
              {(
                [
                  ['all', isBn ? 'সব' : 'All'],
                  ['final', isBn ? 'ফাইনাল' : 'Final'],
                  ['draft', isBn ? 'ড্রাফট' : 'Draft'],
                  ['quotation', isBn ? 'কোটেশন' : 'Quotation'],
                ] as const
              ).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    setTxStatusFilter(k);
                    txTable.setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                    txStatusFilter === k
                      ? 'bg-white shadow-2xs border border-slate-500/15'
                      : 'opacity-65 hover:opacity-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Tab 1: Ledger & Profile */}
        {tab === 'ledger' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start text-xs">
            {/* Left: Contact Profile Info */}
            <div className="xl:col-span-4 rounded-2xl border border-slate-500/15 bg-slate-500/[0.03] p-4 space-y-3">
              <h2 className="text-sm font-bold pb-2 border-b border-slate-500/12">
                {isBn ? 'কন্টাক্ট প্রোফাইল' : 'Contact Details'}
              </h2>
              <div className="space-y-2.5">
                <ProfileRow icon={MapPin} label={isBn ? 'ঠিকানা' : 'Address'} value={fullAddress} />
                <ProfileRow
                  icon={Phone}
                  label={isBn ? 'মোবাইল' : 'Mobile'}
                  value={c.mobile || '—'}
                  mono
                />
                <ProfileRow icon={Mail} label={isBn ? 'ইমেইল' : 'Email'} value={c.email || '—'} />
                <ProfileRow
                  icon={Hash}
                  label={isBn ? 'ট্যাক্স নম্বর' : 'Tax Number'}
                  value={c.tax_number || '—'}
                  mono
                />
                <ProfileRow
                  icon={Users}
                  label={isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'}
                  value={c.customer_group_name || '—'}
                />
                <ProfileRow
                  icon={Shield}
                  label="Credit Limit"
                  value={c.credit_limit ? formatBDT(Number(c.credit_limit)) : 'No Limit'}
                  mono
                />
                <ProfileRow
                  icon={Wallet}
                  label={isBn ? 'অ্যাডভান্স ব্যালেন্স' : 'Advance Balance'}
                  value={formatBDT(Number(c.advance_balance || 0))}
                  mono
                />
              </div>
            </div>

            {/* Right: Running Account Statement */}
            <div className="xl:col-span-8 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold">
                    {isBn ? 'অ্যাকাউন্ট লেজার স্টেটমেন্ট (Running Balance)' : 'Account Ledger Statement'}
                  </h2>
                  <p className="text-[11px] opacity-55">
                    {isBn
                      ? 'ফাইনাল ইনভয়েস, রিটার্ন ও পেমেন্টের ধারাবাহিক হিসাব'
                      : 'Chronological statement of finalized invoices, returns & payments'}
                  </p>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold ss-num">
                  {ledgerStatement.length} {isBn ? 'এন্ট্রি' : 'entries'}
                </span>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                    <tr>
                      <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ' : 'Date'}</th>
                      <th className="py-3 px-3.5 font-bold">{isBn ? 'বিবরণ' : 'Particulars'}</th>
                      <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স' : 'Ref'}</th>
                      <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ডেবিট (+)' : 'Debit'}</th>
                      <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ক্রেডিট (-)' : 'Credit'}</th>
                      <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'ব্যালেন্স' : 'Balance'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-500/12">
                    {ledgerStatement.map((row) => {
                      const dt = row.date ? formatBDDateTime(row.date) : null;
                      return (
                        <tr
                          key={row.key}
                          className="even:bg-slate-500/[0.025] hover:bg-slate-500/5 transition-colors"
                        >
                          <td className="py-2.5 px-3.5 whitespace-nowrap ss-num">
                            {dt ? (
                              <>
                                <div className="font-semibold">{dt.date}</div>
                                <div className="text-[11px] opacity-55">{dt.time}</div>
                              </>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-2.5 px-3.5 font-medium">{row.particulars}</td>
                          <td className="py-2.5 px-3.5 whitespace-nowrap">
                            <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">
                              {row.ref}
                            </code>
                          </td>
                          <td className="py-2.5 px-3.5 text-right ss-num whitespace-nowrap">
                            {row.debit > 0 ? formatBDT(row.debit) : '—'}
                          </td>
                          <td className="py-2.5 px-3.5 text-right ss-num whitespace-nowrap text-emerald-600 font-semibold">
                            {row.credit > 0 ? formatBDT(row.credit) : '—'}
                          </td>
                          <td className="py-2.5 px-3.5 text-right ss-num whitespace-nowrap font-bold">
                            {formatBDT(row.balance)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Transactions */}
        {tab === 'tx' && (
          <div className="space-y-4">
            <DataTableToolbar
              search={txSearch}
              onSearchChange={(v) => {
                setTxSearch(v);
                txTable.setPage(1);
              }}
              pageSize={txTable.pageSize}
              onPageSizeChange={txTable.setPageSize}
              exportConfig={{
                filename: `${c.contact_id}-transactions`,
                title: `${c.name} — Transactions`,
                headers: ['Date & Time', 'Type', 'Status', 'Ref / Invoice', 'Payment Status', 'Total'],
                rows: filteredTx.map((t) => [
                  formatBDDateTime(t.transaction_date).full,
                  t.type.toUpperCase(),
                  t.status ?? '',
                  t.invoice_no || t.ref_no || '-',
                  t.payment_status,
                  t.final_total,
                ]),
              }}
            />

            <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                  <tr>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</th>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'ধরন' : 'Type'}</th>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স / চালান' : 'Ref / Invoice'}</th>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'অবস্থা' : 'Doc Status'}</th>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট অবস্থা' : 'Payment Status'}</th>
                    <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'মোট টাকা' : 'Total'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {filteredTx.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center opacity-55">
                        {isBn ? 'কোনো লেনদেন পাওয়া যায়নি।' : 'No transactions found.'}
                      </td>
                    </tr>
                  ) : (
                    pagedTx.map((t) => {
                      const dt = formatBDDateTime(t.transaction_date);
                      const refLabel = t.invoice_no || t.ref_no || '—';
                      return (
                        <tr
                          key={t.id}
                          className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                        >
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <div className="font-semibold ss-num">{dt.date}</div>
                            <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[10px] font-bold uppercase">
                              {t.type.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            {t.type === 'sell' ? (
                              <button
                                type="button"
                                onClick={() => void handlePrintSale(t.id)}
                                style={{ color: 'var(--ss-accent)' }}
                                className="font-bold hover:underline ss-num cursor-pointer"
                              >
                                {refLabel}
                              </button>
                            ) : (
                              <span className="font-semibold ss-num">{refLabel}</span>
                            )}
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${docStatusBadge(
                                t.status
                              )}`}
                            >
                              {t.status || '—'}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${payStatusBadge(
                                t.payment_status
                              )}`}
                            >
                              {t.payment_status}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 text-right font-bold ss-num whitespace-nowrap">
                            {formatBDT(Number(t.final_total))}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <DataTablePagination
              total={filteredTx.length}
              page={txTable.page}
              pageSize={txTable.pageSize}
              onPageChange={txTable.setPage}
            />
          </div>
        )}

        {/* Tab 3: Payments */}
        {tab === 'payments' && (
          <div className="space-y-4">
            <DataTableToolbar
              search={paySearch}
              onSearchChange={(v) => {
                setPaySearch(v);
                payTable.setPage(1);
              }}
              pageSize={payTable.pageSize}
              onPageSizeChange={payTable.setPageSize}
              exportConfig={{
                filename: `${c.contact_id}-payments`,
                title: `${c.name} — Payments`,
                headers: ['Paid On', 'Ref No', 'Method', 'Note', 'Amount'],
                rows: filteredPayments.map((p) => [
                  formatBDDateTime(p.paid_on).full,
                  p.payment_ref_no ?? '-',
                  paymentMethodLabel(p.method),
                  p.note ?? '',
                  p.amount,
                ]),
              }}
            />

            <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
                  <tr>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'তারিখ ও সময়' : 'Paid On'}</th>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'রেফারেন্স' : 'Payment Ref'}</th>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'পেমেন্ট মাধ্যম' : 'Method'}</th>
                    <th className="py-3 px-3.5 font-bold">{isBn ? 'নোট' : 'Note'}</th>
                    <th className="py-3 px-3.5 font-bold text-right">{isBn ? 'পরিমাণ' : 'Amount'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {filteredPayments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center opacity-55">
                        {isBn ? 'এখনো কোনো পেমেন্ট রেকর্ড নেই।' : 'No payments recorded yet.'}
                      </td>
                    </tr>
                  ) : (
                    pagedPay.map((p) => {
                      const dt = formatBDDateTime(p.paid_on);
                      return (
                        <tr
                          key={p.id}
                          className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                        >
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <div className="font-semibold ss-num">{dt.date}</div>
                            <div className="text-[11px] opacity-55 ss-num">{dt.time}</div>
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <code className="px-2 py-0.5 rounded-md bg-slate-500/10 font-mono text-[11px]">
                              {p.payment_ref_no || `PAY-${p.id}`}
                            </code>
                          </td>
                          <td className="py-3 px-3.5 whitespace-nowrap">
                            <span className="inline-flex px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 text-[11px] font-semibold">
                              {paymentMethodLabel(p.method)}
                            </span>
                          </td>
                          <td className="py-3 px-3.5 opacity-80">{p.note || '—'}</td>
                          <td className="py-3 px-3.5 text-right font-bold ss-num text-emerald-600 whitespace-nowrap">
                            {formatBDT(Number(p.amount))}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
                {filteredPayments.length > 0 && (
                  <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
                    <tr>
                      <td colSpan={4} className="py-3 px-3.5 text-right opacity-75">
                        {isBn ? 'সর্বমোট পেমেন্ট:' : 'Total Payments:'}
                      </td>
                      <td className="py-3 px-3.5 text-right ss-num text-emerald-600">
                        {formatBDT(
                          filteredPayments.reduce((s, p) => s + Number(p.amount || 0), 0)
                        )}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            <DataTablePagination
              total={filteredPayments.length}
              page={payTable.page}
              pageSize={payTable.pageSize}
              onPageChange={payTable.setPage}
            />
          </div>
        )}
      </div>

      <ReceiptPrintModal
        open={Boolean(printDocs && printDocs.length > 0)}
        invoices={printDocs ?? []}
        initialMode="classic"
        onClose={() => setPrintDocs(null)}
      />
    </div>
  );
}

function ProfileRow({
  icon: Icon,
  label,
  value,
  mono = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5 py-1.5 border-b last:border-b-0 border-slate-500/10">
      <Icon className="w-3.5 h-3.5 opacity-50 shrink-0 mt-0.5" />
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wider opacity-55 font-semibold">{label}</div>
        <div className={`font-semibold break-words mt-0.5 ${mono ? 'ss-num' : ''}`}>{value}</div>
      </div>
    </div>
  );
}

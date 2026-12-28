import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { BookOpen, CreditCard, FileText } from 'lucide-react';
import { ApiError, apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { ReceiptPrintModal, type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';
import type { ContactRow } from './ContactsListPage';
import { ContactLedgerTab } from './view/ContactLedgerTab';
import { ContactPaymentsTab } from './view/ContactPaymentsTab';
import { ContactTransactionsTab } from './view/ContactTransactionsTab';
import { ContactDocumentsTab } from './view/ContactDocumentsTab';
import { ContactViewHeaderAndKpis } from './view/ContactViewHeaderAndKpis';
import {
  buildLedgerStatement,
  type ContactLedgerSummary,
  type ContactPayRow,
  type ContactTxRow,
} from './view/contactViewTypes';

export function ContactViewPage() {
  const { id: paramId } = useParams();
  const [searchParams] = useSearchParams();
  const id = searchParams.get('details') || paramId;
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const location = useLocation();

  const initialTab = (() => {
    const t = searchParams.get('tab');
    return t === 'tx' || t === 'payments' || t === 'documents' ? t : 'ledger';
  })();
  const [tab, setTab] = useState<'ledger' | 'tx' | 'payments' | 'documents'>(initialTab);
  const [txStatusFilter, setTxStatusFilter] = useState<'all' | 'final' | 'draft' | 'quotation'>('all');
  const [txSearch, setTxSearch] = useState('');
  const [paySearch, setPaySearch] = useState('');
  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);

  const txTable = useDataTableState(25);
  const payTable = useDataTableState(25);

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-contact-view', id],
    queryFn: () =>
      apiRequest<{
        contact: ContactRow;
        documents_count?: number;
        ledger_truncated?: boolean;
        ledger: ContactLedgerSummary;
        transactions: ContactTxRow[];
        payments: ContactPayRow[];
      }>(`/contacts/show?id=${id}`),
    enabled: Boolean(id),
  });

  const c = data?.contact;
  const isSupplier = c?.type === 'supplier';

  const selectTab = (next: 'ledger' | 'tx' | 'payments' | 'documents') => {
    setTab(next);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', next);
    navigate(`${location.pathname}?${nextParams.toString()}`, { replace: true });
  };

  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'ledger' || t === 'tx' || t === 'payments' || t === 'documents') {
      setTab(t);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!c) return;
    const expectedPath = `/contacts/${c.type === 'supplier' ? 'suppliers' : 'customers'}`;
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('details', String(c.id));
    const expectedSearch = `?${nextParams.toString()}`;
    if (location.pathname !== expectedPath || location.search !== expectedSearch) {
      navigate(`${expectedPath}${expectedSearch}`, { replace: true });
    }
  }, [c, location.pathname, location.search, navigate, searchParams]);

  const ledgerStatement = useMemo(() => {
    if (!data || !c) return [];
    return buildLedgerStatement(
      isBn,
      isSupplier,
      c.created_at || '',
      Number(data.ledger.opening_balance || 0),
      data.transactions,
      data.payments
    );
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
      return `${p.payment_ref_no ?? ''} ${p.method} ${p.note ?? ''}`.toLowerCase().includes(q);
    });
  }, [data?.payments, paySearch]);

  const handlePrintSale = async (txId: number) => {
    const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
      method: 'POST',
      body: JSON.stringify({ ids: [txId] }),
    });
    if (res.invoices?.length) setPrintDocs(res.invoices);
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-500/15 p-10 text-center text-xs opacity-60">
        {isBn ? 'কন্টাক্ট তথ্য লোড হচ্ছে...' : 'Loading contact profile...'}
      </div>
    );
  }

  if (isError) {
    const status = error instanceof ApiError ? error.status : undefined;
    const isAuthError = status === 401;
    const message =
      error instanceof Error
        ? error.message
        : isBn
          ? 'কন্টাক্ট তথ্য লোড করা যায়নি।'
          : 'Failed to load contact profile.';
    return (
      <div className="bg-white rounded-2xl border border-rose-500/20 p-10 text-center space-y-3">
        <div className="text-xs text-rose-600 font-semibold">
          {isAuthError
            ? isBn
              ? 'সেশন শেষ হয়ে গেছে (401 Unauthorized)। অনুগ্রহ করে পুনরায় লগইন করুন।'
              : 'Session expired (401 Unauthorized). Please sign in again.'
            : `${status ? `(${status}) ` : ''}${message}`}
        </div>
        <div className="flex items-center justify-center gap-2">
          {isAuthError ? (
            <button
              type="button"
              onClick={() => navigate('/login', { replace: true })}
              className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
            >
              {isBn ? 'লগইন পেজে যান' : 'Go to Login'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void refetch()}
              className="px-4 py-1.5 rounded-lg border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
            >
              {isBn ? 'আবার চেষ্টা করুন' : 'Retry'}
            </button>
          )}
        </div>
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

  const fullAddress =
    [c.address_line_1, c.address_line_2, c.city, c.state, c.country, c.zip_code].filter(Boolean).join(', ') || '—';

  return (
    <div className="space-y-4">
      <ContactViewHeaderAndKpis
        isBn={isBn}
        contact={c}
        isSupplier={isSupplier}
        ledger={data.ledger}
        onBack={() => navigate(isSupplier ? '/contacts/suppliers' : '/contacts/customers')}
      />

      {data.ledger_truncated && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
          {isBn
            ? 'সতর্কতা: এই কন্টাক্টের ২০০টির বেশি লেনদেন বা পেমেন্ট রয়েছে। উপরের KPI কার্ডে সম্পূর্ণ হিসাব দেখানো হচ্ছে, তবে নিচের খতিয়ান/তালিকায় সর্বশেষ ২০০টি এন্ট্রি দেখানো হয়েছে।'
            : 'Note: This contact has more than 200 transactions or payments. KPI totals reflect full history, while the ledger/tables below show the latest 200 entries.'}
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="no-print flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-500/12">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/15 text-xs font-semibold">
            <button
              type="button"
              onClick={() => selectTab('ledger')}
              style={tab === 'ledger' ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' } : undefined}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'ledger' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{isBn ? 'খতিয়ান (Ledger)' : 'Ledger'}</span>
            </button>

            <button
              type="button"
              onClick={() => selectTab('tx')}
              style={tab === 'tx' ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' } : undefined}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'tx' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isBn ? 'লেনদেন (Transactions)' : 'Transactions'}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ss-num ${tab === 'tx' ? 'bg-black/15' : 'bg-slate-500/15'}`}>
                {data.transactions.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => selectTab('payments')}
              style={tab === 'payments' ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' } : undefined}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'payments' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>{isBn ? 'পেমেন্ট (Payments)' : 'Payments'}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ss-num ${tab === 'payments' ? 'bg-black/15' : 'bg-slate-500/15'}`}>
                {data.payments.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => selectTab('documents')}
              style={tab === 'documents' ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' } : undefined}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg transition-all cursor-pointer ${
                tab === 'documents' ? 'shadow-2xs' : 'opacity-75 hover:opacity-100'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isBn ? 'ডকুমেন্ট ও নোট' : 'Documents & Note'}</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] ss-num ${tab === 'documents' ? 'bg-black/15' : 'bg-slate-500/15'}`}>
                {data.documents_count ?? 0}
              </span>
            </button>
          </div>

          {tab === 'tx' && (
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/6 border border-slate-500/12 text-xs">
              {([
                ['all', isBn ? 'সব' : 'All'],
                ['final', isBn ? 'ফাইনাল' : 'Final'],
                ['draft', isBn ? 'ড্রাফট' : 'Draft'],
                ['quotation', isBn ? 'কোটেশন' : 'Quotation'],
              ] as const).map(([k, lbl]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => { setTxStatusFilter(k); txTable.setPage(1); }}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-colors cursor-pointer ${
                    txStatusFilter === k ? 'bg-white shadow-2xs border border-slate-500/15' : 'opacity-65 hover:opacity-100'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          )}
        </div>

        {tab === 'ledger' && (
          <ContactLedgerTab isBn={isBn} contact={c} fullAddress={fullAddress} ledgerStatement={ledgerStatement} />
        )}

        {tab === 'tx' && (
          <ContactTransactionsTab
            isBn={isBn}
            contactId={c.contact_id}
            contactName={c.name}
            txSearch={txSearch}
            onTxSearchChange={(v) => { setTxSearch(v); txTable.setPage(1); }}
            filteredTx={filteredTx}
            pagedTx={txTable.paginateRows(filteredTx)}
            page={txTable.page}
            pageSize={txTable.pageSize}
            onPageChange={txTable.setPage}
            onPageSizeChange={txTable.setPageSize}
            onPrintSale={handlePrintSale}
          />
        )}

        {tab === 'payments' && (
          <ContactPaymentsTab
            isBn={isBn}
            contactId={c.contact_id}
            contactName={c.name}
            paySearch={paySearch}
            onPaySearchChange={(v) => { setPaySearch(v); payTable.setPage(1); }}
            filteredPayments={filteredPayments}
            pagedPay={payTable.paginateRows(filteredPayments)}
            page={payTable.page}
            pageSize={payTable.pageSize}
            onPageChange={payTable.setPage}
            onPageSizeChange={payTable.setPageSize}
          />
        )}

        {tab === 'documents' && (
          <ContactDocumentsTab
            isBn={isBn}
            contactId={c.id}
            permPrefix={c.type === 'supplier' ? 'supplier' : c.type === 'both' ? 'both' : 'customer'}
          />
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

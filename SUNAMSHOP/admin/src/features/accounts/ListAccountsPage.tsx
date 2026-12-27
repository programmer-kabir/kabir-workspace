import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeftRight,
  Banknote,
  Edit3,
  Landmark,
  Loader2,
  Lock,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { Can } from '../../lib/permissions';
import { Modal } from '../../components/ui/Modal';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';

interface AccountTypeRow {
  id: number;
  name: string;
  parent_account_type_id: number | null;
  parent_name: string | null;
  accounts_count: number;
}

interface AccountDetailKV {
  label: string;
  value: string;
}

interface PaymentAccountRow {
  id: number;
  name: string;
  account_number: string | null;
  account_type_id: number | null;
  account_type_name: string | null;
  parent_account_type_name: string | null;
  opening_balance: number;
  balance: number;
  account_details: AccountDetailKV[];
  note: string | null;
  is_closed: number;
  created_by_name: string | null;
}

const makeSixDetailRows = (existing?: AccountDetailKV[]): AccountDetailKV[] =>
  Array.from({ length: 6 }, (_, i) => ({
    label: existing?.[i]?.label ?? '',
    value: existing?.[i]?.value ?? '',
  }));

export function ListAccountsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const { toast, clear, success, error: showErr } = useLuxuryToast();

  const [tab, setTab] = useState<'accounts' | 'types'>('accounts');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'closed'>('all');

  // Account Modal
  const [accOpen, setAccOpen] = useState(false);
  const [editingAcc, setEditingAcc] = useState<PaymentAccountRow | null>(null);
  const [accName, setAccName] = useState('');
  const [accNum, setAccNum] = useState('');
  const [accTypeId, setAccTypeId] = useState('');
  const [accOpening, setAccOpening] = useState('0');
  const [accNote, setAccNote] = useState('');
  const [accDetails, setAccDetails] = useState<AccountDetailKV[]>(() => makeSixDetailRows());
  const [savingAcc, setSavingAcc] = useState(false);

  // Deposit Modal
  const [depOpen, setDepOpen] = useState(false);
  const [depToId, setDepToId] = useState('');
  const [depFromId, setDepFromId] = useState('');
  const [depAmount, setDepAmount] = useState('');
  const [depDate, setDepDate] = useState('');
  const [depNote, setDepNote] = useState('');
  const [savingDep, setSavingDep] = useState(false);

  // Transfer Modal
  const [trOpen, setTrOpen] = useState(false);
  const [trFromId, setTrFromId] = useState('');
  const [trToId, setTrToId] = useState('');
  const [trAmount, setTrAmount] = useState('');
  const [trDate, setTrDate] = useState('');
  const [trNote, setTrNote] = useState('');
  const [savingTr, setSavingTr] = useState(false);

  // Account Type Modal
  const [typeOpen, setTypeOpen] = useState(false);
  const [editingType, setEditingType] = useState<AccountTypeRow | null>(null);
  const [typeName, setTypeName] = useState('');
  const [typeParentId, setTypeParentId] = useState('');
  const [savingType, setSavingType] = useState(false);

  const { data: accRes, isLoading: loadingAcc } = useQuery({
    queryKey: ['admin-payment-accounts', statusFilter],
    queryFn: () =>
      apiRequest<{ accounts: PaymentAccountRow[] }>(
        `/account/accounts${statusFilter !== 'all' ? `?status=${statusFilter}` : ''}`
      ),
  });
  const { data: typeRes, isLoading: loadingTypes } = useQuery({
    queryKey: ['admin-account-types'],
    queryFn: () => apiRequest<{ account_types: AccountTypeRow[] }>('/account/types'),
  });

  const accounts = accRes?.accounts ?? [];
  const types = typeRes?.account_types ?? [];
  const activeAccounts = accounts.filter((a) => a.is_closed === 0);
  const totalBalance = accounts.reduce((s, a) => s + Number(a.balance || 0), 0);

  const invalidateAll = () => {
    void qc.invalidateQueries({ queryKey: ['admin-payment-accounts'] });
    void qc.invalidateQueries({ queryKey: ['admin-payment-accounts-active'] });
    void qc.invalidateQueries({ queryKey: ['admin-account-types'] });
  };

  const openCreateAccount = () => {
    setEditingAcc(null);
    setAccName('');
    setAccNum('');
    setAccTypeId('');
    setAccOpening('0');
    setAccNote('');
    setAccDetails(makeSixDetailRows());
    setAccOpen(true);
  };

  const openEditAccount = (row: PaymentAccountRow) => {
    setEditingAcc(row);
    setAccName(row.name);
    setAccNum(row.account_number ?? '');
    setAccTypeId(row.account_type_id ? String(row.account_type_id) : '');
    setAccOpening(String(row.opening_balance ?? 0));
    setAccNote(row.note ?? '');
    setAccDetails(makeSixDetailRows(row.account_details));
    setAccOpen(true);
  };

  const handleSaveAccount = async (e: FormEvent) => {
    e.preventDefault();
    setSavingAcc(true);
    try {
      const payload = {
        name: accName.trim(),
        account_number: accNum.trim(),
        account_type_id: accTypeId ? Number(accTypeId) : null,
        opening_balance: editingAcc ? undefined : Number(accOpening || 0),
        account_details: accDetails,
        note: accNote.trim(),
      };
      await apiRequest(editingAcc ? `/account/accounts?id=${editingAcc.id}` : '/account/accounts', {
        method: editingAcc ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      });
      setAccOpen(false);
      invalidateAll();
      success(isBn ? 'অ্যাকাউন্ট সংরক্ষিত হয়েছে' : 'Account saved');
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Failed to save account.');
    } finally {
      setSavingAcc(false);
    }
  };

  const handleToggleClosed = async (row: PaymentAccountRow) => {
    try {
      await apiRequest(`/account/accounts?id=${row.id}`, {
        method: 'PUT',
        body: JSON.stringify({ toggle_closed: 1, is_closed: row.is_closed === 1 ? 0 : 1 }),
      });
      invalidateAll();
      success(row.is_closed === 1 ? (isBn ? 'অ্যাকাউন্ট পুনরায় চালু হয়েছে' : 'Account reopened') : isBn ? 'অ্যাকাউন্ট বন্ধ করা হয়েছে' : 'Account closed');
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Failed.');
    }
  };

  const handleDeleteAccount = async (row: PaymentAccountRow) => {
    if (!window.confirm(isBn ? `"${row.name}" ডিলিট করবেন?` : `Delete "${row.name}"?`)) return;
    try {
      await apiRequest(`/account/accounts?id=${row.id}`, { method: 'DELETE' });
      invalidateAll();
      success(isBn ? 'অ্যাকাউন্ট ডিলিট হয়েছে' : 'Account deleted');
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  const handleDeposit = async (e: FormEvent) => {
    e.preventDefault();
    setSavingDep(true);
    try {
      await apiRequest('/account/accounts', {
        method: 'POST',
        body: JSON.stringify({
          action: 'deposit',
          account_id: Number(depToId),
          from_account_id: depFromId ? Number(depFromId) : 0,
          amount: Number(depAmount || 0),
          operation_date: depDate,
          note: depNote.trim(),
        }),
      });
      setDepOpen(false);
      setDepAmount('');
      setDepNote('');
      setDepFromId('');
      invalidateAll();
      success(isBn ? 'ডিপোজিট সফল হয়েছে' : 'Deposit recorded');
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Deposit failed.');
    } finally {
      setSavingDep(false);
    }
  };

  const handleTransfer = async (e: FormEvent) => {
    e.preventDefault();
    setSavingTr(true);
    try {
      await apiRequest('/account/accounts', {
        method: 'POST',
        body: JSON.stringify({
          action: 'transfer',
          from_account_id: Number(trFromId),
          to_account_id: Number(trToId),
          amount: Number(trAmount || 0),
          operation_date: trDate,
          note: trNote.trim(),
        }),
      });
      setTrOpen(false);
      setTrAmount('');
      setTrNote('');
      invalidateAll();
      success(isBn ? 'ফান্ড ট্রান্সফার সম্পন্ন হয়েছে' : 'Fund transfer completed');
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Transfer failed.');
    } finally {
      setSavingTr(false);
    }
  };

  const handleSaveType = async (e: FormEvent) => {
    e.preventDefault();
    setSavingType(true);
    try {
      await apiRequest(editingType ? `/account/types?id=${editingType.id}` : '/account/types', {
        method: editingType ? 'PUT' : 'POST',
        body: JSON.stringify({
          name: typeName.trim(),
          parent_account_type_id: typeParentId ? Number(typeParentId) : null,
        }),
      });
      setTypeOpen(false);
      invalidateAll();
      success(isBn ? 'অ্যাকাউন্ট টাইপ সংরক্ষিত' : 'Account type saved');
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSavingType(false);
    }
  };

  const handleDeleteType = async (row: AccountTypeRow) => {
    if (!window.confirm(isBn ? `"${row.name}" ডিলিট করবেন?` : `Delete "${row.name}"?`)) return;
    try {
      await apiRequest(`/account/types?id=${row.id}`, { method: 'DELETE' });
      invalidateAll();
      success(isBn ? 'অ্যাকাউন্ট টাইপ ডিলিট হয়েছে' : 'Account type deleted');
    } catch (err) {
      showErr(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">{isBn ? 'পেমেন্ট অ্যাকাউন্টস (List Accounts)' : 'Payment Accounts'}</h1>
            <p className="text-xs opacity-60">
              {isBn ? 'নগদ, ব্যাংক, বিকাশ, নগদ অ্যাকাউন্ট ও ডিপোজিট/ট্রান্সফার ব্যবস্থাপনা' : 'Manage cash, bank, mobile accounts, deposits & transfers'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Link to="/account/cash-flow" className="px-3 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold">
            {isBn ? 'ক্যাশ ফ্লো' : 'Cash Flow'}
          </Link>
          <Can permission="account.manage">
            <button
              type="button"
              onClick={() => {
                setTrFromId(activeAccounts[0] ? String(activeAccounts[0].id) : '');
                setTrToId(activeAccounts[1] ? String(activeAccounts[1].id) : '');
                setTrOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500/12 text-sky-700 hover:bg-sky-500/20 font-bold cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{isBn ? 'ট্রান্সফার' : 'Fund Transfer'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (tab === 'accounts') {
                  openCreateAccount();
                } else {
                  setEditingType(null);
                  setTypeName('');
                  setTypeParentId('');
                  setTypeOpen(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tab === 'accounts' ? (isBn ? 'নতুন অ্যাকাউন্ট' : 'Add Account') : isBn ? 'নতুন টাইপ' : 'Add Type'}</span>
            </button>
          </Can>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-emerald-500/20 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold opacity-65">{isBn ? 'মোট ব্যালেন্স' : 'Total Balance'}</div>
          <div className="text-xl font-bold text-emerald-700 ss-num mt-0.5">{formatBDT(totalBalance)}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold opacity-65">{isBn ? 'সক্রিয় অ্যাকাউন্ট' : 'Active Accounts'}</div>
          <div className="text-xl font-bold ss-num mt-0.5">{activeAccounts.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs">
          <div className="text-[11px] font-semibold opacity-65">{isBn ? 'অ্যাকাউন্ট টাইপ' : 'Account Types'}</div>
          <div className="text-xl font-bold ss-num mt-0.5">{types.length}</div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => setTab('accounts')}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${tab === 'accounts' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'}`}
            >
              {isBn ? 'অ্যাকাউন্টসমূহ' : 'Accounts'}
            </button>
            <button
              type="button"
              onClick={() => setTab('types')}
              className={`px-3.5 py-1.5 rounded-lg cursor-pointer ${tab === 'types' ? 'bg-white shadow-xs text-slate-900' : 'text-slate-600'}`}
            >
              {isBn ? 'অ্যাকাউন্ট টাইপ' : 'Account Types'}
            </button>
          </div>
          {tab === 'accounts' && (
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'closed')}
              className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs bg-white"
            >
              <option value="all">{isBn ? 'সব অবস্থা' : 'All Status'}</option>
              <option value="active">{isBn ? 'সক্রিয়' : 'Active'}</option>
              <option value="closed">{isBn ? 'বন্ধ (Closed)' : 'Closed'}</option>
            </select>
          )}
        </div>

        {tab === 'accounts' ? (
          <div className="overflow-x-auto rounded-xl border border-slate-500/15 text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase whitespace-nowrap">
                <tr>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'নাম' : 'Name'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'টাইপ' : 'Account Type'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'নম্বর' : 'Account Number'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'বিবরণ / নোট' : 'Details / Note'}</th>
                  <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'ব্যালেন্স' : 'Balance'}</th>
                  <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {loadingAcc ? (
                  <tr><td colSpan={6} className="py-8 text-center opacity-55"><Loader2 className="w-4 h-4 animate-spin inline mr-2" />Loading...</td></tr>
                ) : accounts.length === 0 ? (
                  <tr><td colSpan={6} className="py-10 text-center opacity-55">{isBn ? 'কোনো পেমেন্ট অ্যাকাউন্ট পাওয়া যায়নি।' : 'No payment accounts yet.'}</td></tr>
                ) : (
                  accounts.map((a) => (
                    <tr key={a.id} className={a.is_closed ? 'opacity-60 bg-slate-50' : 'hover:bg-slate-500/[0.03]'}>
                      <td className="py-3 px-3 font-bold">
                        {a.name}
                        {a.is_closed === 1 && <span className="ml-2 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[10px]">Closed</span>}
                      </td>
                      <td className="py-3 px-3">
                        {a.parent_account_type_name ? `${a.parent_account_type_name} › ` : ''}
                        {a.account_type_name || '—'}
                      </td>
                      <td className="py-3 px-3 ss-num">{a.account_number || '—'}</td>
                      <td className="py-3 px-3 max-w-[260px]">
                        {a.account_details?.length > 0 && (
                          <div className="text-[10.5px] opacity-75 space-y-0.5">
                            {a.account_details.slice(0, 3).map((kv, i) => (
                              <div key={i}><strong>{kv.label}:</strong> {kv.value}</div>
                            ))}
                          </div>
                        )}
                        {a.note && <div className="text-[10.5px] opacity-60 truncate">{a.note}</div>}
                      </td>
                      <td className={`py-3 px-3 text-right font-bold ss-num ${a.balance < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                        {formatBDT(a.balance)}
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/account/cash-flow?account_id=${a.id}`}
                            className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold"
                          >
                            {isBn ? 'বই' : 'Book'}
                          </Link>
                          <Can permission="account.manage">
                            {a.is_closed === 0 && (
                              <button
                                type="button"
                                onClick={() => { setDepToId(String(a.id)); setDepFromId(''); setDepOpen(true); }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 font-semibold cursor-pointer"
                              >
                                <Banknote className="w-3 h-3" />
                                <span>{isBn ? 'জমা' : 'Deposit'}</span>
                              </button>
                            )}
                            <button type="button" onClick={() => openEditAccount(a)} className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer" title="Edit">
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => void handleToggleClosed(a)} className="p-1.5 rounded-lg bg-amber-50 text-amber-700 hover:bg-amber-100 cursor-pointer" title={a.is_closed ? 'Reopen' : 'Close'}>
                              {a.is_closed ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            </button>
                            <button type="button" onClick={() => void handleDeleteAccount(a)} className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer" title="Delete">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </Can>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-500/15 text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase">
                <tr>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'নাম' : 'Name'}</th>
                  <th className="py-2.5 px-3 font-bold">{isBn ? 'প্রধান টাইপ' : 'Parent Type'}</th>
                  <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'অ্যাকাউন্ট সংখ্যা' : 'Accounts'}</th>
                  <th className="py-2.5 px-3 font-bold text-right">{isBn ? 'অ্যাকশন' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-500/12">
                {loadingTypes ? (
                  <tr><td colSpan={4} className="py-8 text-center opacity-55">Loading...</td></tr>
                ) : types.length === 0 ? (
                  <tr><td colSpan={4} className="py-10 text-center opacity-55">{isBn ? 'কোনো অ্যাকাউন্ট টাইপ নেই।' : 'No account types yet.'}</td></tr>
                ) : (
                  types.map((tp) => (
                    <tr key={tp.id}>
                      <td className="py-3 px-3 font-semibold">{tp.parent_name ? `↳ ${tp.name}` : tp.name}</td>
                      <td className="py-3 px-3 opacity-75">{tp.parent_name || '—'}</td>
                      <td className="py-3 px-3 text-right ss-num">{tp.accounts_count}</td>
                      <td className="py-3 px-3 text-right">
                        <Can permission="account.manage">
                          <div className="inline-flex gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingType(tp);
                                setTypeName(tp.name);
                                setTypeParentId(tp.parent_account_type_id ? String(tp.parent_account_type_id) : '');
                                setTypeOpen(true);
                              }}
                              className="p-1.5 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDeleteType(tp)}
                              className="p-1.5 rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </Can>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Account Modal */}
      <Modal open={accOpen} title={editingAcc ? (isBn ? 'অ্যাকাউন্ট এডিট' : 'Edit Account') : isBn ? 'নতুন অ্যাকাউন্ট' : 'Add Account'} onClose={() => setAccOpen(false)} maxWidth="max-w-2xl">
        <form onSubmit={(e) => void handleSaveAccount(e)} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">{isBn ? 'অ্যাকাউন্টের নাম *' : 'Name *'}</label>
              <input required value={accName} onChange={(e) => setAccName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
            </div>
            <div>
              <label className="block font-semibold mb-1">{isBn ? 'অ্যাকাউন্ট নম্বর' : 'Account Number'}</label>
              <input value={accNum} onChange={(e) => setAccNum(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl ss-num" />
            </div>
            <div>
              <label className="block font-semibold mb-1">{isBn ? 'অ্যাকাউন্ট টাইপ' : 'Account Type'}</label>
              <select value={accTypeId} onChange={(e) => setAccTypeId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
                <option value="">{isBn ? '— নির্বাচন করুন —' : '— Select —'}</option>
                {types.map((tp) => (
                  <option key={tp.id} value={String(tp.id)}>
                    {tp.parent_name ? `${tp.parent_name} › ${tp.name}` : tp.name}
                  </option>
                ))}
              </select>
            </div>
            {!editingAcc && (
              <div>
                <label className="block font-semibold mb-1">{isBn ? 'ওপেনিং ব্যালেন্স' : 'Opening Balance'}</label>
                <input type="number" step="0.01" value={accOpening} onChange={(e) => setAccOpening(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl ss-num" />
              </div>
            )}
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="font-bold">{isBn ? 'অতিরিক্ত বিবরণ (৬টি Label / Value রো)' : 'Account Details (6 Label / Value rows)'}</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {accDetails.map((kv, i) => (
                <div key={i} className="flex gap-1.5">
                  <input
                    placeholder={`Label ${i + 1}`}
                    value={kv.label}
                    onChange={(e) => setAccDetails((p) => p.map((r, idx) => (idx === i ? { ...r, label: e.target.value } : r)))}
                    className="w-1/2 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                  <input
                    placeholder={`Value ${i + 1}`}
                    value={kv.value}
                    onChange={(e) => setAccDetails((p) => p.map((r, idx) => (idx === i ? { ...r, value: e.target.value } : r)))}
                    className="w-1/2 px-2.5 py-1.5 border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">{isBn ? 'নোট' : 'Note'}</label>
            <textarea rows={2} value={accNote} onChange={(e) => setAccNote(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAccOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 cursor-pointer">{isBn ? 'বাতিল' : 'Cancel'}</button>
            <button type="submit" disabled={savingAcc} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold disabled:opacity-50 cursor-pointer">
              {savingAcc ? '...' : isBn ? 'সেভ করুন' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Deposit Modal */}
      <Modal open={depOpen} title={isBn ? 'অ্যাকাউন্টে জমা (Deposit)' : 'Deposit to Account'} onClose={() => setDepOpen(false)} maxWidth="max-w-md">
        <form onSubmit={(e) => void handleDeposit(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'জমার অ্যাকাউন্ট *' : 'Deposit To *'}</label>
            <select required value={depToId} onChange={(e) => setDepToId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
              <option value="">—</option>
              {activeAccounts.map((a) => <option key={a.id} value={String(a.id)}>{a.name} ({formatBDT(a.balance)})</option>)}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'যেখান থেকে (ঐচ্ছিক)' : 'Deposit From (Optional)'}</label>
            <select value={depFromId} onChange={(e) => setDepFromId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
              <option value="">{isBn ? '— বাহ্যিক / সরাসরি জমা —' : '— External / Direct —'}</option>
              {activeAccounts.filter((a) => String(a.id) !== depToId).map((a) => <option key={a.id} value={String(a.id)}>{a.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'পরিমাণ *' : 'Amount *'}</label>
            <input type="number" step="0.01" min="0.01" required value={depAmount} onChange={(e) => setDepAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl ss-num" />
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</label>
            <input type="datetime-local" value={depDate} onChange={(e) => setDepDate(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'নোট' : 'Note'}</label>
            <input value={depNote} onChange={(e) => setDepNote(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setDepOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 cursor-pointer">{isBn ? 'বাতিল' : 'Cancel'}</button>
            <button type="submit" disabled={savingDep} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">{savingDep ? '...' : isBn ? 'জমা করুন' : 'Deposit'}</button>
          </div>
        </form>
      </Modal>

      {/* Fund Transfer Modal */}
      <Modal open={trOpen} title={isBn ? 'ফান্ড ট্রান্সফার' : 'Fund Transfer'} onClose={() => setTrOpen(false)} maxWidth="max-w-md">
        <form onSubmit={(e) => void handleTransfer(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'যেখান থেকে (From) *' : 'Transfer From *'}</label>
            <select required value={trFromId} onChange={(e) => setTrFromId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
              <option value="">—</option>
              {activeAccounts.map((a) => <option key={a.id} value={String(a.id)}>{a.name} ({formatBDT(a.balance)})</option>)}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'যেখানে যাবে (To) *' : 'Transfer To *'}</label>
            <select required value={trToId} onChange={(e) => setTrToId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
              <option value="">—</option>
              {activeAccounts.filter((a) => String(a.id) !== trFromId).map((a) => <option key={a.id} value={String(a.id)}>{a.name} ({formatBDT(a.balance)})</option>)}
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'পরিমাণ *' : 'Amount *'}</label>
            <input type="number" step="0.01" min="0.01" required value={trAmount} onChange={(e) => setTrAmount(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl ss-num" />
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'তারিখ ও সময়' : 'Date & Time'}</label>
            <input type="datetime-local" value={trDate} onChange={(e) => setTrDate(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'নোট' : 'Note'}</label>
            <input value={trNote} onChange={(e) => setTrNote(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTrOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 cursor-pointer">{isBn ? 'বাতিল' : 'Cancel'}</button>
            <button type="submit" disabled={savingTr} className="px-4 py-2 rounded-xl bg-sky-600 text-white font-bold cursor-pointer">{savingTr ? '...' : isBn ? 'ট্রান্সফার করুন' : 'Transfer'}</button>
          </div>
        </form>
      </Modal>

      {/* Account Type Modal */}
      <Modal open={typeOpen} title={editingType ? (isBn ? 'টাইপ এডিট' : 'Edit Account Type') : isBn ? 'নতুন অ্যাকাউন্ট টাইপ' : 'Add Account Type'} onClose={() => setTypeOpen(false)} maxWidth="max-w-md">
        <form onSubmit={(e) => void handleSaveType(e)} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'নাম *' : 'Name *'}</label>
            <input required value={typeName} onChange={(e) => setTypeName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl" />
          </div>
          <div>
            <label className="block font-semibold mb-1">{isBn ? 'প্রধান টাইপ (ঐচ্ছিক)' : 'Parent Type (Optional)'}</label>
            <select value={typeParentId} onChange={(e) => setTypeParentId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white">
              <option value="">{isBn ? '— প্রধান টাইপ —' : '— Root Type —'}</option>
              {types.filter((t) => !t.parent_account_type_id && t.id !== editingType?.id).map((t) => (
                <option key={t.id} value={String(t.id)}>{t.name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setTypeOpen(false)} className="px-4 py-2 rounded-xl border border-slate-300 cursor-pointer">{isBn ? 'বাতিল' : 'Cancel'}</button>
            <button type="submit" disabled={savingType} className="px-4 py-2 rounded-xl bg-indigo-600 text-white font-bold cursor-pointer">{savingType ? '...' : isBn ? 'সেভ করুন' : 'Save'}</button>
          </div>
        </form>
      </Modal>

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}

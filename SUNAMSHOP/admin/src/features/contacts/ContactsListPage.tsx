import React, { useEffect, useMemo, useState } from 'react';
import { BD_ALL_DISTRICTS, BD_DIVISIONS, BD_DIVISIONS_DISTRICTS } from '../../lib/bd-locations';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  DollarSign,
  Eye,
  Filter,
  Loader2,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import { API_ORIGIN, apiRequest } from '../../lib/api';
import { formatBDT } from '../../lib/formatters';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';

export interface ContactRow {
  id: number;
  type: 'supplier' | 'customer' | 'both';
  contact_id: string;
  supplier_business_name: string | null;
  prefix: string | null;
  first_name: string;
  middle_name: string | null;
  last_name: string | null;
  name: string;
  email: string | null;
  mobile: string | null;
  tax_number: string | null;
  pay_term_number: number | null;
  pay_term_type: string | null;
  credit_limit: string | null;
  opening_balance: string;
  advance_balance: string;
  customer_group_id: number | null;
  customer_group_name: string | null;
  address_line_1: string | null;
  address_line_2: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  zip_code: string | null;
  custom_fields_json: Record<string, string>;
  purchase_due: number;
  sell_due: number;
  total_purchase_return: number;
  total_sell_return: number;
  is_default: number;
  created_at: string;
}

export function ContactsListPage({ defaultType }: { defaultType?: 'customer' | 'supplier' } = {}) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get('type');
  const contactType =
    typeParam === 'supplier' ? 'supplier' : typeParam === 'customer' ? 'customer' : (defaultType ?? 'customer');
  const isSupplier = contactType === 'supplier';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [groupFilter, setGroupFilter] = useState('');
  const [dueFilter, setDueFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContactRow | null>(null);
  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const { toast, clear, success: showToastSuccess } = useLuxuryToast();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [smsMsg, setSmsMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [form, setForm] = useState({
    first_name: '',
    mobile: '',
    supplier_business_name: '',
    email: '',
    tax_number: '',
    opening_balance: '0',
    credit_limit: '',
    contact_id: '',
    customer_group_id: '',
    pay_term_number: '',
    pay_term_type: 'days',
    address_line_1: '',
    address_line_2: '',
    city: '',
    state: '',
    country: 'Bangladesh',
    zip_code: '',
  });
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-contacts', contactType, search, groupFilter],
    queryFn: () =>
      apiRequest<{
        contacts: ContactRow[];
        customer_groups: { id: number; name: string }[];
      }>(
        `/contacts/list?type=${contactType}&search=${encodeURIComponent(search)}&group_id=${groupFilter}`
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) =>
      apiRequest(`/contacts/delete?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Delete failed.'),
  });

  const contacts = useMemo(() => {
    const list = data?.contacts ?? [];
    if (!dueFilter) return list;
    return list.filter((c) => {
      const due = isSupplier ? Number(c.purchase_due || 0) : Number(c.sell_due || 0);
      return dueFilter === 'has_due' ? due > 0.009 : due <= 0.009;
    });
  }, [data?.contacts, dueFilter, isSupplier]);

  const summary = useMemo(() => {
    const count = contacts.length;
    const dueCount = contacts.filter((c) => (isSupplier ? c.purchase_due : c.sell_due) > 0.009).length;
    const totalDue = contacts.reduce(
      (s, c) => s + Number(isSupplier ? c.purchase_due : c.sell_due || 0),
      0
    );
    const totalAdvance = contacts.reduce((s, c) => s + Number(c.advance_balance || 0), 0);
    const totalOpening = contacts.reduce((s, c) => s + Number(c.opening_balance || 0), 0);
    return { count, dueCount, totalDue, totalAdvance, totalOpening };
  }, [contacts, isSupplier]);

  const activeFilterCount = [groupFilter, dueFilter].filter(Boolean).length;
  const pagedContacts = paginateRows(contacts);

  const openCreate = () => {
    setEditing(null);
    setShowMoreInfo(false);
    setErrorMsg(null);
    setForm({
      first_name: '',
      mobile: '',
      supplier_business_name: '',
      email: '',
      tax_number: '',
      opening_balance: '0',
      credit_limit: '',
      contact_id: '',
      customer_group_id: '',
      pay_term_number: '',
      pay_term_type: 'days',
      address_line_1: '',
      address_line_2: '',
      city: '',
      state: '',
      country: 'Bangladesh',
      zip_code: '',
    });
    setCustomFields({});
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (c: ContactRow) => {
    setEditing(c);
    setImageFile(null);
    setShowMoreInfo(true);
    setErrorMsg(null);
    setForm({
      first_name: c.first_name ?? c.name ?? '',
      mobile: c.mobile ?? '',
      supplier_business_name: c.supplier_business_name ?? '',
      email: c.email ?? '',
      tax_number: c.tax_number ?? '',
      opening_balance: String(c.opening_balance ?? '0'),
      credit_limit: c.credit_limit ?? '',
      contact_id: c.contact_id ?? '',
      customer_group_id: c.customer_group_id ? String(c.customer_group_id) : '',
      pay_term_number: c.pay_term_number ? String(c.pay_term_number) : '',
      pay_term_type: c.pay_term_type ?? 'days',
      address_line_1: c.address_line_1 ?? '',
      address_line_2: c.address_line_2 ?? '',
      city: c.city ?? '',
      state: c.state ?? '',
      country: c.country ?? 'Bangladesh',
      zip_code: c.zip_code ?? '',
    });
    setCustomFields(c.custom_fields_json ?? {});
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payloadObj = {
        type: contactType,
        ...form,
        custom_fields: customFields,
      };
      if (imageFile) {
        const fd = new FormData();
        fd.append('payload', JSON.stringify(payloadObj));
        fd.append('image', imageFile);
        await apiRequest(editing ? `/contacts/update?id=${editing.id}` : '/contacts/create', {
          method: 'POST',
          body: fd,
        });
      } else {
        await apiRequest(editing ? `/contacts/update?id=${editing.id}` : '/contacts/create', {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify(payloadObj),
        });
      }
      setImageFile(null);
      showToastSuccess(
        editing
          ? isBn ? 'তথ্য সফলভাবে আপডেট হয়েছে!' : 'Contact updated successfully!'
          : isBn ? 'সফলভাবে যোগ করা হয়েছে!' : 'Contact added successfully!'
      );
      setModalOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save contact.');
    } finally {
      setSaving(false);
    }
  };

  const handleSendSms = async (e: React.FormEvent) => {
    e.preventDefault();
    setSmsMsg(null);
    try {
      const res = await apiRequest<{ queued_count: number }>('/contacts/send-sms', {
        method: 'POST',
        body: JSON.stringify({ contact_ids: selectedIds, message: smsText }),
      });
      setSmsMsg(
        isBn
          ? `${res.queued_count}টি কন্টাক্টে SMS কিউ করা হয়েছে।`
          : `Queued SMS for ${res.queued_count} contact(s).`
      );
      setSmsText('');
      setSmsOpen(false);
    } catch (err) {
      setSmsMsg(err instanceof Error ? err.message : 'SMS failed.');
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const permPrefix = isSupplier ? 'supplier' : 'customer';

  const contactColumns = [
    { key: 'contact', label: isSupplier ? (isBn ? 'সাপ্লায়ার' : 'Supplier') : isBn ? 'কাস্টমার' : 'Customer' },
    { key: 'mobile', label: isBn ? 'যোগাযোগ তথ্য' : 'Contact Info' },
    ...(!isSupplier
      ? [
          { key: 'group', label: isBn ? 'ক্রেতার গ্রুপ' : 'Group' },
          { key: 'credit_limit', label: isBn ? 'ক্রেডিট লিমিট ও ব্যবহার' : 'Credit Limit & Usage' },
        ]
      : []),
    { key: 'opening', label: isBn ? 'ওপেনিং / অ্যাডভান্স' : 'Opening / Advance' },
    { key: 'due', label: isSupplier ? (isBn ? 'ক্রয় বাকি ও অবস্থা' : 'Payable & Status') : isBn ? 'বিক্রয় বাকি ও অবস্থা' : 'Due & Status' },
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
  ];

  const footerLeadSpan =
    1 +
    ['contact', 'mobile', ...(!isSupplier ? ['group', 'credit_limit'] : [])].filter(isColVisible).length;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              isSupplier
                ? 'bg-amber-500/15 text-amber-600 border-amber-500/20'
                : 'bg-sky-500/15 text-sky-600 border-sky-500/20'
            }`}
          >
            {isSupplier ? <Building2 className="w-5 h-5" /> : <Users className="w-5 h-5" />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isSupplier
                  ? isBn
                    ? 'সাপ্লায়ার তালিকা (Suppliers)'
                    : 'Suppliers'
                  : isBn
                    ? 'কাস্টমার তালিকা (Customers)'
                    : 'Customers'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold ss-num">
                {summary.count}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isSupplier
                ? isBn
                  ? 'সাপ্লায়ারের প্রোফাইল, ক্রেডিট ও ক্রয় বকেয়া খতিয়ান পরিচালনা করুন'
                  : 'Manage supplier profiles, ledger history & payable balances'
                : isBn
                  ? 'কাস্টমারের তথ্য, গ্রুপ, ক্রেডিট লিমিট ও বাকি হিসাব পরিচালনা করুন'
                  : 'Manage customer profiles, loyalty groups, credit limits & due ledgers'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilters((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
              showFilters || activeFilterCount > 0
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-600'
                : 'border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>{isBn ? 'ফিল্টার' : 'Filters'}</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] ss-num">
                {activeFilterCount}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => setSmsOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-500/25 bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 disabled:opacity-45 text-xs font-semibold transition-colors cursor-pointer"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Send SMS ({selectedIds.length})</span>
          </button>

          <Can permission={`${permPrefix}.create`}>
            <button
              type="button"
              onClick={openCreate}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{isBn ? 'নতুন যোগ করুন' : 'Add New'}</span>
            </button>
          </Can>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isSupplier
                ? isBn
                  ? 'মোট সাপ্লায়ার'
                  : 'Total Suppliers'
                : isBn
                  ? 'মোট কাস্টমার'
                  : 'Total Customers'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
            {isSupplier ? <Building2 className="w-5 h-5" /> : <Users className="w-5 h-5" />}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'বকেয়া যুক্ত' : 'With Open Due'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-amber-600">{summary.dueCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isSupplier
                ? isBn
                  ? 'মোট ক্রয় বাকি'
                  : 'Total Payable Due'
                : isBn
                  ? 'মোট বিক্রয় বাকি'
                  : 'Total Receivable Due'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-rose-600">
              {formatBDT(summary.totalDue)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-500/12 text-rose-600 flex items-center justify-center shrink-0">
            <DollarSign className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'অ্যাডভান্স ব্যালেন্স' : 'Advance Balance'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
              {formatBDT(summary.totalAdvance)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {showFilters && (
        <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs items-end">
          {!isSupplier && (
            <div>
              <label className="block font-semibold opacity-70 mb-1">
                {isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'}
              </label>
              <SelectField
                value={groupFilter}
                onChange={(val) => {
                  setGroupFilter(val);
                  setPage(1);
                }}
                options={[
                  { value: '', label: isBn ? 'সব গ্রুপ' : 'All Groups' },
                  ...(data?.customer_groups ?? []).map((g) => ({
                    value: String(g.id),
                    label: g.name,
                  })),
                ]}
              />
            </div>
          )}

          <div>
            <label className="block font-semibold opacity-70 mb-1">
              {isBn ? 'বকেয়া অবস্থা' : 'Due Status'}
            </label>
            <SelectField
              value={dueFilter}
              onChange={(val) => {
                setDueFilter(val);
                setPage(1);
              }}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'সব কন্টাক্ট' : 'All Contacts' },
                { value: 'has_due', label: isBn ? 'বকেয়া আছে (> 0)' : 'Has Due (> 0)' },
                { value: 'no_due', label: isBn ? 'বকেয়া নেই (0)' : 'No Due (0)' },
              ]}
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={activeFilterCount === 0}
              onClick={() => {
                setGroupFilter('');
                setDueFilter('');
                setPage(1);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 disabled:opacity-40 font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isBn ? 'ফিল্টার রিসেট' : 'Reset Filters'}</span>
            </button>
          </div>
        </div>
      )}

      {smsMsg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{smsMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={contactColumns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={
            isBn ? 'যোগাযোগ আইডি, নাম বা মোবাইল খুঁজুন...' : 'Search ID, name or mobile...'
          }
          exportConfig={{
            filename: `${contactType}s`,
            title: isSupplier
              ? isBn
                ? 'সাপ্লায়ার তালিকা'
                : 'Suppliers'
              : isBn
                ? 'কাস্টমার তালিকা'
                : 'Customers',
            headers: [
              'Contact ID',
              'Business Name',
              'Name',
              'Mobile',
              'Email',
              'Opening Balance',
              'Due',
            ],
            rows: contacts.map((c) => [
              c.contact_id,
              c.supplier_business_name ?? '',
              c.name,
              c.mobile ?? '',
              c.email ?? '',
              c.opening_balance,
              isSupplier ? c.purchase_due : c.sell_due,
            ]),
          }}
        />

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3.5 px-3 w-9 no-print">
                  <input
                    type="checkbox"
                    checked={contacts.length > 0 && selectedIds.length === contacts.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? contacts.map((c) => c.id) : [])
                    }
                  />
                </th>
                {isColVisible('contact') && (
                  <th className="py-3.5 px-4 font-bold">
                    {isSupplier ? (isBn ? 'সাপ্লায়ার' : 'Supplier') : isBn ? 'কাস্টমার' : 'Customer'}
                  </th>
                )}
                {isColVisible('mobile') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'যোগাযোগ তথ্য' : 'Contact Info'}</th>
                )}
                {!isSupplier && isColVisible('group') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'গ্রুপ' : 'Group'}</th>
                )}
                {!isSupplier && isColVisible('credit_limit') && (
                  <th className="py-3.5 px-3.5 font-bold">{isBn ? 'ক্রেডিট ও ব্যবহার' : 'Credit & Usage'}</th>
                )}
                {isColVisible('opening') && (
                  <th className="py-3.5 px-3.5 font-bold text-right">
                    {isBn ? 'ওপেনিং / অ্যাডভান্স' : 'Opening / Adv.'}
                  </th>
                )}
                {isColVisible('due') && (
                  <th className="py-3.5 px-3.5 font-bold text-right">
                    {isSupplier
                      ? isBn
                        ? 'অবস্থা ও বাকি'
                        : 'Status & Payable'
                      : isBn
                        ? 'অবস্থা ও বাকি'
                        : 'Status & Due'}
                  </th>
                )}
                {isColVisible('actions') && (
                  <th className="py-3.5 px-4 font-bold text-right no-print">
                    {isBn ? 'অ্যাকশন' : 'Actions'}
                  </th>
                )}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center opacity-55">
                    {isBn ? 'তালিকা লোড হচ্ছে...' : 'Loading contacts...'}
                  </td>
                </tr>
              ) : pagedContacts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center opacity-55">
                    {isBn ? 'কোনো তথ্য পাওয়া যায়নি।' : 'No contacts found.'}
                  </td>
                </tr>
              ) : (
                pagedContacts.map((c) => {
                  const due = isSupplier ? Number(c.purchase_due || 0) : Number(c.sell_due || 0);
                  const hasDue = due > 0.009;
                  const adv = Number(c.advance_balance || 0);
                  const creditLim = c.credit_limit ? Number(c.credit_limit) : 0;
                  const creditPct = creditLim > 0 ? Math.min(100, Math.round((due / creditLim) * 100)) : 0;
                  const overLimit = creditLim > 0 && due > creditLim;
                  const initial = (c.name || c.first_name || '?').trim().charAt(0).toUpperCase();

                  return (
                    <tr
                      key={c.id}
                      className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors"
                    >
                      <td className="py-3 px-3 no-print">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(c.id)}
                          onChange={() => toggleSelect(c.id)}
                        />
                      </td>

                      {isColVisible('contact') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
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
                                  className="w-9 h-9 rounded-xl object-cover shrink-0 border border-slate-300"
                                />
                              ) : (
                                <div
                                  className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 border ${
                                    isSupplier
                                      ? 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                                      : 'bg-sky-500/12 text-sky-700 border-sky-500/20'
                                  }`}
                                >
                                  {initial}
                                </div>
                              );
                            })()}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <Link
                                  to={`/contacts/${isSupplier ? 'suppliers' : 'customers'}?details=${c.id}`}
                                  style={{ color: 'var(--ss-accent)' }}
                                  className="font-bold hover:underline truncate max-w-[200px]"
                                >
                                  {c.name}
                                </Link>
                                <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] font-semibold opacity-75">
                                  {c.contact_id}
                                </code>
                              </div>
                              <div className="text-[11px] opacity-55 truncate max-w-[240px]">
                                {c.supplier_business_name || c.city || (c.is_default ? (isBn ? 'ডিফল্ট ওয়াক-ইন' : 'Default Walk-In') : (isBn ? 'রেগুলার অ্যাকাউন্ট' : 'Standard Account'))}
                              </div>
                            </div>
                          </div>
                        </td>
                      )}

                      {isColVisible('mobile') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          <div className="font-semibold ss-num">
                            {c.mobile || <span className="opacity-40 font-normal">{isBn ? 'নম্বর নেই' : 'No mobile'}</span>}
                          </div>
                          {c.email && (
                            <div className="text-[11px] opacity-55 truncate max-w-[160px]">{c.email}</div>
                          )}
                        </td>
                      )}

                      {!isSupplier && isColVisible('group') && (
                        <td className="py-3 px-3.5 whitespace-nowrap">
                          {c.customer_group_name ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-700 border border-indigo-500/20 text-[11px] font-semibold">
                              {c.customer_group_name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-500/8 opacity-65 text-[10px] font-medium">
                              {isBn ? 'সাধারণ' : 'General'}
                            </span>
                          )}
                        </td>
                      )}

                      {!isSupplier && isColVisible('credit_limit') && (
                        <td className="py-3 px-3.5 whitespace-nowrap min-w-[140px]">
                          {creditLim > 0 ? (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[11px] ss-num">
                                <span className="font-semibold">{formatBDT(creditLim)}</span>
                                <span
                                  className={`font-bold text-[10px] ${
                                    overLimit
                                      ? 'text-rose-600'
                                      : creditPct >= 75
                                        ? 'text-amber-600'
                                        : 'opacity-60'
                                  }`}
                                >
                                  {creditPct}%
                                </span>
                              </div>
                              <div className="w-full h-1.5 rounded-full bg-slate-500/12 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    overLimit
                                      ? 'bg-rose-500'
                                      : creditPct >= 75
                                        ? 'bg-amber-500'
                                        : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${Math.max(due > 0 ? 4 : 0, creditPct)}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex px-2 py-0.5 rounded-md bg-slate-500/8 text-[10px] font-semibold opacity-65">
                              No Limit
                            </span>
                          )}
                        </td>
                      )}

                      {isColVisible('opening') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap ss-num">
                          <div className="opacity-80">{formatBDT(Number(c.opening_balance || 0))}</div>
                          {adv > 0 && (
                            <div className="text-[10px] font-bold text-emerald-600">
                              Adv: {formatBDT(adv)}
                            </div>
                          )}
                        </td>
                      )}

                      {isColVisible('due') && (
                        <td className="py-3 px-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2 justify-end">
                            <span
                              className={`px-2 py-0.5 rounded-full border text-[10px] font-bold uppercase ${
                                overLimit
                                  ? 'bg-rose-500/15 text-rose-700 border-rose-500/25'
                                  : hasDue
                                    ? 'bg-amber-500/12 text-amber-700 border-amber-500/20'
                                    : 'bg-emerald-500/12 text-emerald-700 border-emerald-500/20'
                              }`}
                            >
                              {overLimit
                                ? isBn
                                  ? 'সীমা অতিক্রম'
                                  : 'Over Limit'
                                : hasDue
                                  ? isBn
                                    ? 'বাকি'
                                    : 'Due'
                                  : isBn
                                    ? 'পরিশোধিত'
                                    : 'Clear'}
                            </span>
                            <span
                              className={`font-bold ss-num ${
                                hasDue ? 'text-rose-600' : 'opacity-65'
                              }`}
                            >
                              {formatBDT(due)}
                            </span>
                          </div>
                        </td>
                      )}

                      {isColVisible('actions') && (
                        <td className="py-3 px-4 text-right no-print whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <Link
                              to={`/contacts/${isSupplier ? 'suppliers' : 'customers'}?details=${c.id}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 font-semibold transition-colors"
                              title={isBn ? 'খতিয়ান দেখুন' : 'View Ledger'}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span className="hidden xl:inline">{isBn ? 'খতিয়ান' : 'Ledger'}</span>
                            </Link>
                            <Can permission={`${permPrefix}.update`}>
                              <button
                                type="button"
                                onClick={() => openEdit(c)}
                                className="p-1.5 rounded-lg bg-slate-500/10 hover:bg-slate-500/20 transition-colors cursor-pointer"
                                title={isBn ? 'এডিট' : 'Edit'}
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </Can>
                            <Can permission={`${permPrefix}.delete`}>
                              {!c.is_default && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (
                                      window.confirm(
                                        isBn ? `"${c.name}" ডিলিট করবেন?` : `Delete "${c.name}"?`
                                      )
                                    ) {
                                      deleteMutation.mutate(c.id);
                                    }
                                  }}
                                  className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
                                  title={isBn ? 'ডিলিট' : 'Delete'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </Can>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>

            {contacts.length > 0 && (
              <tfoot className="bg-slate-500/6 border-t border-slate-500/15 font-bold text-xs">
                <tr>
                  {footerLeadSpan > 0 && (
                    <td colSpan={footerLeadSpan} className="py-3 px-4 text-right opacity-75">
                      {isBn ? 'সর্বমোট (ফিল্টারকৃত):' : 'Total (Filtered):'}
                    </td>
                  )}
                  {isColVisible('opening') && (
                    <td className="py-3 px-3.5 text-right ss-num">
                      {formatBDT(summary.totalOpening)}
                    </td>
                  )}
                  {isColVisible('due') && (
                    <td className="py-3 px-3.5 text-right ss-num text-rose-600">
                      {formatBDT(summary.totalDue)}
                    </td>
                  )}
                  {isColVisible('actions') && <td />}
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        <DataTablePagination
          total={contacts.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Add / Edit Contact Modal */}
      <Modal
        open={modalOpen}
        title={
          editing
            ? `${isBn ? 'কন্টাক্ট এডিট' : 'Edit Contact'} (${editing.contact_id})`
            : isBn
              ? 'নতুন কন্টাক্ট যোগ করুন'
              : 'Add Contact'
        }
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Input
              label={isBn ? 'নাম *' : 'Name *'}
              value={form.first_name}
              onChange={(v) => setForm((p) => ({ ...p, first_name: v }))}
              required
            />
            <Input
              label={isBn ? 'মোবাইল নম্বর' : 'Mobile'}
              value={form.mobile}
              onChange={(v) => setForm((p) => ({ ...p, mobile: v }))}
            />
            <Input
              label="Address line 2"
              value={form.address_line_2}
              onChange={(v) => setForm((p) => ({ ...p, address_line_2: v }))}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowMoreInfo((s) => !s)}
            style={{ color: 'var(--ss-accent)' }}
            className="text-xs font-semibold hover:underline cursor-pointer"
          >
            {showMoreInfo
              ? isBn
                ? '− অতিরিক্ত তথ্য লুকান'
                : '− Hide More Informations'
              : isBn
                ? '+ আরও তথ্য যোগ করুন'
                : '+ More Informations'}
          </button>

          {showMoreInfo && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-500/15">
              <Input
                label={isBn ? 'ব্যবসার নাম' : 'Business Name'}
                value={form.supplier_business_name}
                onChange={(v) => setForm((p) => ({ ...p, supplier_business_name: v }))}
              />
              <Input
                label={isBn ? 'যোগাযোগ আইডি' : 'Contact ID'}
                value={form.contact_id}
                onChange={(v) => setForm((p) => ({ ...p, contact_id: v }))}
                placeholder={isBn ? 'ফাঁকা রাখলে অটো তৈরি হবে' : 'Leave empty to autogenerate'}
              />
              <Input
                label={isBn ? 'ইমেইল' : 'Email'}
                type="email"
                value={form.email}
                onChange={(v) => setForm((p) => ({ ...p, email: v }))}
              />
              <Input
                label={isBn ? 'ওপেনিং ব্যালেন্স' : 'Opening Balance'}
                type="number"
                value={form.opening_balance}
                onChange={(v) => setForm((p) => ({ ...p, opening_balance: v }))}
              />
              <Input
                label="Credit Limit"
                type="number"
                value={form.credit_limit}
                onChange={(v) => setForm((p) => ({ ...p, credit_limit: v }))}
                placeholder="Blank for no limit"
              />
              {!isSupplier && (
                <div>
                  <label className="block font-semibold opacity-75 mb-1.5">
                    {isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'}
                  </label>
                  <SelectField
                    size="sm"
                    searchable={false}
                    value={form.customer_group_id}
                    onChange={(val) => setForm((p) => ({ ...p, customer_group_id: val }))}
                    options={[
                      { value: '', label: isBn ? 'কোনোটিই নয়' : 'None' },
                      ...(data?.customer_groups ?? []).map((g) => ({
                        value: String(g.id),
                        label: g.name,
                      })),
                    ]}
                  />
                </div>
              )}
              <Input
                label={isBn ? 'ট্যাক্স নম্বর' : 'Tax Number'}
                value={form.tax_number}
                onChange={(v) => setForm((p) => ({ ...p, tax_number: v }))}
              />
              <Input
                label="Address line 1"
                value={form.address_line_1}
                onChange={(v) => setForm((p) => ({ ...p, address_line_1: v }))}
              />
              <div>
                <label className="block font-semibold opacity-75 mb-1.5">
                  {isBn ? 'বিভাগ (State)' : 'State / Division'}
                </label>
                <SelectField
                  value={form.state}
                  onChange={(v) => setForm((p) => ({ ...p, state: v, city: '' }))}
                  placeholder={isBn ? 'বিভাগ নির্বাচন করুন' : 'Select Division'}
                  options={BD_DIVISIONS.map((d) => ({ value: d, label: d }))}
                />
              </div>
              <div>
                <label className="block font-semibold opacity-75 mb-1.5">
                  {isBn ? 'জেলা (City)' : 'City / District'}
                </label>
                <SelectField
                  value={form.city}
                  onChange={(v) => setForm((p) => ({ ...p, city: v }))}
                  placeholder={isBn ? 'জেলা নির্বাচন করুন' : 'Select District'}
                  options={(BD_DIVISIONS_DISTRICTS[form.state] ?? BD_ALL_DISTRICTS).map((c) => ({
                    value: c,
                    label: c,
                  }))}
                />
              </div>
              <div>
                <label className="block font-semibold opacity-75 mb-1.5">
                  {isBn ? 'ছবি (Photo)' : 'Profile Photo'}
                </label>
                <div className="flex items-center gap-2.5">
                  {Boolean(imagePreview || (editing && typeof (editing as unknown as Record<string, unknown>).image === 'string' && (editing as unknown as Record<string, unknown>).image)) && (
                    <img
                      src={
                        imagePreview ||
                        `${API_ORIGIN}/${String((editing as unknown as Record<string, unknown>).image).replace(/^\/+/, '')}`
                      }
                      alt="Preview"
                      className="h-9 w-9 rounded-lg object-cover border border-slate-300 shrink-0"
                    />
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                    className="w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                  />
                </div>
              </div>
              <Input
                label={isBn ? 'দেশ' : 'Country'}
                value={form.country}
                onChange={(v) => setForm((p) => ({ ...p, country: v }))}
              />
              <Input
                label="Zip Code"
                value={form.zip_code}
                onChange={(v) => setForm((p) => ({ ...p, zip_code: v }))}
              />
              <div>
                <label className="block font-semibold opacity-75 mb-1.5">
                  {isBn ? 'পেমেন্ট সময়সীমা (Pay Term)' : 'Pay Term'}
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    value={form.pay_term_number}
                    onChange={(e) => setForm((p) => ({ ...p, pay_term_number: e.target.value }))}
                    className="w-24 px-2.5 py-1.5 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
                  />
                  <div className="flex-1">
                    <SelectField
                      size="sm"
                      searchable={false}
                      value={form.pay_term_type}
                      onChange={(val) => setForm((p) => ({ ...p, pay_term_type: val }))}
                      options={[
                        { value: 'days', label: isBn ? 'দিন (Days)' : 'Days' },
                        { value: 'months', label: isBn ? 'মাস (Months)' : 'Months' },
                      ]}
                    />
                  </div>
                </div>
              </div>
              {['1', '2', '3', '4'].map((num) => (
                <Input
                  key={num}
                  label={`Custom Field ${num}`}
                  value={customFields[`custom_field_${num}`] ?? ''}
                  onChange={(v) =>
                    setCustomFields((p) => ({ ...p, [`custom_field_${num}`]: v }))
                  }
                />
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl hover:brightness-110 font-semibold disabled:opacity-55 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Send Promotional SMS Modal */}
      <Modal
        open={smsOpen}
        title={isBn ? 'প্রোমোশনাল SMS পাঠান' : 'Send Promotional SMS'}
        onClose={() => setSmsOpen(false)}
        maxWidth="max-w-md"
      >
        <form onSubmit={(e) => void handleSendSms(e)} className="space-y-3.5 text-xs">
          <p className="opacity-75 ss-num">
            {isBn ? 'নির্বাচিত প্রাপক:' : 'Selected recipients:'}{' '}
            <strong>{selectedIds.length}</strong>
          </p>
          <textarea
            rows={4}
            required
            value={smsText}
            onChange={(e) => setSmsText(e.target.value)}
            placeholder={isBn ? 'SMS বার্তা লিখুন...' : 'Write promotional SMS message...'}
            className="w-full p-3 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none"
          />
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setSmsOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Send SMS</span>
            </button>
          </div>
        </form>
      </Modal>
      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}

function Input({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="block font-semibold opacity-75 mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        className={`w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none ${
          type === 'number' ? 'ss-num' : ''
        }`}
      />
    </div>
  );
}

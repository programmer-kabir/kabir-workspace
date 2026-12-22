import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit2,
  FileText,
  Hash,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Plus,
  Receipt,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';

interface SchemeRow {
  id: number;
  name: string;
  scheme_type: 'blank' | 'year';
  prefix: string;
  start_number: number;
  invoice_count: number;
  total_digits: number;
  is_default: number;
}

interface LayoutRow {
  id: number;
  name: string;
  design: 'classic' | 'elegant' | 'detailed' | 'columnize_taxes' | 'slim' | 'slim2';
  is_default: number;
}

const DESIGN_LABELS: [LayoutRow['design'], string][] = [
  ['classic', 'Classic (For normal printer)'],
  ['elegant', 'Elegant'],
  ['detailed', 'Detailed'],
  ['columnize_taxes', 'Columnize Taxes'],
  ['slim', 'Slim (For Thermal Line Printer 80mm)'],
  ['slim2', 'Slim 2 (Recommended for 80/58mm)'],
];

function formatSchemePreview(s: Pick<SchemeRow, 'scheme_type' | 'prefix' | 'start_number' | 'total_digits'>) {
  const dig = Math.max(4, Math.min(10, Number(s.total_digits || 4)));
  const num = String(Number(s.start_number || 0)).padStart(dig, '0');
  return s.scheme_type === 'year' ? `${new Date().getFullYear()}-${num}` : `${s.prefix ?? ''}${num}`;
}

export function InvoiceSchemesAndLayoutsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [tab, setTab] = useState<'schemes' | 'layouts'>('schemes');
  const [schemeSearch, setSchemeSearch] = useState('');
  const [layoutSearch, setLayoutSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [schemeType, setSchemeType] = useState<'blank' | 'year'>('blank');
  const [prefix, setPrefix] = useState('');
  const [startNum, setStartNum] = useState('0');
  const [digits, setDigits] = useState('4');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'scheme' | 'layout';
    id: number;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const schemeTable = useDataTableState(25);
  const layoutTable = useDataTableState(25);

  const { data: sRes, isLoading: sLoading } = useQuery({
    queryKey: ['admin-invoice-schemes'],
    queryFn: () => apiRequest<{ schemes: SchemeRow[] }>('/settings/invoice-schemes'),
  });
  const { data: lRes, isLoading: lLoading } = useQuery({
    queryKey: ['admin-invoice-layouts'],
    queryFn: () => apiRequest<{ layouts: LayoutRow[] }>('/settings/invoice-layouts'),
  });

  const schemes = sRes?.schemes ?? [];
  const layouts = lRes?.layouts ?? [];

  const defaultScheme = schemes.find((s) => Boolean(s.is_default));
  const defaultLayout = layouts.find((l) => Boolean(l.is_default));

  const previewText = formatSchemePreview({
    scheme_type: schemeType,
    prefix,
    start_number: Number(startNum || 0),
    total_digits: Number(digits || 4),
  });

  const filteredSchemes = useMemo(() => {
    const q = schemeSearch.trim().toLowerCase();
    if (!q) return schemes;
    return schemes.filter((s) =>
      `${s.name} ${s.prefix} ${formatSchemePreview(s)}`.toLowerCase().includes(q)
    );
  }, [schemes, schemeSearch]);

  const filteredLayouts = useMemo(() => {
    const q = layoutSearch.trim().toLowerCase();
    if (!q) return layouts;
    return layouts.filter((l) => {
      const label = DESIGN_LABELS.find(([k]) => k === l.design)?.[1] ?? l.design;
      return `${l.name} ${label}`.toLowerCase().includes(q);
    });
  }, [layouts, layoutSearch]);

  const paginatedSchemes = schemeTable.paginateRows(filteredSchemes);
  const paginatedLayouts = layoutTable.paginateRows(filteredLayouts);

  const schemeColumns = [
    { key: 'name', label: isBn ? 'নাম' : 'Name' },
    { key: 'prefix', label: 'Prefix' },
    { key: 'preview', label: isBn ? 'নমুনা' : 'Preview' },
    { key: 'start_from', label: 'Start from' },
    { key: 'invoice_count', label: 'Invoice Count' },
    { key: 'digits', label: 'Number of digits' },
  ];

  const layoutColumns = [
    { key: 'name', label: 'Layout Name' },
    { key: 'design', label: 'Design' },
  ];

  const openNewScheme = () => {
    setEditId(null);
    setModalError(null);
    setName('');
    setSchemeType('blank');
    setPrefix('');
    setStartNum('0');
    setDigits('4');
    setIsDefault(false);
    setModalOpen(true);
  };

  const openEditScheme = (s: SchemeRow) => {
    setEditId(s.id);
    setModalError(null);
    setName(s.name);
    setSchemeType(s.scheme_type);
    setPrefix(s.prefix ?? '');
    setStartNum(String(s.start_number));
    setDigits(String(s.total_digits));
    setIsDefault(Boolean(s.is_default));
    setModalOpen(true);
  };

  const handleSaveScheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      const body = {
        name,
        scheme_type: schemeType,
        prefix,
        start_number: Number(startNum || 0),
        total_digits: Number(digits || 4),
        is_default: isDefault,
      };
      if (editId) {
        await apiRequest(`/settings/invoice-schemes?id=${editId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      } else {
        await apiRequest('/settings/invoice-schemes', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
      setModalOpen(false);
      await qc.invalidateQueries({ queryKey: ['admin-invoice-schemes'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save invoice scheme.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setPageError(null);
    try {
      if (deleteTarget.type === 'scheme') {
        await apiRequest(`/settings/invoice-schemes?id=${deleteTarget.id}`, { method: 'DELETE' });
        await qc.invalidateQueries({ queryKey: ['admin-invoice-schemes'] });
      } else {
        await apiRequest(`/settings/invoice-layouts?id=${deleteTarget.id}`, { method: 'DELETE' });
        await qc.invalidateQueries({ queryKey: ['admin-invoice-layouts'] });
      }
      setDeleteTarget(null);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Delete failed.');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Receipt className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'চালানের সেটিংস (Invoice Settings)' : 'Invoice Settings'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'ইনভয়েস নম্বর স্কিম ও প্রিন্ট লেআউট কনফিগার করুন'
                : 'Configure invoice numbering schemes and print receipt layouts'}
            </p>
          </div>
        </div>

        {tab === 'schemes' ? (
          <button
            type="button"
            onClick={openNewScheme}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন ইনভয়েস স্কিম যোগ করুন' : 'Add new invoice scheme'}
          </button>
        ) : (
          <Link
            to="/invoice-layouts/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন লেআউট যোগ করুন' : 'Add new layout'}
          </Link>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'ইনভয়েস স্কিম' : 'Invoice Schemes'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{schemes.length}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Hash className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'প্রিন্ট লেআউট' : 'Invoice Layouts'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{layouts.length}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <LayoutTemplate className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'ডিফল্ট স্কিম' : 'Default Scheme'}
            </div>
            <div className="text-sm font-bold text-emerald-700 mt-1 truncate">
              {defaultScheme?.name ?? 'Default'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'ডিফল্ট লেআউট' : 'Default Layout'}
            </div>
            <div className="text-sm font-bold text-sky-700 mt-1 truncate">
              {defaultLayout?.name ?? 'Default'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
        </div>
      </div>

      {pageError && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {/* Main Content Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        {/* Pill Tab Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-500/8 p-1">
            <button
              type="button"
              onClick={() => setTab('schemes')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'schemes' ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              style={
                tab === 'schemes'
                  ? {
                      backgroundColor: 'var(--ss-accent)',
                      color: 'var(--ss-sidebar-active-text)',
                    }
                  : undefined
              }
            >
              <Hash className="w-3.5 h-3.5" />
              <span>Invoice Schemes ({schemes.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('layouts')}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                tab === 'layouts' ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
              style={
                tab === 'layouts'
                  ? {
                      backgroundColor: 'var(--ss-accent)',
                      color: 'var(--ss-sidebar-active-text)',
                    }
                  : undefined
              }
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>Invoice Layouts ({layouts.length})</span>
            </button>
          </div>
        </div>

        {tab === 'schemes' ? (
          <div className="space-y-4">
            <DataTableToolbar
              search={schemeSearch}
              onSearchChange={(val) => {
                setSchemeSearch(val);
                schemeTable.setPage(1);
              }}
              pageSize={schemeTable.pageSize}
              onPageSizeChange={(n) => {
                schemeTable.setPageSize(n);
                schemeTable.setPage(1);
              }}
              columns={schemeColumns}
              hiddenColumns={schemeTable.hiddenCols}
              onToggleColumn={schemeTable.toggleColumn}
              searchPlaceholder={
                isBn ? 'স্কিমের নাম বা প্রিফিক্স খুঁজুন...' : 'Search scheme name or prefix...'
              }
              exportConfig={{
                filename: 'invoice-schemes',
                title: 'Invoice Schemes',
                headers: ['Name', 'Prefix', 'Preview', 'Start from', 'Invoice Count', 'Digits', 'Default'],
                rows: filteredSchemes.map((s) => [
                  s.name,
                  s.scheme_type === 'year' ? `${new Date().getFullYear()}-` : s.prefix || '-',
                  `#${formatSchemePreview(s)}`,
                  s.start_number,
                  s.invoice_count,
                  s.total_digits,
                  s.is_default ? 'Yes' : 'No',
                ]),
              }}
            />

            <div className="overflow-x-auto rounded-xl border border-slate-500/15">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-500/8 text-slate-600 border-b border-slate-500/15 uppercase tracking-wider text-[10px]">
                    {schemeTable.isColVisible('name') && (
                      <th className="py-3 px-3.5 font-semibold">{isBn ? 'নাম' : 'Name'}</th>
                    )}
                    {schemeTable.isColVisible('prefix') && (
                      <th className="py-3 px-3 font-semibold">Prefix</th>
                    )}
                    {schemeTable.isColVisible('preview') && (
                      <th className="py-3 px-3 font-semibold">{isBn ? 'নমুনা' : 'Preview'}</th>
                    )}
                    {schemeTable.isColVisible('start_from') && (
                      <th className="py-3 px-3 font-semibold">Start from</th>
                    )}
                    {schemeTable.isColVisible('invoice_count') && (
                      <th className="py-3 px-3 font-semibold">Invoice Count</th>
                    )}
                    {schemeTable.isColVisible('digits') && (
                      <th className="py-3 px-3 font-semibold">Number of digits</th>
                    )}
                    <th className="py-3 px-3.5 font-semibold text-right no-print">
                      {isBn ? 'অ্যাকশন' : 'Action'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {sLoading ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500">
                        <div className="inline-flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{isBn ? 'লোড হচ্ছে...' : 'Loading invoice schemes...'}</span>
                        </div>
                      </td>
                    </tr>
                  ) : paginatedSchemes.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-slate-500">
                        {isBn ? 'কোনো ইনভয়েস স্কিম পাওয়া যায়নি।' : 'No invoice schemes found.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedSchemes.map((s) => (
                      <tr key={s.id} className="hover:bg-slate-500/5 transition-colors">
                        {schemeTable.isColVisible('name') && (
                          <td className="py-3 px-3.5 font-semibold text-slate-900">
                            <div className="flex items-center gap-2">
                              <span>{s.name}</span>
                              {Boolean(s.is_default) && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 text-[10px] font-semibold">
                                  {isBn ? 'ডিফল্ট' : 'Default'}
                                </span>
                              )}
                            </div>
                          </td>
                        )}
                        {schemeTable.isColVisible('prefix') && (
                          <td className="py-3 px-3 font-mono text-slate-700">
                            {s.scheme_type === 'year'
                              ? `${new Date().getFullYear()}-`
                              : s.prefix || '—'}
                          </td>
                        )}
                        {schemeTable.isColVisible('preview') && (
                          <td className="py-3 px-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-semibold">
                              #{formatSchemePreview(s)}
                            </span>
                          </td>
                        )}
                        {schemeTable.isColVisible('start_from') && (
                          <td className="py-3 px-3 text-slate-700">{s.start_number}</td>
                        )}
                        {schemeTable.isColVisible('invoice_count') && (
                          <td className="py-3 px-3">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-800 font-semibold text-[11px]">
                              {s.invoice_count}
                            </span>
                          </td>
                        )}
                        {schemeTable.isColVisible('digits') && (
                          <td className="py-3 px-3 text-slate-700">{s.total_digits}</td>
                        )}
                        <td className="py-3 px-3.5 text-right no-print">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditScheme(s)}
                              aria-label={`Edit invoice scheme ${s.name}`}
                              title={`Edit ${s.name}`}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition cursor-pointer"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>{isBn ? 'এডিট' : 'Edit'}</span>
                            </button>
                            {!s.is_default && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({ type: 'scheme', id: s.id, name: s.name })
                                }
                                aria-label={`Delete invoice scheme ${s.name}`}
                                title={`Delete ${s.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <DataTablePagination
              total={filteredSchemes.length}
              page={schemeTable.page}
              pageSize={schemeTable.pageSize}
              onPageChange={schemeTable.setPage}
            />
          </div>
        ) : (
          <div className="space-y-4">
            <DataTableToolbar
              search={layoutSearch}
              onSearchChange={(val) => {
                setLayoutSearch(val);
                layoutTable.setPage(1);
              }}
              pageSize={layoutTable.pageSize}
              onPageSizeChange={(n) => {
                layoutTable.setPageSize(n);
                layoutTable.setPage(1);
              }}
              columns={layoutColumns}
              hiddenColumns={layoutTable.hiddenCols}
              onToggleColumn={layoutTable.toggleColumn}
              searchPlaceholder={
                isBn ? 'লেআউটের নাম বা ডিজাইন খুঁজুন...' : 'Search layout name or design...'
              }
              exportConfig={{
                filename: 'invoice-layouts',
                title: 'Invoice Layouts',
                headers: ['Layout Name', 'Design', 'Default'],
                rows: filteredLayouts.map((l) => [
                  l.name,
                  DESIGN_LABELS.find(([k]) => k === l.design)?.[1] ?? l.design,
                  l.is_default ? 'Yes' : 'No',
                ]),
              }}
            />

            <div className="overflow-x-auto rounded-xl border border-slate-500/15">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-500/8 text-slate-600 border-b border-slate-500/15 uppercase tracking-wider text-[10px]">
                    {layoutTable.isColVisible('name') && (
                      <th className="py-3 px-3.5 font-semibold">Layout Name</th>
                    )}
                    {layoutTable.isColVisible('design') && (
                      <th className="py-3 px-3 font-semibold">Design</th>
                    )}
                    <th className="py-3 px-3.5 font-semibold text-right no-print">
                      {isBn ? 'অ্যাকশন' : 'Action'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {lLoading ? (
                    <tr>
                      <td colSpan={3} className="py-12 text-center text-slate-500">
                        <div className="inline-flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>{isBn ? 'লোড হচ্ছে...' : 'Loading invoice layouts...'}</span>
                        </div>
                      </td>
                    </tr>
                  ) : paginatedLayouts.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-12 text-center text-slate-500">
                        {isBn ? 'কোনো ইনভয়েস লেআউট পাওয়া যায়নি।' : 'No invoice layouts found.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedLayouts.map((l) => {
                      const designLabel =
                        DESIGN_LABELS.find(([k]) => k === l.design)?.[1] ?? l.design;
                      return (
                        <tr key={l.id} className="hover:bg-slate-500/5 transition-colors">
                          {layoutTable.isColVisible('name') && (
                            <td className="py-3 px-3.5 font-semibold text-slate-900">
                              <div className="flex items-center gap-2">
                                <span>{l.name}</span>
                                {Boolean(l.is_default) && (
                                  <span className="px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 text-[10px] font-semibold">
                                    {isBn ? 'ডিফল্ট' : 'Default'}
                                  </span>
                                )}
                              </div>
                            </td>
                          )}
                          {layoutTable.isColVisible('design') && (
                            <td className="py-3 px-3">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-indigo-500/10 text-indigo-700 text-[11px] font-medium">
                                {designLabel}
                              </span>
                            </td>
                          )}
                          <td className="py-3 px-3.5 text-right no-print">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <Link
                                to={`/invoice-layouts/${l.id}/edit`}
                                aria-label={`Edit invoice layout ${l.name}`}
                                title={`Edit ${l.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-medium transition"
                              >
                                <Edit2 className="w-3 h-3" />
                                <span>{isBn ? 'এডিট' : 'Edit'}</span>
                              </Link>
                              {!l.is_default && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({ type: 'layout', id: l.id, name: l.name })
                                  }
                                  aria-label={`Delete invoice layout ${l.name}`}
                                  title={`Delete ${l.name}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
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

            <DataTablePagination
              total={filteredLayouts.length}
              page={layoutTable.page}
              pageSize={layoutTable.pageSize}
              onPageChange={layoutTable.setPage}
            />
          </div>
        )}
      </div>

      {/* Add / Edit Invoice Scheme Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={
          editId
            ? isBn
              ? 'ইনভয়েস স্কিম এডিট করুন'
              : 'Edit Invoice Scheme'
            : isBn
              ? 'নতুন ইনভয়েস স্কিম যোগ করুন'
              : 'Add new invoice scheme'
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveScheme} className="space-y-4 text-xs">
          {modalError && (
            <div className="flex items-center gap-2 p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{modalError}</span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <label
              className={`p-3 border rounded-xl cursor-pointer text-center font-semibold transition ${
                schemeType === 'blank'
                  ? 'border-sky-600 bg-sky-500/10 text-sky-800'
                  : 'border-slate-500/20 text-slate-600 hover:bg-slate-500/5'
              }`}
            >
              <input
                type="radio"
                className="sr-only"
                checked={schemeType === 'blank'}
                onChange={() => setSchemeType('blank')}
              />
              <div>FORMAT: XXXX</div>
              <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                {isBn ? 'সাধারণ / প্রিফিক্স ফরম্যাট' : 'Standard / Custom prefix'}
              </div>
            </label>
            <label
              className={`p-3 border rounded-xl cursor-pointer text-center font-semibold transition ${
                schemeType === 'year'
                  ? 'border-sky-600 bg-sky-500/10 text-sky-800'
                  : 'border-slate-500/20 text-slate-600 hover:bg-slate-500/5'
              }`}
            >
              <input
                type="radio"
                className="sr-only"
                checked={schemeType === 'year'}
                onChange={() => setSchemeType('year')}
              />
              <div>FORMAT: {new Date().getFullYear()}-XXXX</div>
              <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                {isBn ? 'বছর ভিত্তিক নম্বর' : 'Year-prefixed sequence'}
              </div>
            </label>
          </div>

          <div className="bg-slate-500/8 border border-slate-500/15 rounded-xl p-3 text-center">
            <span className="text-slate-500">{isBn ? 'লাইভ প্রিভিউ:' : 'Live Preview:'}</span>{' '}
            <strong className="ml-1 font-mono text-sm text-sky-700">#{previewText}</strong>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'স্কিমের নাম *' : 'Scheme Name *'}
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={isBn ? 'যেমন: Default বা Retail-2026' : 'e.g. Default or Retail'}
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Prefix</label>
              <input
                disabled={schemeType === 'year'}
                value={prefix}
                onChange={(e) => setPrefix(e.target.value)}
                placeholder="INV-"
                className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl bg-white disabled:bg-slate-500/10 disabled:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Start from
              </label>
              <input
                type="number"
                min="0"
                value={startNum}
                onChange={(e) => setStartNum(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Digits (4-10)
              </label>
              <input
                type="number"
                min="4"
                max="10"
                value={digits}
                onChange={(e) => setDigits(e.target.value)}
                className="w-full px-2.5 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-slate-500/15 bg-slate-500/5 px-3 py-2.5 cursor-pointer">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-slate-300 accent-sky-600"
            />
            <span className="font-medium text-slate-800">
              {isBn ? 'ডিফল্ট হিসেবে সেট করুন (Set as default)' : 'Set as default'}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Close'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={
          deleteTarget?.type === 'scheme'
            ? isBn
              ? 'ইনভয়েস স্কিম ডিলিট করুন'
              : 'Delete Invoice Scheme'
            : isBn
              ? 'ইনভয়েস লেআউট ডিলিট করুন'
              : 'Delete Invoice Layout'
        }
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.name ?? ''}" ডিলিট করতে চান? এটি আর পুনরুদ্ধার করা যাবে না।`
              : `Are you sure you want to delete "${deleteTarget?.name ?? ''}"? This action cannot be undone.`}
          </p>
          <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteTarget(null)}
              className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              {isBn ? 'বাতিল' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-60 cursor-pointer"
            >
              {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {deleting ? (isBn ? 'ডিলিট হচ্ছে...' : 'Deleting...') : isBn ? 'ডিলিট করুন' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export function InvoiceLayoutFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const isEdit = Boolean(id);

  const [name, setName] = useState('');
  const [design, setDesign] = useState<LayoutRow['design']>('classic');
  const [headerText, setHeaderText] = useState('');
  const [footerText, setFooterText] = useState('');
  const [showLogo, setShowLogo] = useState(false);
  const [showBusinessName, setShowBusinessName] = useState(false);
  const [showLocationName, setShowLocationName] = useState(true);
  const [showCustomer, setShowCustomer] = useState(true);
  const [showPaymentInfo, setShowPaymentInfo] = useState(true);
  const [showQrCode, setShowQrCode] = useState(false);
  const [isDefault, setIsDefault] = useState(false);
  const [extra, setExtra] = useState<Record<string, unknown>>({
    sub_heading_1: '',
    sub_heading_2: '',
    sub_heading_3: '',
    sub_heading_4: '',
    sub_heading_5: '',
    show_sku: true,
    show_hsn: true,
    show_mobile: true,
    show_tax_1: true,
    zatca_qr: false,
    word_format: 'international',
    credit_note_heading: 'Credit Note',
    quotation_heading: 'Quotation',
  });
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-invoice-layout', id],
    queryFn: () =>
      apiRequest<{ layout: Record<string, unknown> }>(`/settings/invoice-layouts?id=${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    const l = data?.layout;
    if (l) {
      setName(String(l.name ?? ''));
      setDesign((l.design as LayoutRow['design']) ?? 'classic');
      setHeaderText(String(l.header_text ?? ''));
      setFooterText(String(l.footer_text ?? ''));
      setShowLogo(Boolean(l.show_logo));
      setShowBusinessName(Boolean(l.show_business_name));
      setShowLocationName(l.show_location_name !== 0);
      setShowCustomer(l.show_customer !== 0);
      setShowPaymentInfo(l.show_payment_info !== 0);
      setShowQrCode(Boolean(l.show_qr_code));
      setIsDefault(Boolean(l.is_default));
      if (l.settings && typeof l.settings === 'object') {
        setExtra((prev) => ({ ...prev, ...(l.settings as Record<string, unknown>) }));
      }
    }
  }, [data]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      const payload = JSON.stringify({
        id: isEdit ? Number(id) : undefined,
        name,
        design,
        header_text: headerText,
        footer_text: footerText,
        show_logo: showLogo,
        show_business_name: showBusinessName,
        show_location_name: showLocationName,
        show_customer: showCustomer,
        show_payment_info: showPaymentInfo,
        show_qr_code: showQrCode,
        is_default: isDefault,
        settings: extra,
      });

      if (logoFile) {
        const fd = new FormData();
        fd.append('payload', payload);
        fd.append('logo', logoFile);
        await apiRequest(`/settings/invoice-layouts${isEdit ? `?id=${id}` : ''}`, {
          method: 'POST',
          body: fd,
        });
      } else {
        await apiRequest(`/settings/invoice-layouts${isEdit ? `?id=${id}` : ''}`, {
          method: isEdit ? 'PUT' : 'POST',
          body: payload,
        });
      }
      await qc.invalidateQueries({ queryKey: ['admin-invoice-layouts'] });
      navigate('/invoice-schemes');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save invoice layout.');
    } finally {
      setSaving(false);
    }
  };

  const visibilityToggles: {
    key: string;
    label: string;
    checked: boolean;
    onChange: (next: boolean) => void;
  }[] = [
    {
      key: 'show_logo',
      label: isBn ? 'লোগো দেখান (Show Logo)' : 'Show Logo',
      checked: showLogo,
      onChange: setShowLogo,
    },
    {
      key: 'show_business_name',
      label: isBn ? 'ব্যবসার নাম দেখান (Business Name)' : 'Show Business Name',
      checked: showBusinessName,
      onChange: setShowBusinessName,
    },
    {
      key: 'show_location_name',
      label: isBn ? 'শাখার নাম দেখান (Location Name)' : 'Show Location Name',
      checked: showLocationName,
      onChange: setShowLocationName,
    },
    {
      key: 'show_customer',
      label: isBn ? 'কাস্টমারের তথ্য দেখান (Customer Info)' : 'Show Customer Info',
      checked: showCustomer,
      onChange: setShowCustomer,
    },
    {
      key: 'show_payment_info',
      label: isBn ? 'পেমেন্ট তথ্য দেখান (Payment Info)' : 'Show Payment Info',
      checked: showPaymentInfo,
      onChange: setShowPaymentInfo,
    },
    {
      key: 'show_sku',
      label: isBn ? 'SKU দেখান (Show SKU)' : 'Show SKU',
      checked: Boolean(extra.show_sku),
      onChange: (next) => setExtra((p) => ({ ...p, show_sku: next })),
    },
    {
      key: 'show_hsn',
      label: isBn ? 'HSN / ক্যাটাগরি কোড দেখান' : 'Show HSN / Category Code',
      checked: Boolean(extra.show_hsn),
      onChange: (next) => setExtra((p) => ({ ...p, show_hsn: next })),
    },
    {
      key: 'show_mobile',
      label: isBn ? 'মোবাইল নম্বর দেখান (Mobile)' : 'Show Mobile Number',
      checked: Boolean(extra.show_mobile ?? true),
      onChange: (next) => setExtra((p) => ({ ...p, show_mobile: next })),
    },
    {
      key: 'show_tax_1',
      label: isBn ? 'ট্যাক্স বিবরণ দেখান (Tax Info)' : 'Show Tax Info',
      checked: Boolean(extra.show_tax_1 ?? true),
      onChange: (next) => setExtra((p) => ({ ...p, show_tax_1: next })),
    },
    {
      key: 'show_qr_code',
      label: isBn ? 'QR কোড দেখান (Show QR Code)' : 'Show QR Code',
      checked: showQrCode,
      onChange: setShowQrCode,
    },
    {
      key: 'zatca_qr',
      label: 'ZATCA (Fatoora) QR',
      checked: Boolean(extra.zatca_qr),
      onChange: (next) => setExtra((p) => ({ ...p, zatca_qr: next })),
    },
    {
      key: 'is_default',
      label: isBn ? 'ডিফল্ট হিসেবে সেট করুন' : 'Set as default',
      checked: isDefault,
      onChange: setIsDefault,
    },
  ];

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <LayoutTemplate className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isEdit
                ? isBn
                  ? 'ইনভয়েস লেআউট এডিট করুন'
                  : 'Edit Invoice Layout'
                : isBn
                  ? 'নতুন ইনভয়েস লেআউট তৈরি করুন'
                  : 'Add New Invoice Layout'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'রসিদের ডিজাইন, হেডার-ফুটার টেক্সট এবং প্রিন্ট ফিল্ড কাস্টমাইজ করুন'
                : 'Customize receipt print design, header/footer text, logo, and displayed fields'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/invoice-schemes')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isBn ? 'ফিরে যান' : 'Back'}
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {isEdit && isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-500/15 p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{isBn ? 'লেআউট লোড হচ্ছে...' : 'Loading invoice layout...'}</span>
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {/* Card 1: General & Design */}
          <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
              <Layers className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'সাধারণ তথ্য ও ডিজাইন' : 'General & Print Design'}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'লেআউটের নাম *' : 'Layout Name *'}
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Thermal 80mm / A4 Classic"
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'প্রিন্ট ডিজাইন *' : 'Design *'}
                </label>
                <SelectField
                  value={design}
                  onChange={(v) => setDesign(v as LayoutRow['design'])}
                  searchable={false}
                  options={DESIGN_LABELS.map(([k, label]) => ({ value: k, label }))}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Invoice Logo / Watermark (Max 1 MB)
                </label>
                <div className="flex items-center gap-2">
                  <label className="flex-1 inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-dashed border-slate-500/30 bg-slate-500/4 hover:bg-slate-500/8 text-slate-700 cursor-pointer transition truncate">
                    {logoFile ? (
                      <ImageIcon className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    ) : (
                      <Upload className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    )}
                    <span className="truncate">
                      {logoFile ? logoFile.name : isBn ? 'লোগো ছবি বাছাই করুন' : 'Choose image file'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  {logoFile && (
                    <button
                      type="button"
                      onClick={() => setLogoFile(null)}
                      title="Clear selected logo"
                      className="p-2 rounded-xl border border-slate-500/20 text-slate-500 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Header, Footer & Sub-headings */}
          <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
              <Type className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'হেডার, ফুটার ও সাব-হেডিং' : 'Header, Footer & Sub-Headings'}</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Header Text
                </label>
                <textarea
                  rows={3}
                  value={headerText}
                  onChange={(e) => setHeaderText(e.target.value)}
                  placeholder={isBn ? 'ইনভয়েসের উপরের অংশে দেখানোর লেখা...' : 'Text displayed at the top of the receipt...'}
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Footer Text
                </label>
                <textarea
                  rows={3}
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  placeholder={isBn ? 'ধন্যবাদ বার্তা বা শর্তাবলি...' : 'Thank you note, return policy, or footer terms...'}
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="text-[11px] font-semibold text-slate-600">
                {isBn ? 'সাব-হেডিং লাইনসমূহ (১–৫)' : 'Sub Heading Lines (1–5)'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <input
                    key={n}
                    placeholder={`Sub Heading Line ${n}`}
                    value={String(extra[`sub_heading_${n}`] ?? '')}
                    onChange={(e) =>
                      setExtra((prev) => ({ ...prev, [`sub_heading_${n}`]: e.target.value }))
                    }
                    className="px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Card 3: Visibility & Print Options */}
          <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
              <SlidersHorizontal className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'রসিদে প্রদর্শিত তথ্যসমূহ' : 'Display & Visibility Options'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {visibilityToggles.map((item) => (
                <label
                  key={item.key}
                  className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 cursor-pointer transition ${
                    item.checked
                      ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                      : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="rounded border-slate-300 accent-sky-600"
                  />
                  <span className="truncate">{item.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Card 4: Format & Labels */}
          <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>{isBn ? 'শব্দ ফরম্যাট ও ডকুমেন্ট হেডিং' : 'Number Words & Document Headings'}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Word Format
                </label>
                <SelectField
                  value={String(extra.word_format ?? 'international')}
                  onChange={(val) => setExtra((prev) => ({ ...prev, word_format: val }))}
                  searchable={false}
                  options={[
                    { value: 'international', label: 'International' },
                    { value: 'indian', label: 'Indian (Lakh / Crore)' },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Credit Note / Sell Return Heading
                </label>
                <input
                  value={String(extra.credit_note_heading ?? 'Credit Note')}
                  onChange={(e) =>
                    setExtra((prev) => ({ ...prev, credit_note_heading: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Quotation Heading
                </label>
                <input
                  value={String(extra.quotation_heading ?? 'Quotation')}
                  onChange={(e) =>
                    setExtra((prev) => ({ ...prev, quotation_heading: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
              <button
                type="button"
                onClick={() => navigate('/invoice-schemes')}
                className="px-4 py-2.5 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
              >
                {saving ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                {saving
                  ? isBn
                    ? 'সংরক্ষণ হচ্ছে...'
                    : 'Saving...'
                  : isEdit
                    ? isBn
                      ? 'আপডেট করুন'
                      : 'Update Layout'
                    : isBn
                      ? 'সেভ করুন'
                      : 'Save Layout'}
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

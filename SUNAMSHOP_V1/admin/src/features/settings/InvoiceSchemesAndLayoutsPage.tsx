import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Hash,
  LayoutTemplate,
  Plus,
  Receipt,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  formatSchemePreview,
  type LayoutRow,
  type SchemeRow,
} from './invoice/invoiceSettingsTypes';
import { InvoiceSchemesTableCard } from './invoice/InvoiceSchemesTableCard';
import { InvoiceLayoutsTabCard } from './invoice/InvoiceLayoutsTabCard';
import { InvoiceSchemeModals } from './invoice/InvoiceSchemeModals';

export function InvoiceSchemesAndLayoutsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [tab, setTab] = useState<'schemes' | 'layouts'>('schemes');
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
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন ইনভয়েস স্কিম যোগ করুন' : 'Add new invoice scheme'}
          </button>
        ) : (
          <Link
            to="/invoice-layouts/create"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition"
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
          >
            <Plus className="w-4 h-4" />
            {isBn ? 'নতুন লেআউট যোগ করুন' : 'Add new layout'}
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'ইনভয়েস স্কিম' : 'Invoice Schemes'}</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{schemes.length}</div>
          </div>
          <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)', color: 'var(--ss-accent)' }}>
            <Hash className="w-4 h-4" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'প্রিন্ট লেআউট' : 'Invoice Layouts'}</div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{layouts.length}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <LayoutTemplate className="w-4 h-4" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'ডিফল্ট স্কিম' : 'Default Scheme'}</div>
            <div className="text-sm font-bold text-emerald-700 mt-1 truncate">{defaultScheme?.name ?? 'Default'}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">{isBn ? 'ডিফল্ট লেআউট' : 'Default Layout'}</div>
            <div className="text-sm font-bold text-sky-700 mt-1 truncate">{defaultLayout?.name ?? 'Default'}</div>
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

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-500/8 p-1">
            {([['schemes', Hash, `Invoice Schemes (${schemes.length})`], ['layouts', LayoutTemplate, `Invoice Layouts (${layouts.length})`]] as const).map(([key, Icon, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${tab === key ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'}`}
                style={tab === key ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' } : undefined}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        {tab === 'schemes' ? (
          <InvoiceSchemesTableCard isBn={isBn} isLoading={sLoading} schemes={schemes} onEdit={openEditScheme} onDeleteRequest={setDeleteTarget} />
        ) : (
          <InvoiceLayoutsTabCard isBn={isBn} isLoading={lLoading} layouts={layouts} onDeleteRequest={setDeleteTarget} />
        )}
      </div>

      <InvoiceSchemeModals
        isBn={isBn}
        modalOpen={modalOpen}
        onCloseModal={() => setModalOpen(false)}
        editId={editId}
        modalError={modalError}
        schemeType={schemeType}
        setSchemeType={setSchemeType}
        previewText={previewText}
        name={name}
        setName={setName}
        prefix={prefix}
        setPrefix={setPrefix}
        startNum={startNum}
        setStartNum={setStartNum}
        digits={digits}
        setDigits={setDigits}
        isDefault={isDefault}
        setIsDefault={setIsDefault}
        saving={saving}
        onSaveScheme={handleSaveScheme}
        deleteTarget={deleteTarget}
        deleting={deleting}
        onCloseDelete={() => setDeleteTarget(null)}
        onConfirmDelete={confirmDelete}
      />
    </div>
  );
}

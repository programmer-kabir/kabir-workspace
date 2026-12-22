import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  Barcode,
  Bell,
  CheckCircle2,
  Layers,
  Loader2,
  MessageSquare,
  Plus,
  Ruler,
  Save,
  ScrollText,
  Tag,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';

interface BarcodeRow {
  id: number;
  name: string;
  description: string | null;
  width: string;
  height: string;
  paper_width: string;
  stickers_in_one_row: number;
  stickers_in_one_sheet: number | null;
  is_continuous: number;
  is_default: number;
}

export function BarcodesListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<BarcodeRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    pageSize,
    setPageSize,
    page,
    setPage,
    hiddenCols,
    toggleColumn,
    isColVisible,
    paginateRows,
  } = useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-barcodes'],
    queryFn: () => apiRequest<{ barcodes: BarcodeRow[] }>('/settings/barcodes'),
  });

  const rows = data?.barcodes ?? [];
  const rollCount = rows.filter((r) => Boolean(r.is_continuous)).length;
  const sheetCount = rows.length - rollCount;
  const defaultPreset = rows.find((r) => Boolean(r.is_default));

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((b) =>
      `${b.name} ${b.description ?? ''} ${b.width} ${b.height}`.toLowerCase().includes(q)
    );
  }, [rows, search]);

  const paginatedRows = paginateRows(filteredRows);

  const columns = [
    { key: 'name', label: isBn ? 'সেটিং নাম' : 'Setting Name' },
    { key: 'description', label: isBn ? 'বিবরণ' : 'Description' },
    { key: 'dimensions', label: 'Sticker (W × H)' },
    { key: 'paper_width', label: isBn ? 'পেপার প্রস্থ' : 'Paper Width' },
    { key: 'row_sheet', label: 'Row / Sheet' },
  ];

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await apiRequest(`/settings/barcodes?id=${deleteTarget.id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin-barcodes'] });
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete barcode setting.');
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
            <Barcode className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'বারকোড সেটিংস (Barcode Settings)' : 'Barcode Settings'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'স্টিকার শিট ও থার্মাল লেবেল পেপারের মাপ কনফিগার করুন'
                : 'Configure barcode sticker sheet dimensions and thermal roll sizes'}
            </p>
          </div>
        </div>

        <Link
          to="/barcodes/create"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
        >
          <Plus className="w-4 h-4" />
          {isBn ? 'নতুন বারকোড সেটিং যোগ করুন' : 'Add barcode sticker setting'}
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'মোট প্রিসেট' : 'Total Presets'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">{rows.length}</div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Barcode className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'শিট ফরম্যাট' : 'Sheet Formats'}
            </div>
            <div className="text-xl font-bold text-sky-600 mt-0.5">{sheetCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Layers className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'থার্মাল রোল' : 'Continuous Rolls'}
            </div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">{rollCount}</div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <ScrollText className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'ডিফল্ট প্রিসেট' : 'Default Preset'}
            </div>
            <div className="text-sm font-bold text-emerald-700 mt-1 truncate">
              {defaultPreset?.name ?? (isBn ? 'নির্ধারিত নয়' : 'None')}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={(n) => {
            setPageSize(n);
            setPage(1);
          }}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={
            isBn ? 'স্টিকার সেটিংয়ের নাম বা বিবরণ খুঁজুন...' : 'Search sticker setting name or size...'
          }
          exportConfig={{
            filename: 'barcode-settings',
            title: 'Barcode Sticker Settings',
            headers: ['Name', 'Description', 'Sticker (W x H)', 'Paper Width', 'Row / Sheet', 'Default'],
            rows: filteredRows.map((b) => [
              b.name,
              b.description ?? '-',
              `${b.width}" x ${b.height}"`,
              `${b.paper_width}"`,
              `${b.stickers_in_one_row} / ${b.is_continuous ? 'Continuous Roll' : b.stickers_in_one_sheet}`,
              b.is_default ? 'Yes' : 'No',
            ]),
          }}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-500/8 text-slate-600 border-b border-slate-500/15 uppercase tracking-wider text-[10px]">
                {isColVisible('name') && (
                  <th className="py-3 px-3.5 font-semibold">Sticker Sheet setting Name</th>
                )}
                {isColVisible('description') && (
                  <th className="py-3 px-3 font-semibold">Sticker Sheet setting Description</th>
                )}
                {isColVisible('dimensions') && (
                  <th className="py-3 px-3 font-semibold">Sticker (W × H)</th>
                )}
                {isColVisible('paper_width') && (
                  <th className="py-3 px-3 font-semibold">Paper Width</th>
                )}
                {isColVisible('row_sheet') && (
                  <th className="py-3 px-3 font-semibold">Row / Sheet</th>
                )}
                <th className="py-3 px-3.5 font-semibold text-right no-print">
                  {isBn ? 'অ্যাকশন' : 'Action'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-500">
                    <div className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{isBn ? 'লোড হচ্ছে...' : 'Loading barcode settings...'}</span>
                    </div>
                  </td>
                </tr>
              ) : paginatedRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="w-11 h-11 rounded-2xl bg-slate-500/8 text-slate-400 flex items-center justify-center">
                        <Barcode className="w-5 h-5" />
                      </div>
                      <div className="text-slate-600 font-medium">
                        {isBn
                          ? 'কোনো বারকোড স্টিকার সেটিং যুক্ত করা হয়নি।'
                          : 'No barcode sticker settings configured yet.'}
                      </div>
                      <Link
                        to="/barcodes/create"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xs hover:opacity-95 transition"
                        style={{
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {isBn ? 'প্রথম সেটিং যুক্ত করুন' : 'Create First Sticker Preset'}
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedRows.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-500/5 transition-colors">
                    {isColVisible('name') && (
                      <td className="py-3 px-3.5 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span>{b.name}</span>
                          {Boolean(b.is_default) && (
                            <span className="px-2 py-0.5 bg-emerald-500/12 text-emerald-700 rounded-full text-[10px] font-semibold">
                              {isBn ? 'ডিফল্ট' : 'Default'}
                            </span>
                          )}
                        </div>
                      </td>
                    )}
                    {isColVisible('description') && (
                      <td className="py-3 px-3 text-slate-600">{b.description || '—'}</td>
                    )}
                    {isColVisible('dimensions') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-sky-500/10 text-sky-700 font-mono text-[11px] font-semibold">
                          {b.width}" × {b.height}"
                        </span>
                      </td>
                    )}
                    {isColVisible('paper_width') && (
                      <td className="py-3 px-3 font-mono text-slate-700">{b.paper_width}"</td>
                    )}
                    {isColVisible('row_sheet') && (
                      <td className="py-3 px-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-500/10 text-slate-700 text-[11px] font-medium">
                          {b.stickers_in_one_row} /{' '}
                          {b.is_continuous
                            ? isBn
                              ? 'Continuous Roll'
                              : 'Continuous Roll'
                            : b.stickers_in_one_sheet}
                        </span>
                      </td>
                    )}
                    <td className="py-3 px-3.5 text-right no-print">
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(b)}
                        aria-label={`Delete barcode setting ${b.name}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 font-medium transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{isBn ? 'ডিলিট' : 'Delete'}</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <DataTablePagination
          total={filteredRows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title={isBn ? 'বারকোড সেটিং ডিলিট করুন' : 'Delete Barcode Setting'}
        maxWidth="max-w-sm"
      >
        <div className="space-y-4 text-xs">
          <p className="text-slate-600 leading-relaxed">
            {isBn
              ? `আপনি কি নিশ্চিতভাবে "${deleteTarget?.name ?? ''}" বারকোড সেটিংটি ডিলিট করতে চান?`
              : `Are you sure you want to delete "${deleteTarget?.name ?? ''}"?`}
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

export function BarcodeFormPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isContinuous, setIsContinuous] = useState(false);
  const [topMargin, setTopMargin] = useState('0.5');
  const [leftMargin, setLeftMargin] = useState('0.125');
  const [width, setWidth] = useState('1.5');
  const [height, setHeight] = useState('1.0');
  const [paperWidth, setPaperWidth] = useState('8.5');
  const [paperHeight, setPaperHeight] = useState('11.0');
  const [perRow, setPerRow] = useState('4');
  const [rowDist, setRowDist] = useState('0.0');
  const [colDist, setColDist] = useState('0.15');
  const [perSheet, setPerSheet] = useState('40');
  const [isDefault, setIsDefault] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaving(true);
    try {
      await apiRequest('/settings/barcodes', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          is_continuous: isContinuous,
          top_margin: Number(topMargin),
          left_margin: Number(leftMargin),
          width: Number(width),
          height: Number(height),
          paper_width: Number(paperWidth),
          paper_height: isContinuous ? null : Number(paperHeight),
          stickers_in_one_row: Number(perRow),
          row_distance: Number(rowDist),
          col_distance: Number(colDist),
          stickers_in_one_sheet: isContinuous ? null : Number(perSheet),
          is_default: isDefault,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-barcodes'] });
      navigate('/barcodes');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save barcode setting.');
    } finally {
      setSaving(false);
    }
  };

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
            <Barcode className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn ? 'নতুন বারকোড স্টিকার সেটিং' : 'Add barcode sticker setting'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'লেবেল পেপার, স্টিকারের মাপ ও মার্জিন নির্ধারণ করুন'
                : 'Define paper width, sticker dimensions, margins, and feed type'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/barcodes')}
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

      {/* Card 1: Name & Feed Mode */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4 text-xs">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 border-b border-slate-500/12 pb-2.5">
          <Layers className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
          <span>{isBn ? 'সাধারণ তথ্য ও পেপারের ধরন' : 'General Information & Feed Type'}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Sticker Sheet setting Name *
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 40 Labels Per Sheet (A4)"
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Sticker Sheet setting Description
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Standard thermal 38x25mm sticker roll"
              className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <label
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 cursor-pointer transition ${
              isContinuous
                ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
            }`}
          >
            <input
              type="checkbox"
              checked={isContinuous}
              onChange={(e) => setIsContinuous(e.target.checked)}
              className="rounded border-slate-300 accent-sky-600"
            />
            <span>Continous feed or rolls</span>
          </label>

          <label
            className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 cursor-pointer transition ${
              isDefault
                ? 'border-emerald-500/40 bg-emerald-500/8 text-slate-900 font-semibold'
                : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
            }`}
          >
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="rounded border-slate-300 accent-emerald-600"
            />
            <span>{isBn ? 'ডিফল্ট হিসেবে সেট করুন (Set as default)' : 'Set as default'}</span>
          </label>
        </div>
      </div>

      {/* Card 2: Dimensions & Margins */}
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-500/12 pb-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-800">
            <Ruler className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
            <span>{isBn ? 'স্টিকার ও পেপারের মাপ (Inches)' : 'Sticker & Paper Dimensions (Inches)'}</span>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-700 font-mono text-[11px] font-semibold">
            {width || '0'}" × {height || '0'}" • {perRow || '0'}/row
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          {[
            ['Top Margin (in)', topMargin, setTopMargin],
            ['Left Margin (in)', leftMargin, setLeftMargin],
            ['Width of sticker (in)', width, setWidth],
            ['Height of sticker (in)', height, setHeight],
            ['Paper width (in)', paperWidth, setPaperWidth],
            ['Stickers in one row', perRow, setPerRow],
            ['Distance between rows', rowDist, setRowDist],
            ['Distance between columns', colDist, setColDist],
          ].map(([label, val, setter]) => (
            <div key={String(label)}>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {String(label)}
              </label>
              <input
                type="number"
                step="0.001"
                value={String(val)}
                onChange={(e) => (setter as (v: string) => void)(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
            </div>
          ))}
          {!isContinuous && (
            <>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Paper height (in)
                </label>
                <input
                  type="number"
                  step="0.001"
                  value={paperHeight}
                  onChange={(e) => setPaperHeight(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  No. of Stickers per sheet
                </label>
                <input
                  type="number"
                  value={perSheet}
                  onChange={(e) => setPerSheet(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={() => navigate('/barcodes')}
            className="px-4 py-2 rounded-xl border border-slate-500/20 font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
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
            {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save Preset'}
          </button>
        </div>
      </div>
    </form>
  );
}

interface NotificationTemplateItem {
  template_for: string;
  sms_body: string;
  auto_send_sms: number;
  auto_send_authority: number;
  authority_numbers: string;
}

const CUSTOMER_TABS = [
  ['new_sale', 'New Sale', ['{customer_name}', '{invoice_number}', '{total_amount}', '{paid_amount}', '{due_amount}', '{business_name}']],
  ['payment_received', 'Payment Received', ['{customer_name}', '{invoice_number}', '{received_amount}', '{payment_method}', '{business_name}']],
  ['payment_reminder', 'Payment Reminder', ['{customer_name}', '{due_amount}', '{business_name}']],
  ['new_booking', 'New Booking', ['{customer_name}', '{booking_time}', '{business_name}']],
  ['new_quotation', 'New Quotation', ['{customer_name}', '{invoice_number}', '{total_amount}', '{business_name}']],
] as const;

const SUPPLIER_TABS = [
  ['new_order', 'New Order', ['{supplier_name}', '{order_ref_number}', '{total_amount}', '{business_name}']],
  ['payment_paid', 'Payment Paid', ['{supplier_name}', '{order_ref_number}', '{paid_amount}', '{business_name}']],
  ['items_received', 'Items Received', ['{supplier_name}', '{order_ref_number}', '{business_name}']],
  ['items_pending', 'Items Pending', ['{supplier_name}', '{order_ref_number}', '{business_name}']],
  ['purchase_order', 'Purchase Order', ['{supplier_name}', '{order_ref_number}', '{business_name}']],
] as const;

export function NotificationTemplatesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const [custTab, setCustTab] = useState<string>('new_sale');
  const [supTab, setSupTab] = useState<string>('new_order');
  const [templates, setTemplates] = useState<Record<string, NotificationTemplateItem>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['admin-notification-templates'],
    queryFn: () =>
      apiRequest<{ templates: Record<string, NotificationTemplateItem> }>(
        '/settings/notification-templates'
      ),
  });

  useEffect(() => {
    if (data?.templates) {
      setTemplates(data.templates);
    }
  }, [data]);

  const updateTpl = (key: string, patch: Partial<NotificationTemplateItem>) => {
    setTemplates((prev) => ({
      ...prev,
      [key]: {
        ...(prev[key] ?? {
          template_for: key,
          sms_body: '',
          auto_send_sms: 0,
          auto_send_authority: 0,
          authority_numbers: '',
        }),
        ...patch,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      await apiRequest('/settings/notification-templates', {
        method: 'POST',
        body: JSON.stringify({ templates }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-notification-templates'] });
      setMessage(
        isBn
          ? 'নোটিফিকেশন টেমপ্লেট সফলভাবে সেভ হয়েছে।'
          : 'Notification templates saved successfully.'
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save templates.');
    } finally {
      setSaving(false);
    }
  };

  const autoEnabledCount = [...CUSTOMER_TABS, ...SUPPLIER_TABS].filter(
    ([k]) => Boolean(templates[k]?.auto_send_sms)
  ).length;

  const renderTabSection = (
    variant: 'customer' | 'supplier',
    title: string,
    subtitle: string,
    tabList: readonly (readonly [string, string, readonly string[]])[],
    activeKey: string,
    setActiveKey: (k: string) => void
  ) => {
    const activeMeta = tabList.find(([k]) => k === activeKey) ?? tabList[0];
    const current = templates[activeKey] ?? {
      template_for: activeKey,
      sms_body: '',
      auto_send_sms: 0,
      auto_send_authority: 0,
      authority_numbers: '',
    };

    const Icon = variant === 'customer' ? Users : Truck;

    return (
      <div className="bg-white rounded-2xl border border-slate-500/15 p-5 shadow-2xs space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                color: 'var(--ss-accent)',
              }}
            >
              <Icon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">{title}</h2>
              <p className="text-[11px] text-slate-500">{subtitle}</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-slate-500/8 text-slate-600 text-[11px] font-medium">
            {current.sms_body.length} {isBn ? 'অক্ষর' : 'chars'}
          </span>
        </div>

        {/* Pill Tabs */}
        <div className="flex flex-wrap gap-1.5 rounded-xl bg-slate-500/8 p-1">
          {tabList.map(([k, label]) => {
            const active = activeKey === k;
            const hasAuto = Boolean(templates[k]?.auto_send_sms);
            return (
              <button
                key={k}
                type="button"
                onClick={() => setActiveKey(k)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition cursor-pointer ${
                  active ? 'shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                style={
                  active
                    ? {
                        backgroundColor: 'var(--ss-accent)',
                        color: 'var(--ss-sidebar-active-text)',
                      }
                    : undefined
                }
              >
                {hasAuto && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      active ? 'bg-white' : 'bg-emerald-500'
                    }`}
                  />
                )}
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Tag Insertion Strip */}
        <div className="rounded-xl bg-slate-500/5 border border-slate-500/12 px-3 py-2.5 flex flex-wrap gap-1.5 items-center">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 mr-1">
            <Tag className="w-3 h-3" />
            {isBn ? 'ট্যাগ যোগ করুন:' : 'Available Tags:'}
          </span>
          {activeMeta[2].map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() =>
                updateTpl(activeKey, { sms_body: `${current.sms_body} ${tag}`.trim() })
              }
              className="px-2 py-0.5 rounded-md bg-white text-sky-700 border border-sky-500/25 hover:bg-sky-500/10 font-mono text-[11px] font-medium transition cursor-pointer"
            >
              + {tag}
            </button>
          ))}
        </div>

        {/* SMS Body */}
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">SMS Body</label>
          <textarea
            rows={3}
            value={current.sms_body}
            onChange={(e) => updateTpl(activeKey, { sms_body: e.target.value })}
            placeholder={
              isBn ? 'এখানে অটোমেটিক SMS বার্তা লিখুন...' : 'Write your automated SMS message...'
            }
            className="w-full px-3.5 py-2.5 border border-slate-500/20 rounded-xl bg-white text-slate-900 leading-relaxed focus:outline-none focus:ring-2 focus:ring-sky-500/30"
          />
        </div>

        {/* Auto-Send Toggles */}
        <div className="flex flex-wrap gap-3 items-center pt-1">
          <label
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 cursor-pointer transition ${
              current.auto_send_sms
                ? 'border-emerald-500/40 bg-emerald-500/8 text-slate-900 font-semibold'
                : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(current.auto_send_sms)}
              onChange={(e) =>
                updateTpl(activeKey, { auto_send_sms: e.target.checked ? 1 : 0 })
              }
              className="rounded border-slate-300 accent-emerald-600"
            />
            <span>Auto SMS to {variant === 'customer' ? 'customer' : 'supplier'}</span>
          </label>

          <label
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 cursor-pointer transition ${
              current.auto_send_authority
                ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(current.auto_send_authority)}
              onChange={(e) =>
                updateTpl(activeKey, { auto_send_authority: e.target.checked ? 1 : 0 })
              }
              className="rounded border-slate-300 accent-sky-600"
            />
            <span>Auto SMS to authority numbers</span>
          </label>

          {Boolean(current.auto_send_authority) && (
            <input
              placeholder="017..., 018... (comma separated)"
              value={current.authority_numbers}
              onChange={(e) => updateTpl(activeKey, { authority_numbers: e.target.value })}
              className="px-3 py-2 border border-slate-500/20 rounded-xl bg-white min-w-[260px] focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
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
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn
                ? 'নোটিফিকেশন টেমপ্লেট (Notification Templates)'
                : 'Notification Templates'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'কাস্টমার (৫টি) ও সাপ্লায়ার (৫টি) অটোমেটিক SMS টেমপ্লেট পরিচালনা করুন'
                : 'Configure automated SMS templates for customers (5) and suppliers (5)'}
            </p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সব টেমপ্লেট সেভ করুন' : 'Save Templates'}
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'কাস্টমার টেমপ্লেট' : 'Customer Templates'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {CUSTOMER_TABS.length}
            </div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Users className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'সাপ্লায়ার টেমপ্লেট' : 'Supplier Templates'}
            </div>
            <div className="text-xl font-bold text-indigo-600 mt-0.5">
              {SUPPLIER_TABS.length}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'অটো SMS চালু' : 'Auto-SMS Enabled'}
            </div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">
              {autoEnabledCount} / {CUSTOMER_TABS.length + SUPPLIER_TABS.length}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <MessageSquare className="w-4 h-4" />
          </div>
        </div>
      </div>

      {message && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium rounded-2xl px-4 py-3">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium rounded-2xl px-4 py-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {renderTabSection(
        'customer',
        isBn ? 'কাস্টমার নোটিফিকেশন (৫টি ট্যাব)' : 'Customer Notifications (5 Tabs)',
        isBn
          ? 'বিক্রয়, পেমেন্ট রসিদ, বকেয়া রিমাইন্ডার ও কোটেশনের SMS বার্তা'
          : 'SMS messages sent on sales, payments, reminders, bookings, and quotations',
        CUSTOMER_TABS,
        custTab,
        setCustTab
      )}

      {renderTabSection(
        'supplier',
        isBn ? 'সাপ্লায়ার নোটিফিকেশন (৫টি ট্যাব)' : 'Supplier Notifications (5 Tabs)',
        isBn
          ? 'ক্রয় অর্ডার, পেমেন্ট প্রদান ও পণ্য গ্রহণের SMS বার্তা'
          : 'SMS messages sent for purchase orders, payments paid, and stock receipts',
        SUPPLIER_TABS,
        supTab,
        setSupTab
      )}
    </form>
  );
}

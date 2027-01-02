import React from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { DataTablePagination, DataTableToolbar } from '../../../components/ui/DataTableToolbar';

export function MetaShell({
  title,
  subtitle,
  icon,
  iconClass,
  count,
  search,
  onSearch,
  onAdd,
  addLabel,
  pageSize,
  onPageSizeChange,
  page,
  onPageChange,
  exportConfig,
  children,
}: {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconClass: string;
  count: number;
  search: string;
  onSearch: (v: string) => void;
  onAdd: () => void;
  addLabel: string;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  page: number;
  onPageChange: (p: number) => void;
  exportConfig: NonNullable<React.ComponentProps<typeof DataTableToolbar>['exportConfig']>;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${iconClass}`}>
            {icon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">{title}</h1>
              <span className="px-2 py-0.5 rounded-full bg-slate-500/10 text-[11px] font-semibold ss-num">
                {count}
              </span>
            </div>
            <p className="text-xs opacity-60">{subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAdd}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl hover:brightness-110 text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>{addLabel}</span>
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <DataTableToolbar
          search={search}
          onSearchChange={onSearch}
          pageSize={pageSize}
          onPageSizeChange={onPageSizeChange}
          exportConfig={exportConfig}
        />

        <div className="overflow-x-auto rounded-xl border border-slate-500/15 ss-thin-scroll">
          {children}
        </div>

        <DataTablePagination
          total={count}
          page={page}
          pageSize={pageSize}
          onPageChange={onPageChange}
        />
      </div>
    </div>
  );
}

export function ActionButtons({
  isBn,
  onEdit,
  onDelete,
}: {
  isBn: boolean;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <td className="py-3 px-4 text-right no-print whitespace-nowrap">
      <div className="inline-flex items-center gap-1">
        <button
          type="button"
          onClick={onEdit}
          className="p-1.5 rounded-lg bg-sky-500/10 text-sky-600 hover:bg-sky-500/20 transition-colors cursor-pointer"
          title={isBn ? 'এডিট করুন' : 'Edit'}
        >
          <Pencil className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="p-1.5 rounded-lg bg-rose-500/10 text-rose-600 hover:bg-rose-500/20 transition-colors cursor-pointer"
          title={isBn ? 'ডিলিট' : 'Delete'}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </td>
  );
}

export function ModalInput({
  label,
  value,
  onChange,
  type = 'text',
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block font-semibold opacity-75 mb-1.5">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        className={`w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none ${
          type === 'number' ? 'ss-num' : ''
        }`}
      />
    </div>
  );
}

export function ModalActions({ isBn, onClose }: { isBn: boolean; onClose: () => void }) {
  return (
    <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
      <button
        type="button"
        onClick={onClose}
        className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
      >
        {isBn ? 'বন্ধ করুন' : 'Cancel'}
      </button>
      <button
        type="submit"
        style={{
          backgroundColor: 'var(--ss-accent)',
          color: 'var(--ss-sidebar-active-text)',
        }}
        className="px-4 py-2 rounded-xl hover:brightness-110 font-semibold cursor-pointer"
      >
        {isBn ? 'সেভ করুন' : 'Save'}
      </button>
    </div>
  );
}

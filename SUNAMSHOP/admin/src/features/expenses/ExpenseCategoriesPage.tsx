import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderTree, Layers, Plus, Tag } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { Can } from '../../lib/permissions';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import type { ExpenseCategoryRow } from './types';
import { ExpenseCategoriesTable } from './components/ExpenseCategoriesTable';
import { ExpenseCategoryModals } from './components/ExpenseCategoryModals';

export function ExpenseCategoriesPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'main' | 'sub'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<ExpenseCategoryRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExpenseCategoryRow | null>(null);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-expense-categories'],
    queryFn: () =>
      apiRequest<{
        categories: ExpenseCategoryRow[];
        parents: ExpenseCategoryRow[];
      }>('/expenses/categories'),
  });

  const rows = useMemo(() => data?.categories ?? [], [data]);
  const parents = useMemo(() => data?.parents ?? [], [data]);

  const stats = useMemo(() => {
    const mainCount = rows.filter((c) => c.parent_id === 0).length;
    const subCount = rows.filter((c) => c.parent_id > 0).length;
    return { total: rows.length, mainCount, subCount };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((c) => {
      if (kindFilter === 'main' && c.parent_id > 0) return false;
      if (kindFilter === 'sub' && c.parent_id === 0) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.code ?? '').toLowerCase().includes(q) ||
        (c.parent_name ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, kindFilter]);

  const pagedRows = paginateRows(filteredRows);

  const openNew = () => {
    setEditTarget(null);
    setModalOpen(true);
  };

  const openEdit = (c: ExpenseCategoryRow) => {
    setEditTarget(c);
    setModalOpen(true);
  };

  const columns = [
    { key: 'name', label: isBn ? 'ক্যাটাগরির নাম' : 'Category Name' },
    { key: 'code', label: isBn ? 'ক্যাটাগরি কোড' : 'Category Code' },
    { key: 'parent', label: isBn ? 'মূল ক্যাটাগরি' : 'Parent Category' },
    { key: 'actions', label: isBn ? 'অ্যাকশন' : 'Actions' },
  ];

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          >
            <FolderTree className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isBn ? 'খরচের ক্যাটাগরি (Expense Categories)' : 'Expense Categories'}
            </h1>
            <p className="text-xs opacity-65 mt-0.5">
              {isBn
                ? 'মূল ক্যাটাগরি ও সাব-ক্যাটাগরি ব্যবস্থাপনা'
                : 'Organize operating expenses into parent categories & sub-categories'}
            </p>
          </div>
        </div>

        <Can permission="expense.create">
          <button
            type="button"
            onClick={openNew}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{isBn ? 'ক্যাটাগরি যোগ করুন' : 'Add Category'}</span>
          </button>
        </Can>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট ক্যাটাগরি' : 'Total Categories'}
            </p>
            <p className="text-xl font-bold mt-1 ss-num">{stats.total}</p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <FolderTree className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মূল ক্যাটাগরি' : 'Main Categories'}
            </p>
            <p className="text-xl font-bold mt-1 text-emerald-600 ss-num">{stats.mainCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Tag className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'সাব-ক্যাটাগরি' : 'Sub-Categories'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{stats.subCount}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-500/8 border border-slate-500/12 text-xs">
            {(
              [
                { id: 'all', label: isBn ? `সব (${stats.total})` : `All (${stats.total})` },
                { id: 'main', label: isBn ? `মূল ক্যাটাগরি (${stats.mainCount})` : `Main (${stats.mainCount})` },
                { id: 'sub', label: isBn ? `সাব-ক্যাটাগরি (${stats.subCount})` : `Sub (${stats.subCount})` },
              ] as const
            ).map((opt) => {
              const active = kindFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setKindFilter(opt.id);
                    setPage(1);
                  }}
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }
                      : undefined
                  }
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all cursor-pointer ${
                    active ? 'shadow-2xs' : 'opacity-70 hover:opacity-100 hover:bg-slate-500/10'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <DataTableToolbar
          search={search}
          onSearchChange={(val) => {
            setSearch(val);
            setPage(1);
          }}
          pageSize={pageSize}
          onPageSizeChange={setPageSize}
          columns={columns}
          hiddenColumns={hiddenCols}
          onToggleColumn={toggleColumn}
          searchPlaceholder={isBn ? 'নাম বা কোড দিয়ে খুঁজুন...' : 'Search name or code...'}
          exportConfig={{
            filename: 'expense-categories',
            title: isBn ? 'খরচের ক্যাটাগরি' : 'Expense Categories',
            headers: [
              isBn ? 'ক্যাটাগরির নাম' : 'Category Name',
              isBn ? 'কোড' : 'Code',
              isBn ? 'মূল ক্যাটাগরি' : 'Parent Category',
            ],
            rows: filteredRows.map((c) => [c.name, c.code ?? '', c.parent_name ?? '—']),
          }}
        />

        <ExpenseCategoriesTable
          isBn={isBn}
          isLoading={isLoading}
          pagedRows={pagedRows}
          isColVisible={isColVisible}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
        />

        <DataTablePagination
          total={filteredRows.length}
          pageSize={pageSize}
          page={page}
          onPageChange={setPage}
        />
      </div>

      <ExpenseCategoryModals
        isBn={isBn}
        modalOpen={modalOpen}
        editTarget={editTarget}
        deleteTarget={deleteTarget}
        parents={parents}
        onCloseModal={() => setModalOpen(false)}
        onCloseDelete={() => setDeleteTarget(null)}
        onRefresh={async () => {
          await qc.invalidateQueries({ queryKey: ['admin-expense-categories'] });
        }}
      />
    </div>
  );
}

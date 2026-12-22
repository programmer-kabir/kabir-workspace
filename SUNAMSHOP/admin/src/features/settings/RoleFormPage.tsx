import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  ArrowLeft,
  CheckSquare,
  KeyRound,
  Loader2,
  Save,
  Search,
  ShieldCheck,
  Square,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface PermissionItem {
  id: number;
  name: string;
  group_name: string;
  label: string;
}

export function RoleFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  const { data, isLoading } = useQuery({
    queryKey: ['admin-role-form', id ?? 'new'],
    queryFn: () =>
      apiRequest<{
        role?: { id: number; display_name: string; permission_ids: number[]; is_system: number };
        permissions: PermissionItem[];
      }>(isEdit ? `/settings/roles?id=${id}` : '/settings/roles'),
  });

  const [displayName, setDisplayName] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [permSearch, setPermSearch] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const allPermissions = data?.permissions ?? [];

  const grouped = useMemo(() => {
    const q = permSearch.trim().toLowerCase();
    const map = new Map<string, PermissionItem[]>();
    for (const p of allPermissions) {
      if (q && !`${p.group_name} ${p.label} ${p.name}`.toLowerCase().includes(q)) {
        continue;
      }
      const list = map.get(p.group_name) ?? [];
      list.push(p);
      map.set(p.group_name, list);
    }
    return Array.from(map.entries());
  }, [allPermissions, permSearch]);

  useEffect(() => {
    if (isEdit && data?.role) {
      setDisplayName(data.role.display_name);
      setSelectedIds(data.role.permission_ids ?? []);
    } else if (!isEdit && data?.permissions?.length && selectedIds.length === 0) {
      const defaults = data.permissions
        .filter((p) => p.name === 'home.view' || p.name === 'selling_price_group.view')
        .map((p) => p.id);
      if (defaults.length > 0) setSelectedIds(defaults);
    }
  }, [isEdit, data]);

  const togglePerm = (pid: number) => {
    setSelectedIds((prev) =>
      prev.includes(pid) ? prev.filter((x) => x !== pid) : [...prev, pid]
    );
  };

  const toggleGroup = (items: PermissionItem[]) => {
    const ids = items.map((i) => i.id);
    const allChecked = ids.every((i) => selectedIds.includes(i));
    if (allChecked) {
      setSelectedIds((prev) => prev.filter((x) => !ids.includes(x)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    }
  };

  const selectAllGlobal = () => {
    setSelectedIds(allPermissions.map((p) => p.id));
  };

  const clearAllGlobal = () => {
    setSelectedIds([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      await apiRequest(isEdit ? `/settings/roles?id=${id}` : '/settings/roles', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          display_name: displayName,
          permission_ids: selectedIds,
        }),
      });
      await queryClient.invalidateQueries({ queryKey: ['admin-roles'] });
      navigate('/roles');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save role.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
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
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isEdit
                ? isBn
                  ? 'ভূমিকা এডিট করুন (Edit Role)'
                  : 'Edit Role'
                : isBn
                  ? 'নতুন ভূমিকা যোগ করুন (Add Role)'
                  : 'Add Role'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'রোলের নাম এবং প্রাসঙ্গিক পারমিশন গ্রুপগুলো নির্বাচন করুন'
                : 'Define the role name and assign granular access permissions'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/roles')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          {isBn ? 'ফিরে যান' : 'Back to Roles'}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Role Name & Permissions Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-500/12 pb-4">
          <div className="w-full max-w-md">
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              Role Name *
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
              placeholder="e.g. Cashier / Branch Manager"
              className="w-full px-3.5 py-2 text-xs border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-700 text-xs font-semibold">
              <KeyRound className="w-3.5 h-3.5" />
              {selectedIds.length} / {allPermissions.length} {isBn ? 'নির্বাচিত' : 'selected'}
            </span>
            <button
              type="button"
              onClick={selectAllGlobal}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
              {isBn ? 'সব বাছাই করুন' : 'Select All'}
            </button>
            <button
              type="button"
              onClick={clearAllGlobal}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-600 hover:bg-slate-500/8 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 text-slate-400" />
              {isBn ? 'সব বাতিল' : 'Clear All'}
            </button>
          </div>
        </div>

        {/* Permission Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-800">
            Permissions ({grouped.length} {isBn ? 'টি গ্রুপ' : 'Groups'})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={permSearch}
              onChange={(e) => setPermSearch(e.target.value)}
              placeholder={isBn ? 'পারমিশন বা গ্রুপ খুঁজুন...' : 'Filter permissions or group...'}
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-500/20 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/30"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="py-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{isBn ? 'পারমিশন লোড হচ্ছে...' : 'Loading permissions...'}</span>
          </div>
        ) : grouped.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 border border-slate-500/15 rounded-xl">
            {isBn ? 'কোনো ম্যাচিং পারমিশন পাওয়া যায়নি।' : 'No matching permissions found.'}
          </div>
        ) : (
          <div className="divide-y divide-slate-500/12 border border-slate-500/15 rounded-2xl overflow-hidden">
            {grouped.map(([groupName, items]) => {
              const groupSelectedCount = items.filter((i) => selectedIds.includes(i.id)).length;
              const allSelected = groupSelectedCount === items.length;
              return (
                <div
                  key={groupName}
                  className="p-4 bg-white grid grid-cols-1 md:grid-cols-12 gap-3.5 items-start hover:bg-slate-500/3 transition-colors"
                >
                  <div className="md:col-span-3 flex items-center justify-between md:block space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-slate-900">{groupName}</h4>
                      <span className="px-1.5 py-0.5 rounded-md bg-slate-500/10 text-slate-600 text-[10px] font-semibold">
                        {groupSelectedCount}/{items.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleGroup(items)}
                      className="text-[11px] font-semibold text-sky-700 hover:underline cursor-pointer"
                    >
                      {allSelected
                        ? isBn
                          ? 'সব আনচেক করুন'
                          : 'Deselect all'
                        : isBn
                          ? 'গ্রুপের সব দিন'
                          : 'Select all'}
                    </button>
                  </div>

                  <div className="md:col-span-9 flex flex-wrap gap-2">
                    {items.map((perm) => {
                      const checked = selectedIds.includes(perm.id);
                      return (
                        <label
                          key={perm.id}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs cursor-pointer transition ${
                            checked
                              ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                              : 'border-slate-500/15 bg-slate-500/4 text-slate-600 hover:bg-slate-500/8'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => togglePerm(perm.id)}
                            className="rounded border-slate-300 accent-sky-600"
                          />
                          <span>{perm.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={() => navigate('/roles')}
            className="px-4 py-2.5 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {submitting
              ? isBn
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Saving...'
              : isEdit
                ? isBn
                  ? 'রোল আপডেট করুন'
                  : 'Update Role'
                : isBn
                  ? 'রোল সেভ করুন'
                  : 'Save Role'}
          </button>
        </div>
      </div>
    </form>
  );
}

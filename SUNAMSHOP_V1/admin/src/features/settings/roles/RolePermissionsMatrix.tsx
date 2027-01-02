import { Loader2, Search } from 'lucide-react';

export interface PermissionItem {
  id: number;
  name: string;
  group_name: string;
  label: string;
}

interface RolePermissionsMatrixProps {
  isBn: boolean;
  isLoading: boolean;
  grouped: [string, PermissionItem[]][];
  selectedIds: number[];
  permSearch: string;
  setPermSearch: (val: string) => void;
  onToggleGroup: (items: PermissionItem[]) => void;
  onTogglePerm: (id: number) => void;
}

export function RolePermissionsMatrix({
  isBn,
  isLoading,
  grouped,
  selectedIds,
  permSearch,
  setPermSearch,
  onToggleGroup,
  onTogglePerm,
}: RolePermissionsMatrixProps) {
  return (
    <>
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
                    onClick={() => onToggleGroup(items)}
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
                          onChange={() => onTogglePerm(perm.id)}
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
    </>
  );
}

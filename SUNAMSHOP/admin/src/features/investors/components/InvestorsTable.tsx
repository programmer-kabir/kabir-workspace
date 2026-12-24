import { Landmark, Loader2 } from 'lucide-react';
import {
  DataTablePagination,
  DataTableToolbar,
} from '../../../components/ui/DataTableToolbar';
import type { InvestorRow } from '../types';
import { InvestorTableRow } from './InvestorTableRow';

interface InvestorsTableProps {
  isBn: boolean;
  isLoading: boolean;
  statusFilter: string;
  onStatusChange: (status: string) => void;
  statusTabs: { key: string; label: string }[];
  search: string;
  onSearchChange: (q: string) => void;
  pageSize: number;
  onPageSizeChange: (n: number) => void;
  page: number;
  onPageChange: (p: number) => void;
  columns: { key: string; label: string }[];
  hiddenCols: string[];
  onToggleColumn: (key: string) => void;
  isColVisible: (key: string) => boolean;
  investors: InvestorRow[];
  paginatedRows: InvestorRow[];
  photoVersion: number;
  actionLoading: boolean;
  onViewDetail: (row: InvestorRow) => void;
  onApprovePending: (row: InvestorRow) => void;
  onEditOrConfirm: (row: InvestorRow, mode: 'edit' | 'confirm_lead') => void;
  onReject: (row: InvestorRow) => void;
  onRevert: (row: InvestorRow) => void;
  onDelete: (row: InvestorRow) => void;
}

export function InvestorsTable({
  isBn,
  isLoading,
  statusFilter,
  onStatusChange,
  statusTabs,
  search,
  onSearchChange,
  pageSize,
  onPageSizeChange,
  page,
  onPageChange,
  columns,
  hiddenCols,
  onToggleColumn,
  isColVisible,
  investors,
  paginatedRows,
  photoVersion,
  actionLoading,
  onViewDetail,
  onApprovePending,
  onEditOrConfirm,
  onReject,
  onRevert,
  onDelete,
}: InvestorsTableProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-500/12 pb-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-500/8 p-1">
          {statusTabs.map((pill) => {
            const active = statusFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => onStatusChange(pill.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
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
                {pill.label}
              </button>
            );
          })}
        </div>
      </div>

      <DataTableToolbar
        search={search}
        onSearchChange={onSearchChange}
        pageSize={pageSize}
        onPageSizeChange={onPageSizeChange}
        columns={columns}
        hiddenColumns={hiddenCols}
        onToggleColumn={onToggleColumn}
        searchPlaceholder={
          isBn
            ? 'নাম, মোবাইল, NID, SSM-কোড বা TX আইডি খুঁজুন...'
            : 'Search name, mobile, NID, slot code or TX...'
        }
        exportConfig={{
          filename: 'sunamshop-investors',
          title: 'Investors & 100-Family Shares',
          headers: ['Slot Code', 'Name', 'Phone', 'NID', 'Address', 'Nominee', 'Payment', 'Status'],
          rows: investors.map((r) => [
            r.slot_code ?? 'WAITLIST',
            r.full_name,
            r.phone,
            r.nid_number || '-',
            r.address,
            r.nominee_name ? `${r.nominee_name} (${r.nominee_relation})` : '-',
            r.transaction_id ? `${r.payment_method} (${r.transaction_id})` : '-',
            r.status,
          ]),
        }}
      />

      <div className="overflow-x-auto rounded-xl border border-slate-500/15">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-500/15 bg-slate-500/8 text-slate-600 uppercase tracking-wider text-[10px]">
              {isColVisible('slot') && (
                <th className="py-3 px-3.5 font-semibold">{isBn ? 'স্লট / আইডি' : 'Slot ID'}</th>
              )}
              {isColVisible('investor') && (
                <th className="py-3 px-3 font-semibold">{isBn ? 'বিনিয়োগকারী' : 'Investor'}</th>
              )}
              {isColVisible('contact') && (
                <th className="py-3 px-3 font-semibold">{isBn ? 'ফোন ও ঠিকানা' : 'Contact'}</th>
              )}
              {isColVisible('nid') && <th className="py-3 px-3 font-semibold">NID / Nominee</th>}
              {isColVisible('payment') && (
                <th className="py-3 px-3 font-semibold">{isBn ? 'পেমেন্ট' : 'Payment'}</th>
              )}
              {isColVisible('notes') && (
                <th className="py-3 px-3 font-semibold">{isBn ? 'ফলো-আপ' : 'Notes'}</th>
              )}
              {isColVisible('status') && (
                <th className="py-3 px-3 font-semibold">{isBn ? 'অবস্থা' : 'Status'}</th>
              )}
              <th className="py-3 px-3.5 font-semibold text-right no-print">
                {isBn ? 'অ্যাকশন' : 'Actions'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-500/12">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-500">
                  <div className="inline-flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isBn ? 'লোড হচ্ছে...' : 'Loading investors...'}</span>
                  </div>
                </td>
              </tr>
            ) : paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <Landmark className="w-7 h-7 text-slate-300" />
                    <div className="text-slate-600 font-medium">
                      {isBn ? 'কোনো ইনভেস্টর বা ওয়েটলিস্ট পাওয়া যায়নি।' : 'No investors or waitlist entries found.'}
                    </div>
                  </div>
                </td>
              </tr>
            ) : (
              paginatedRows.map((row) => (
                <InvestorTableRow
                  key={row.id}
                  row={row}
                  isBn={isBn}
                  photoVersion={photoVersion}
                  actionLoading={actionLoading}
                  isColVisible={isColVisible}
                  onViewDetail={onViewDetail}
                  onApprovePending={onApprovePending}
                  onEditOrConfirm={onEditOrConfirm}
                  onReject={onReject}
                  onRevert={onRevert}
                  onDelete={onDelete}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <DataTablePagination
        total={investors.length}
        page={page}
        pageSize={pageSize}
        onPageChange={onPageChange}
      />
    </div>
  );
}

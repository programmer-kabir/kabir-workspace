import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import type { InvestorRow, SummaryData } from './types';
import { InvestorsKpiHeader } from './components/InvestorsKpiHeader';
import { InvestorsTable } from './components/InvestorsTable';
import { InvestorEntryModal } from './components/InvestorEntryModal';
import type { EntryMode } from './components/InvestorEntryFields';
import { InvestorDetailModal } from './components/InvestorDetailModal';
import { InvestorActionModals } from './components/InvestorActionModals';
import { ShareSettingsModal } from './components/ShareSettingsModal';

export function InvestorsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [pageError, setPageError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [photoVersion, setPhotoVersion] = useState(0);
  const [actionLoading, setActionLoading] = useState(false);

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryMode, setEntryMode] = useState<EntryMode>('lead');
  const [activeRow, setActiveRow] = useState<InvestorRow | null>(null);

  const [detailRow, setDetailRow] = useState<InvestorRow | null>(null);
  const [rejectRow, setRejectRow] = useState<InvestorRow | null>(null);
  const [deleteRow, setDeleteRow] = useState<InvestorRow | null>(null);
  const [revertRow, setRevertRow] = useState<InvestorRow | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsInitial, setSettingsInitial] = useState<SummaryData | null>(null);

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
    queryKey: ['admin-investors', statusFilter, search],
    queryFn: () =>
      apiRequest<{ summary: SummaryData; investors: InvestorRow[] }>(
        `/investors/index?status=${encodeURIComponent(statusFilter)}&q=${encodeURIComponent(search)}`
      ),
  });

  const summary = data?.summary;
  const investors = data?.investors ?? [];
  const paginatedRows = paginateRows(investors);

  const columns = [
    { key: 'slot', label: isBn ? 'স্লট / আইডি' : 'Slot' },
    { key: 'investor', label: isBn ? 'বিনিয়োগকারীর নাম' : 'Investor / Family' },
    { key: 'contact', label: isBn ? 'ফোন ও ঠিকানা' : 'Contact & Address' },
    { key: 'nid', label: 'NID / Nominee' },
    { key: 'payment', label: isBn ? 'পেমেন্ট' : 'Payment' },
    { key: 'notes', label: isBn ? 'ফলো-আপ' : 'Notes' },
    { key: 'status', label: isBn ? 'অবস্থা' : 'Status' },
  ];

  const statusTabs = useMemo(
    () => [
      { key: 'all', label: isBn ? 'সব' : 'All' },
      {
        key: 'approved',
        label: isBn
          ? `কনফার্মড (${summary?.approved_slots ?? 0}/${summary?.total_slots ?? 100})`
          : `Approved (${summary?.approved_slots ?? 0}/${summary?.total_slots ?? 100})`,
      },
      {
        key: 'pending',
        label: isBn
          ? `পেন্ডিং (${summary?.active_pending_slots ?? 0})`
          : `Pending (${summary?.active_pending_slots ?? 0})`,
      },
      {
        key: 'lead',
        label: isBn
          ? `ওয়েটলিস্ট / আগ্রহী (${summary?.lead_count ?? 0})`
          : `Waitlist (${summary?.lead_count ?? 0})`,
      },
      {
        key: 'rejected',
        label: isBn ? `বাতিল (${summary?.rejected_count ?? 0})` : `Rejected (${summary?.rejected_count ?? 0})`,
      },
      {
        key: 'expired',
        label: isBn ? `মেয়াদোত্তীর্ণ (${summary?.expired_count ?? 0})` : `Expired (${summary?.expired_count ?? 0})`,
      },
    ],
    [isBn, summary]
  );

  const refreshInvestors = async () => {
    await qc.invalidateQueries({ queryKey: ['admin-investors'] });
  };

  const openAddModal = (mode: 'lead' | 'approved') => {
    setActiveRow(null);
    setEntryMode(mode);
    setEntryModalOpen(true);
  };

  const openEditOrConfirmModal = (row: InvestorRow, mode: 'edit' | 'confirm_lead') => {
    setActiveRow(row);
    setEntryMode(mode);
    setEntryModalOpen(true);
  };

  const openSettingsModal = async () => {
    setPageError(null);
    try {
      const s = await apiRequest<SummaryData>('/investors/settings');
      setSettingsInitial(s);
      setSettingsOpen(true);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to load settings.');
    }
  };

  const handleApprovePending = async (row: InvestorRow) => {
    setPageError(null);
    setSuccessMsg(null);
    setActionLoading(true);
    try {
      const res = await apiRequest<{ message: string }>('/investors/confirm', {
        method: 'POST',
        body: JSON.stringify({ action: 'approve_pending', investor_id: row.id }),
      });
      setSuccessMsg(res.message);
      await refreshInvestors();
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to approve investor.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <InvestorsKpiHeader
        isBn={isBn}
        summary={summary}
        onOpenSettings={() => void openSettingsModal()}
        onOpenAdd={openAddModal}
      />

      {successMsg && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {pageError && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      <InvestorsTable
        isBn={isBn}
        isLoading={isLoading}
        statusFilter={statusFilter}
        onStatusChange={(st) => {
          setStatusFilter(st);
          setPage(1);
        }}
        statusTabs={statusTabs}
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
        page={page}
        onPageChange={setPage}
        columns={columns}
        hiddenCols={hiddenCols}
        onToggleColumn={toggleColumn}
        isColVisible={isColVisible}
        investors={investors}
        paginatedRows={paginatedRows}
        photoVersion={photoVersion}
        actionLoading={actionLoading}
        onViewDetail={setDetailRow}
        onApprovePending={(row) => void handleApprovePending(row)}
        onEditOrConfirm={openEditOrConfirmModal}
        onReject={setRejectRow}
        onRevert={setRevertRow}
        onDelete={setDeleteRow}
      />

      <InvestorEntryModal
        open={entryModalOpen}
        entryMode={entryMode}
        activeRow={activeRow}
        isBn={isBn}
        onClose={() => setEntryModalOpen(false)}
        onSaved={(msg) => {
          setSuccessMsg(msg);
          setPhotoVersion((v) => v + 1);
        }}
        onRefresh={refreshInvestors}
      />

      <InvestorDetailModal
        detailRow={detailRow}
        isBn={isBn}
        onClose={() => setDetailRow(null)}
        onError={setPageError}
      />

      <InvestorActionModals
        isBn={isBn}
        rejectRow={rejectRow}
        deleteRow={deleteRow}
        revertRow={revertRow}
        onCloseReject={() => setRejectRow(null)}
        onCloseDelete={() => setDeleteRow(null)}
        onCloseRevert={() => setRevertRow(null)}
        onSuccess={setSuccessMsg}
        onError={setPageError}
        onRefresh={refreshInvestors}
      />

      <ShareSettingsModal
        open={settingsOpen}
        isBn={isBn}
        initialData={settingsInitial}
        onClose={() => setSettingsOpen(false)}
        onSaved={setSuccessMsg}
        onRefresh={refreshInvestors}
      />
    </div>
  );
}

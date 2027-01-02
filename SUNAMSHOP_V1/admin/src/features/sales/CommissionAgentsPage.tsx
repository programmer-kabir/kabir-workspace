import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, Award, Plus } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import {
  DataTablePagination,
  DataTableToolbar,
  useDataTableState,
} from '../../components/ui/DataTableToolbar';
import {
  getAgentColumns,
  getAgentExportConfig,
  type AgentRow,
} from './agents/commissionAgentsTypes';
import { CommissionAgentsTable } from './agents/CommissionAgentsTable';
import { CommissionAgentsKpiStrip } from './agents/CommissionAgentsKpiStrip';
import { CommissionAgentFormModal } from './agents/CommissionAgentFormModal';
import { CommissionAgentDeleteModal } from './agents/CommissionAgentDeleteModal';

export function CommissionAgentsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [prefix, setPrefix] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [address, setAddress] = useState('');
  const [cmmsnPercent, setCmmsnPercent] = useState('0');
  const [saving, setSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AgentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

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
    queryKey: ['admin-commission-agents'],
    queryFn: () => apiRequest<{ agents: AgentRow[] }>('/settings/commission-agents'),
  });

  const rows = data?.agents ?? [];

  const avgCommission = rows.length
    ? (rows.reduce((sum, a) => sum + Number(a.cmmsn_percent || 0), 0) / rows.length).toFixed(2)
    : '0.00';
  const maxCommission = rows.length
    ? Math.max(...rows.map((a) => Number(a.cmmsn_percent || 0))).toFixed(2)
    : '0.00';

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((a) =>
      `${a.name} ${a.email ?? ''} ${a.contact_no ?? ''} ${a.address ?? ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [rows, search]);

  const paginatedRows = paginateRows(filteredRows);
  const columns = getAgentColumns(isBn);

  const openNew = () => {
    setEditId(null);
    setModalError(null);
    setPrefix('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setContactNo('');
    setAddress('');
    setCmmsnPercent('0');
    setModalOpen(true);
  };

  const openEdit = (a: AgentRow) => {
    setEditId(a.id);
    setModalError(null);
    setPrefix(a.prefix ?? '');
    setFirstName(a.first_name);
    setLastName(a.last_name ?? '');
    setEmail(a.email ?? '');
    setContactNo(a.contact_no ?? '');
    setAddress(a.address ?? '');
    setCmmsnPercent(String(a.cmmsn_percent ?? 0));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSaving(true);
    try {
      const body = {
        prefix,
        first_name: firstName,
        last_name: lastName,
        email,
        contact_no: contactNo,
        address,
        cmmsn_percent: Number(cmmsnPercent || 0),
      };
      if (editId) {
        await apiRequest(`/settings/commission-agents?id=${editId}`, {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      } else {
        await apiRequest('/settings/commission-agents', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
      setModalOpen(false);
      await qc.invalidateQueries({ queryKey: ['admin-commission-agents'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save commission agent.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setPageError(null);
    try {
      await apiRequest(`/settings/commission-agents?id=${deleteTarget.id}`, { method: 'DELETE' });
      await qc.invalidateQueries({ queryKey: ['admin-commission-agents'] });
      setDeleteTarget(null);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'Failed to delete commission agent.');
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
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">
              {isBn
                ? 'সেলস কমিশন এজেন্ট (Sales Commission Agents)'
                : 'Sales Commission Agents'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? 'বিক্রয় প্রতিনিধির কমিশন হার (%) ও প্রোফাইল ব্যবস্থাপনা করুন'
                : 'Manage sales representatives and their commission percentage rates'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
        >
          <Plus className="w-4 h-4" />
          {isBn ? 'নতুন এজেন্ট যোগ করুন' : 'Add Commission Agent'}
        </button>
      </div>

      <CommissionAgentsKpiStrip
        isBn={isBn}
        totalAgents={rows.length}
        avgCommission={avgCommission}
        maxCommission={maxCommission}
      />

      {pageError && (
        <div className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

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
            isBn
              ? 'এজেন্টের নাম, মোবাইল বা ইমেইল খুঁজুন...'
              : 'Search agent name, email, or phone...'
          }
          exportConfig={getAgentExportConfig(filteredRows)}
        />

        <CommissionAgentsTable
          isBn={isBn}
          isLoading={isLoading}
          paginatedRows={paginatedRows}
          isColVisible={isColVisible}
          onAddNew={openNew}
          onEdit={openEdit}
          onDelete={setDeleteTarget}
        />

        <DataTablePagination
          total={filteredRows.length}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      </div>

      <CommissionAgentFormModal
        isBn={isBn}
        open={modalOpen}
        editId={editId}
        modalError={modalError}
        prefix={prefix}
        setPrefix={setPrefix}
        firstName={firstName}
        setFirstName={setFirstName}
        lastName={lastName}
        setLastName={setLastName}
        email={email}
        setEmail={setEmail}
        contactNo={contactNo}
        setContactNo={setContactNo}
        address={address}
        setAddress={setAddress}
        cmmsnPercent={cmmsnPercent}
        setCmmsnPercent={setCmmsnPercent}
        saving={saving}
        onClose={() => setModalOpen(false)}
        onSubmit={(e) => void handleSave(e)}
      />

      <CommissionAgentDeleteModal
        isBn={isBn}
        deleteTarget={deleteTarget}
        deleting={deleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}

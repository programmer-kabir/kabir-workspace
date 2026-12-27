import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import {
  contactToFormState,
  createEmptyContactForm,
  DEFAULT_HIDDEN_CONTACT_COLS,
  type ContactFormState,
  type ContactRow,
  type StaffUserOption,
} from './list/contactsListTypes';
import { ContactsFilterAndKpis } from './list/ContactsFilterAndKpis';
import { ContactsTableSection } from './list/ContactsTableSection';
import { ContactFormModal } from './list/ContactFormModal';
import { ContactSmsModal } from './list/ContactSmsModal';
import { ContactPayModal } from './list/ContactPayModal';

export type { ContactRow };

export function ContactsListPage({ defaultType }: { defaultType?: 'customer' | 'supplier' } = {}) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get('type');
  const contactType =
    typeParam === 'supplier' ? 'supplier' : typeParam === 'customer' ? 'customer' : (defaultType ?? 'customer');
  const isSupplier = contactType === 'supplier';
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [groupFilter, setGroupFilter] = useState('');
  const [dueFilter, setDueFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25, DEFAULT_HIDDEN_CONTACT_COLS);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContactRow | null>(null);
  const [payTarget, setPayTarget] = useState<ContactRow | null>(null);
  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const { toast, clear, success: showToastSuccess } = useLuxuryToast();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Clear stale row selection when switching type, search, or filters
  useEffect(() => {
    setSelectedIds([]);
  }, [contactType, search, groupFilter, dueFilter, statusFilter, assignedFilter]);

  // Reset filters & page when switching between customers and suppliers
  useEffect(() => {
    setGroupFilter('');
    setDueFilter('');
    setStatusFilter('');
    setAssignedFilter('');
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contactType]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview(null);
      return;
    }
    const url = URL.createObjectURL(imageFile);
    setImagePreview(url);
    return () => URL.revokeObjectURL(url);
  }, [imageFile]);

  const [smsOpen, setSmsOpen] = useState(false);
  const [smsMsg, setSmsMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [form, setForm] = useState<ContactFormState>(() => createEmptyContactForm(contactType));
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-contacts', contactType, search, groupFilter, statusFilter, assignedFilter],
    queryFn: () => {
      const qs = new URLSearchParams({
        type: contactType,
        search,
        group_id: groupFilter,
        status: statusFilter,
        assigned_to: assignedFilter,
      }).toString();
      return apiRequest<{
        contacts: ContactRow[];
        customer_groups: { id: number; name: string }[];
        staff_users?: StaffUserOption[];
      }>(`/contacts/list?${qs}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`/contacts/delete?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setErrorMsg(null);
      showToastSuccess(isBn ? 'কন্টাক্ট ডিলিট হয়েছে!' : 'Contact deleted.');
      void queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Delete failed.'),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: number; isActive: number }) =>
      apiRequest<{ message: string }>('/contacts/status', {
        method: 'POST',
        body: JSON.stringify({ id, is_active: isActive }),
      }),
    onSuccess: (res) => {
      setErrorMsg(null);
      showToastSuccess(res.message);
      void queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Status update failed.'),
  });

  const contacts = useMemo(() => {
    const list = data?.contacts ?? [];
    if (!dueFilter) return list;
    return list.filter((c) => {
      const due = isSupplier ? Number(c.purchase_due || 0) : Number(c.sell_due || 0);
      const retDue = isSupplier ? Number(c.purchase_return_due || 0) : Number(c.sell_return_due || 0);
      const adv = Number(c.advance_balance || 0);
      const opening = Number(c.opening_balance || 0);
      if (dueFilter === 'has_due') return due > 0.009;
      if (dueFilter === 'no_due') return due <= 0.009;
      if (dueFilter === 'return_due') return retDue > 0.009;
      if (dueFilter === 'advance') return adv > 0.009;
      if (dueFilter === 'opening') return Math.abs(opening) > 0.009;
      return true;
    });
  }, [data?.contacts, dueFilter, isSupplier]);

  const summary = useMemo(() => {
    const count = contacts.length;
    const dueCount = contacts.filter((c) => Number((isSupplier ? c.purchase_due : c.sell_due) || 0) > 0.009).length;
    const totalDue = contacts.reduce(
      (s, c) => s + Number((isSupplier ? c.purchase_due : c.sell_due) || 0),
      0
    );
    const totalAdvance = contacts.reduce((s, c) => s + Number(c.advance_balance || 0), 0);
    const totalOpening = contacts.reduce((s, c) => s + Number(c.opening_balance || 0), 0);
    return { count, dueCount, totalDue, totalAdvance, totalOpening };
  }, [contacts, isSupplier]);

  const activeFilterCount = [groupFilter, dueFilter, statusFilter, assignedFilter].filter(Boolean).length;
  const pagedContacts = paginateRows(contacts);

  const openCreate = () => {
    setEditing(null);
    setShowMoreInfo(false);
    setErrorMsg(null);
    setModalError(null);
    setForm(createEmptyContactForm(contactType));
    setCustomFields({});
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (c: ContactRow) => {
    setEditing(c);
    setImageFile(null);
    setShowMoreInfo(true);
    setErrorMsg(null);
    setModalError(null);
    setForm(contactToFormState(c));
    setCustomFields(c.custom_fields_json ?? {});
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setModalError(null);
    try {
      const payloadObj = { ...form, custom_fields: customFields };
      if (imageFile) {
        const fd = new FormData();
        fd.append('payload', JSON.stringify(payloadObj));
        fd.append('image', imageFile);
        await apiRequest(editing ? `/contacts/update?id=${editing.id}` : '/contacts/create', {
          method: 'POST',
          body: fd,
        });
      } else {
        await apiRequest(editing ? `/contacts/update?id=${editing.id}` : '/contacts/create', {
          method: editing ? 'PUT' : 'POST',
          body: JSON.stringify(payloadObj),
        });
      }
      setImageFile(null);
      showToastSuccess(
        editing
          ? isBn ? 'তথ্য সফলভাবে আপডেট হয়েছে!' : 'Contact updated successfully!'
          : isBn ? 'সফলভাবে যোগ করা হয়েছে!' : 'Contact added successfully!'
      );
      setModalOpen(false);
      setModalError(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to save contact.');
    } finally {
      setSaving(false);
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const permPrefix = isSupplier ? 'supplier' : 'customer';

  return (
    <div className="space-y-4">
      <ContactsFilterAndKpis
        isBn={isBn}
        isSupplier={isSupplier}
        permPrefix={permPrefix}
        summary={summary}
        showFilters={showFilters}
        onToggleFilters={() => setShowFilters((s) => !s)}
        activeFilterCount={activeFilterCount}
        selectedCount={selectedIds.length}
        onOpenSms={() => setSmsOpen(true)}
        onOpenCreate={openCreate}
        groupFilter={groupFilter}
        onGroupFilterChange={(val) => {
          setGroupFilter(val);
          setPage(1);
        }}
        dueFilter={dueFilter}
        onDueFilterChange={(val) => {
          setDueFilter(val);
          setPage(1);
        }}
        statusFilter={statusFilter}
        onStatusFilterChange={(val) => {
          setStatusFilter(val);
          setPage(1);
        }}
        assignedFilter={assignedFilter}
        onAssignedFilterChange={(val) => {
          setAssignedFilter(val);
          setPage(1);
        }}
        customerGroups={data?.customer_groups ?? []}
        staffUsers={data?.staff_users ?? []}
        onResetFilters={() => {
          setGroupFilter('');
          setDueFilter('');
          setStatusFilter('');
          setAssignedFilter('');
          setPage(1);
        }}
      />

      {smsMsg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-700 text-xs font-medium">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{smsMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <ContactsTableSection
        isBn={isBn}
        isLoading={isLoading}
        contactType={contactType}
        isSupplier={isSupplier}
        permPrefix={permPrefix}
        contacts={contacts}
        pagedContacts={pagedContacts}
        summary={summary}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        page={page}
        onPageChange={setPage}
        hiddenCols={hiddenCols}
        toggleColumn={toggleColumn}
        isColVisible={isColVisible}
        selectedIds={selectedIds}
        setSelectedIds={setSelectedIds}
        onToggleSelect={toggleSelect}
        onPay={(c) => setPayTarget(c)}
        onToggleActive={(c) =>
          statusMutation.mutate({
            id: c.id,
            isActive: Number(c.is_active ?? 1) === 1 ? 0 : 1,
          })
        }
        onEdit={openEdit}
        onDelete={(id) => deleteMutation.mutate(id)}
      />

      <ContactFormModal
        isBn={isBn}
        isSupplier={isSupplier}
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setModalError(null);
        }}
        errorMsg={modalError}
        editing={editing}
        form={form}
        setForm={setForm}
        showMoreInfo={showMoreInfo}
        setShowMoreInfo={setShowMoreInfo}
        customerGroups={data?.customer_groups ?? []}
        staffUsers={data?.staff_users ?? []}
        imagePreview={imagePreview}
        setImageFile={setImageFile}
        customFields={customFields}
        setCustomFields={setCustomFields}
        saving={saving}
        onSave={handleSave}
      />

      <ContactPayModal
        key={payTarget?.id ?? 'none'}
        isBn={isBn}
        isSupplier={isSupplier}
        contact={payTarget}
        onClose={() => setPayTarget(null)}
        onPaid={(msg) => {
          showToastSuccess(msg);
          void queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
          void queryClient.invalidateQueries({ queryKey: ['admin-contact-view'] });
          void queryClient.invalidateQueries({ queryKey: ['admin-register-status'] });
        }}
      />

      <ContactSmsModal
        isBn={isBn}
        open={smsOpen}
        onClose={() => setSmsOpen(false)}
        selectedIds={selectedIds}
        onResultMessage={setSmsMsg}
      />

      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}

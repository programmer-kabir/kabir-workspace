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
  EMPTY_CONTACT_FORM,
  type ContactFormState,
  type ContactRow,
} from './list/contactsListTypes';
import { ContactsFilterAndKpis } from './list/ContactsFilterAndKpis';
import { ContactsTableSection } from './list/ContactsTableSection';
import { ContactFormModal } from './list/ContactFormModal';
import { ContactSmsModal } from './list/ContactSmsModal';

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
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ContactRow | null>(null);
  const [showMoreInfo, setShowMoreInfo] = useState(false);
  const { toast, clear, success: showToastSuccess } = useLuxuryToast();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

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
  const [form, setForm] = useState<ContactFormState>(EMPTY_CONTACT_FORM);
  const [customFields, setCustomFields] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-contacts', contactType, search, groupFilter],
    queryFn: () =>
      apiRequest<{
        contacts: ContactRow[];
        customer_groups: { id: number; name: string }[];
      }>(
        `/contacts/list?type=${contactType}&search=${encodeURIComponent(search)}&group_id=${groupFilter}`
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => apiRequest(`/contacts/delete?id=${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    },
    onError: (err) => setErrorMsg(err instanceof Error ? err.message : 'Delete failed.'),
  });

  const contacts = useMemo(() => {
    const list = data?.contacts ?? [];
    if (!dueFilter) return list;
    return list.filter((c) => {
      const due = isSupplier ? Number(c.purchase_due || 0) : Number(c.sell_due || 0);
      return dueFilter === 'has_due' ? due > 0.009 : due <= 0.009;
    });
  }, [data?.contacts, dueFilter, isSupplier]);

  const summary = useMemo(() => {
    const count = contacts.length;
    const dueCount = contacts.filter((c) => (isSupplier ? c.purchase_due : c.sell_due) > 0.009).length;
    const totalDue = contacts.reduce(
      (s, c) => s + Number(isSupplier ? c.purchase_due : c.sell_due || 0),
      0
    );
    const totalAdvance = contacts.reduce((s, c) => s + Number(c.advance_balance || 0), 0);
    const totalOpening = contacts.reduce((s, c) => s + Number(c.opening_balance || 0), 0);
    return { count, dueCount, totalDue, totalAdvance, totalOpening };
  }, [contacts, isSupplier]);

  const activeFilterCount = [groupFilter, dueFilter].filter(Boolean).length;
  const pagedContacts = paginateRows(contacts);

  const openCreate = () => {
    setEditing(null);
    setShowMoreInfo(false);
    setErrorMsg(null);
    setForm(EMPTY_CONTACT_FORM);
    setCustomFields({});
    setImageFile(null);
    setModalOpen(true);
  };

  const openEdit = (c: ContactRow) => {
    setEditing(c);
    setImageFile(null);
    setShowMoreInfo(true);
    setErrorMsg(null);
    setForm(contactToFormState(c));
    setCustomFields(c.custom_fields_json ?? {});
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const payloadObj = { type: contactType, ...form, custom_fields: customFields };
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
      void queryClient.invalidateQueries({ queryKey: ['admin-contacts'] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save contact.');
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
        customerGroups={data?.customer_groups ?? []}
        onResetFilters={() => {
          setGroupFilter('');
          setDueFilter('');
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
        onEdit={openEdit}
        onDelete={(id) => deleteMutation.mutate(id)}
      />

      <ContactFormModal
        isBn={isBn}
        isSupplier={isSupplier}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        editing={editing}
        form={form}
        setForm={setForm}
        showMoreInfo={showMoreInfo}
        setShowMoreInfo={setShowMoreInfo}
        customerGroups={data?.customer_groups ?? []}
        imagePreview={imagePreview}
        setImageFile={setImageFile}
        customFields={customFields}
        setCustomFields={setCustomFields}
        saving={saving}
        onSave={handleSave}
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

import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Filter, Truck } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { DELIVERY_STATUSES } from '../../lib/sales-constants';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import {
  ReceiptPrintModal,
  type PrintableSaleDetail,
} from '../../components/print/ReceiptPrintModal';
import { type ShipmentRow } from './returns/returnShipmentTypes';
import { ShipmentsFilterAndKpis } from './returns/ShipmentsFilterAndKpis';
import { ShipmentsTableSection } from './returns/ShipmentsTableSection';

export function ShipmentsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();

  const [showFilter, setShowFilter] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [contactId, setContactId] = useState('');
  const [createdBy, setCreatedBy] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [shipStatus, setShipStatus] = useState('');
  const [payStatus, setPayStatus] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const [editTarget, setEditTarget] = useState<ShipmentRow | null>(null);
  const [nextStatus, setNextStatus] = useState('ordered');
  const [nextDelTo, setNextDelTo] = useState('');
  const [nextDetails, setNextDetails] = useState('');
  const [saving, setSaving] = useState(false);
  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (contactId) qs.set('contact_id', contactId);
  if (createdBy) qs.set('created_by', createdBy);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);
  if (shipStatus) qs.set('shipping_status', shipStatus);
  if (payStatus) qs.set('payment_status', payStatus);
  if (search) qs.set('search', search);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-shipments', locationId, contactId, createdBy, startDate, endDate, shipStatus, payStatus, search],
    queryFn: () => apiRequest<{ shipments: ShipmentRow[] }>(`/sales/shipments?${qs.toString()}`),
  });

  const { data: contactMeta } = useQuery({
    queryKey: ['admin-ship-contacts-meta'],
    queryFn: () =>
      apiRequest<{
        contacts: { id: number; name: string }[];
        staff_users?: { id: number; name: string }[];
      }>('/contacts/list?type=customer'),
    enabled: showFilter,
  });

  const rows = data?.shipments ?? [];

  const summary = useMemo(() => {
    const total = rows.length;
    const pending = rows.filter((r) => !r.shipping_status || ['ordered', 'pending', 'partial'].includes(r.shipping_status)).length;
    const inTransit = rows.filter((r) => ['packed', 'shipped'].includes(r.shipping_status ?? '')).length;
    const delivered = rows.filter((r) => r.shipping_status === 'delivered').length;
    return { total, pending, inTransit, delivered };
  }, [rows]);

  const activeFilterCount = [locationId, contactId, createdBy, startDate, endDate, shipStatus, payStatus].filter(Boolean).length;

  const handlePrint = async (id: number) => {
    const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
      method: 'POST',
      body: JSON.stringify({ ids: [id] }),
    });
    setPrintDocs(res.invoices);
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    setSaving(true);
    try {
      await apiRequest(`/sales/shipments?id=${editTarget.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          shipping_status: nextStatus,
          delivered_to: nextDelTo,
          shipping_details: nextDetails,
        }),
      });
      setEditTarget(null);
      await qc.invalidateQueries({ queryKey: ['admin-shipments'] });
      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
    } finally {
      setSaving(false);
    }
  };

  const paginatedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 border border-sky-500/20 flex items-center justify-center shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                {isBn ? 'ডেলিভারি ও শিপমেন্ট তালিকা (Shipments)' : 'Shipments'}
              </h1>
              <span className="px-2 py-0.5 rounded-full bg-sky-500/12 text-sky-700 text-[11px] font-semibold ss-num">
                {summary.total}
              </span>
            </div>
            <p className="text-xs opacity-60">
              {isBn
                ? 'অর্ডার প্যাকিং, ট্রানজিট ও ডেলিভারি স্ট্যাটাস ব্যবস্থাপনা'
                : 'Manage order packing, transit dispatch & delivery status'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowFilter((p) => !p)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
            showFilter || activeFilterCount > 0
              ? 'border-blue-500/40 bg-blue-500/10 text-blue-600'
              : 'border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10'
          }`}
        >
          <Filter className="w-3.5 h-3.5" />
          <span>{isBn ? 'ফিল্টার' : 'Filters'}</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] ss-num">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      <ShipmentsFilterAndKpis
        isBn={isBn}
        summary={summary}
        showFilter={showFilter}
        locationId={locationId}
        onLocationChange={(val) => {
          setLocationId(val);
          setPage(1);
        }}
        customers={contactMeta?.contacts ?? []}
        contactId={contactId}
        onContactChange={(val) => {
          setContactId(val);
          setPage(1);
        }}
        users={contactMeta?.staff_users ?? []}
        createdBy={createdBy}
        onCreatedByChange={(val) => {
          setCreatedBy(val);
          setPage(1);
        }}
        startDate={startDate}
        onStartDateChange={(val) => {
          setStartDate(val);
          setPage(1);
        }}
        endDate={endDate}
        onEndDateChange={(val) => {
          setEndDate(val);
          setPage(1);
        }}
        shipStatus={shipStatus}
        onShipStatusChange={(val) => {
          setShipStatus(val);
          setPage(1);
        }}
        payStatus={payStatus}
        onPayStatusChange={(val) => {
          setPayStatus(val);
          setPage(1);
        }}
        activeFilterCount={activeFilterCount}
        onResetFilters={() => {
          setLocationId('');
          setContactId('');
          setCreatedBy('');
          setStartDate('');
          setEndDate('');
          setShipStatus('');
          setPayStatus('');
          setPage(1);
        }}
        locations={locations}
      />

      <ShipmentsTableSection
        isBn={isBn}
        isLoading={isLoading}
        rows={rows}
        paginatedRows={paginatedRows}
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
        onEditStatus={(r) => {
          setEditTarget(r);
          setNextStatus(r.shipping_status ?? 'ordered');
          setNextDelTo(r.delivered_to ?? '');
          setNextDetails(r.shipping_details ?? '');
        }}
        onPrint={handlePrint}
      />

      {editTarget && (
        <Modal
          open={true}
          onClose={() => setEditTarget(null)}
          title={`${isBn ? 'শিপমেন্ট আপডেট' : 'Update Shipment'} (${editTarget.invoice_no})`}
          maxWidth="max-w-md"
        >
          <form onSubmit={handleSaveStatus} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ডেলিভারির অবস্থা *' : 'Shipping Status *'}
              </label>
              <SelectField
                value={nextStatus}
                onChange={setNextStatus}
                searchable={false}
                options={DELIVERY_STATUSES.map(([k, label]) => ({ value: k, label }))}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'প্রাপকের নাম / ঠিকানা' : 'Delivered To'}
              </label>
              <input
                value={nextDelTo}
                onChange={(e) => setNextDelTo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1">
                {isBn ? 'ডেলিভারির বিস্তারিত' : 'Shipping Details'}
              </label>
              <textarea
                rows={2}
                value={nextDetails}
                onChange={(e) => setNextDetails(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-500/15">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  backgroundColor: 'var(--ss-accent)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="px-4 py-2 rounded-xl hover:brightness-110 font-semibold disabled:opacity-60 cursor-pointer"
              >
                {saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      <ReceiptPrintModal
        open={Boolean(printDocs && printDocs.length > 0)}
        invoices={printDocs ?? []}
        initialMode="packing_slip"
        onClose={() => setPrintDocs(null)}
      />
    </div>
  );
}

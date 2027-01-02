import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { useDataTableState } from '../../components/ui/DataTableToolbar';
import { type SearchProductItem } from '../../components/ui/ProductSearchBox';
import { type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';
import { type ReturnLineDraft, type SellReturnRow } from './returns/returnShipmentTypes';
import { SellReturnsFilterAndKpis } from './returns/SellReturnsFilterAndKpis';
import { SellReturnsTableSection } from './returns/SellReturnsTableSection';
import { CreateSellReturnModal } from './returns/CreateSellReturnModal';
import { SellReturnDetailModal } from './returns/SellReturnDetailModal';
import { matchPaymentAccountId, usePaymentAccounts } from '../accounts/usePaymentAccounts';

export function SellReturnsListPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const parentSaleParam = searchParams.get('parent_sale_id');

  const [showFilter, setShowFilter] = useState(false);
  const [locationId, setLocationId] = useState('');
  const [contactId, setContactId] = useState('');
  const [createdBy, setCreatedBy] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const { pageSize, setPageSize, page, setPage, hiddenCols, toggleColumn, isColVisible, paginateRows } =
    useDataTableState(25);

  const [modalOpen, setModalOpen] = useState(false);
  const [retLocId, setRetLocId] = useState<number>(() => locations[0]?.id ?? 1);
  const [retCustId, setRetCustId] = useState<number>(0);
  const [parentSaleId, setParentSaleId] = useState<number | null>(null);
  const [parentRcRedeemed, setParentRcRedeemed] = useState(0);
  const [parentRcDiscount, setParentRcDiscount] = useState(0);
  const [applyRcOffset, setApplyRcOffset] = useState(false);
  const [retItems, setRetItems] = useState<ReturnLineDraft[]>([]);
  const [paidAmount, setPaidAmount] = useState('0');
  const paidManualRef = React.useRef(false);
  const [payMethod, setPayMethod] = useState('cash');
  const [payAccountId, setPayAccountId] = useState('');
  const [notes, setNotes] = useState('');
  const { data: paymentAccounts = [] } = usePaymentAccounts();
  const didAutoMatchRef = React.useRef(false);
  useEffect(() => {
    if (!modalOpen) {
      didAutoMatchRef.current = false;
      return;
    }
    if (!didAutoMatchRef.current && paymentAccounts.length > 0 && !payAccountId && payMethod !== 'advance') {
      didAutoMatchRef.current = true;
      const matched = matchPaymentAccountId(paymentAccounts, payMethod);
      if (matched) setPayAccountId(matched);
    }
  }, [modalOpen, paymentAccounts, payAccountId, payMethod]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [detailTarget, setDetailTarget] = useState<SellReturnRow | null>(null);
  const [parentPrintDocs, setParentPrintDocs] = useState<PrintableSaleDetail[] | null>(null);

  useEffect(() => {
    if (parentSaleParam) {
      const sid = Number(parentSaleParam);
      if (sid > 0) {
        apiRequest<{
          sale: {
            id: number;
            location_id: number;
            contact_id: number;
            reward_credits_redeemed?: string | number;
            reward_credit_discount?: string | number;
          };
          lines: {
            id: number;
            product_id: number;
            variation_id: number;
            product_name: string;
            quantity: string;
            quantity_returned: string;
            unit_price_inc_tax: string;
            sell_line_note?: string | null;
          }[];
        }>(`/sales/show?id=${sid}`).then((res) => {
          const rcDisc = Number(res.sale.reward_credit_discount ?? 0);
          const initItems = res.lines
            .map((l) => {
              const avail = Math.max(0, Number(l.quantity) - Number(l.quantity_returned || 0));
              const isGift =
                Number(l.unit_price_inc_tax) <= 0.0001 ||
                String(l.sell_line_note ?? '').trim().startsWith('[FREE:BXGY#');
              return {
                product_id: l.product_id,
                variation_id: l.variation_id,
                sell_line_id: l.id,
                name: l.product_name,
                quantity: avail,
                unit_price: isGift ? 0 : Number(l.unit_price_inc_tax),
                is_free_gift: isGift,
              };
            })
            .filter((x) => x.quantity > 0);
          const initSub = initItems.reduce((s, x) => s + x.quantity * x.unit_price, 0);
          setParentSaleId(res.sale.id);
          setParentRcRedeemed(Number(res.sale.reward_credits_redeemed ?? 0));
          setParentRcDiscount(rcDisc);
          setApplyRcOffset(rcDisc > 0);
          setRetLocId(res.sale.location_id);
          setRetCustId(res.sale.contact_id);
          setPayMethod('cash');
          setPayAccountId(matchPaymentAccountId(paymentAccounts, 'cash'));
          setRetItems(initItems);
          paidManualRef.current = false;
          setPaidAmount(Math.max(0, initSub - (rcDisc > 0 ? Math.min(initSub, rcDisc) : 0)).toFixed(2));
          setModalOpen(true);
          setSearchParams({}, { replace: true });
        });
      }
    }
  }, [parentSaleParam, setSearchParams]);

  const qs = new URLSearchParams();
  if (locationId) qs.set('location_id', locationId);
  if (contactId) qs.set('contact_id', contactId);
  if (createdBy) qs.set('created_by', createdBy);
  if (startDate) qs.set('start_date', startDate);
  if (endDate) qs.set('end_date', endDate);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-sell-returns', locationId, contactId, createdBy, startDate, endDate],
    queryFn: () => apiRequest<{ sell_returns: SellReturnRow[] }>(`/sales/returns?${qs.toString()}`),
  });
  const { data: custRes } = useQuery({
    queryKey: ['admin-return-customers'],
    queryFn: () =>
      apiRequest<{
        contacts: { id: number; name: string; is_default?: number | boolean }[];
        staff_users?: { id: number; name: string }[];
      }>('/contacts/list?type=customer'),
  });

  useEffect(() => {
    const list = custRes?.contacts ?? [];
    if (list.length > 0 && !list.some((c) => Number(c.id) === Number(retCustId))) {
      const def = list.find((c) => Boolean(Number(c.is_default ?? 0))) ?? list[0];
      setRetCustId(Number(def.id));
    }
  }, [custRes?.contacts, retCustId]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.sell_returns ?? []).filter(
      (r) =>
        !q ||
        r.invoice_no.toLowerCase().includes(q) ||
        (r.parent_invoice_no ?? '').toLowerCase().includes(q) ||
        (r.customer_name ?? '').toLowerCase().includes(q)
    );
  }, [data?.sell_returns, search]);

  const summary = useMemo(() => {
    const count = rows.length;
    const totalReturned = rows.reduce((s, r) => s + Number(r.final_total || 0), 0);
    const totalDue = rows.reduce((s, r) => s + Number(r.payment_due || 0), 0);
    const totalRefunded = Math.max(0, totalReturned - totalDue);
    return { count, totalReturned, totalRefunded, totalDue };
  }, [rows]);

  const activeFilterCount = [locationId, contactId, createdBy, startDate, endDate].filter(Boolean).length;
  const totalReturnVal = retItems.reduce((s, x) => s + x.quantity * x.unit_price, 0);
  const rcOffsetAmount = applyRcOffset && parentRcDiscount > 0 ? Math.min(totalReturnVal, parentRcDiscount) : 0;
  const effectiveReturnTotal = Math.max(0, totalReturnVal - rcOffsetAmount);

  // Keep Refund Amount synced to Return Total when line QTY changes (unless manually overridden)
  useEffect(() => {
    if (!modalOpen) {
      paidManualRef.current = false;
      return;
    }
    if (!paidManualRef.current) {
      setPaidAmount(effectiveReturnTotal.toFixed(2));
    }
  }, [modalOpen, effectiveReturnTotal]);

  const handleAddSearchProduct = (item: SearchProductItem) => {
    setRetItems((prev) => [
      ...prev,
      {
        product_id: item.product_id,
        variation_id: item.variation_id,
        name: item.product_name,
        quantity: 1,
        unit_price: Number(item.default_sell_price || 0),
      },
    ]);
  };

  const handlePreviewParentSale = async (parentId: number) => {
    const res = await apiRequest<{ invoices: PrintableSaleDetail[] }>('/sales/print-bulk', {
      method: 'POST',
      body: JSON.stringify({ ids: [parentId] }),
    });
    setParentPrintDocs(res.invoices);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (retItems.length === 0) {
      setError(isBn ? 'কমপক্ষে একটি পণ্য যোগ করুন।' : 'Add at least one item to return.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await apiRequest('/sales/returns', {
        method: 'POST',
        body: JSON.stringify({
          return_parent_id: parentSaleId,
          location_id: retLocId,
          contact_id: retCustId,
          paid_amount: Number(paidAmount || 0),
          payment_method: payMethod,
          ...(payMethod !== 'advance' && payAccountId ? { account_id: Number(payAccountId) } : {}),
          ...(rcOffsetAmount > 0
            ? {
                discount_type: 'fixed',
                discount_amount: rcOffsetAmount,
                refund_reward_credits: true,
                reward_credit_offset_taka: rcOffsetAmount,
              }
            : {}),
          additional_notes:
            rcOffsetAmount > 0
              ? `${notes ? `${notes} | ` : ''}Credit restored ${rcOffsetAmount.toFixed(2)}`
              : notes,
          items: retItems,
        }),
      });
      setModalOpen(false);
      setRetItems([]);
      setParentSaleId(null);
      setParentRcRedeemed(0);
      setParentRcDiscount(0);
      setApplyRcOffset(false);
      setNotes('');
      await qc.invalidateQueries({ queryKey: ['admin-sell-returns'] });
      await qc.invalidateQueries({ queryKey: ['admin-dashboard-metrics'] });
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts'] });
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts-active'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-flow'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard-totals'] });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sell Return failed');
    } finally {
      setSaving(false);
    }
  };

  const paginatedRows = paginateRows(rows);

  return (
    <div className="space-y-4">
      <SellReturnsFilterAndKpis
        isBn={isBn}
        summary={summary}
        showFilter={showFilter}
        onToggleFilter={() => setShowFilter((p) => !p)}
        onAddReturn={() => {
          setParentSaleId(null);
          setParentRcRedeemed(0);
          setParentRcDiscount(0);
          setApplyRcOffset(false);
          setRetItems([]);
          setPayMethod('cash');
          setPayAccountId(matchPaymentAccountId(paymentAccounts, 'cash'));
          setError(null);
          setModalOpen(true);
        }}
        locationId={locationId}
        onLocationChange={(val) => {
          setLocationId(val);
          setPage(1);
        }}
        customers={custRes?.contacts ?? []}
        contactId={contactId}
        onContactChange={(val) => {
          setContactId(val);
          setPage(1);
        }}
        users={custRes?.staff_users ?? []}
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
        activeFilterCount={activeFilterCount}
        onResetFilters={() => {
          setLocationId('');
          setContactId('');
          setCreatedBy('');
          setStartDate('');
          setEndDate('');
          setPage(1);
        }}
        locations={locations}
      />

      <SellReturnsTableSection
        isBn={isBn}
        isLoading={isLoading}
        rows={rows}
        paginatedRows={paginatedRows}
        totalReturned={summary.totalReturned}
        totalDue={summary.totalDue}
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
        onViewDetail={setDetailTarget}
        onPreviewParentSale={handlePreviewParentSale}
        onDelete={async (row) => {
          await apiRequest(`/sales/returns?id=${row.id}`, { method: 'DELETE' });
          await qc.invalidateQueries({ queryKey: ['admin-sell-returns'] });
        }}
      />

      <CreateSellReturnModal
        isBn={isBn}
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setParentRcRedeemed(0);
          setParentRcDiscount(0);
          setApplyRcOffset(false);
        }}
        parentRcRedeemed={parentRcRedeemed}
        parentRcDiscount={parentRcDiscount}
        applyRcOffset={applyRcOffset}
        setApplyRcOffset={setApplyRcOffset}
        effectiveReturnTotal={effectiveReturnTotal}
        error={error}
        saving={saving}
        locations={locations}
        customers={custRes?.contacts ?? []}
        retLocId={retLocId}
        setRetLocId={setRetLocId}
        retCustId={retCustId}
        setRetCustId={setRetCustId}
        retItems={retItems}
        setRetItems={setRetItems}
        onAddSearchProduct={handleAddSearchProduct}
        paidAmount={paidAmount}
        setPaidAmount={(val) => {
          paidManualRef.current = true;
          setPaidAmount(val);
        }}
        payMethod={payMethod}
        setPayMethod={(m) => {
          setPayMethod(m);
          setPayAccountId(matchPaymentAccountId(paymentAccounts, m));
        }}
        payAccountId={payAccountId}
        setPayAccountId={setPayAccountId}
        paymentAccounts={paymentAccounts}
        notes={notes}
        setNotes={setNotes}
        totalReturnVal={totalReturnVal}
        onSubmit={handleSubmit}
      />

      <SellReturnDetailModal
        isBn={isBn}
        detailTarget={detailTarget}
        onCloseDetail={() => setDetailTarget(null)}
        onPreviewParentSale={handlePreviewParentSale}
        parentPrintDocs={parentPrintDocs}
        onClosePrint={() => setParentPrintDocs(null)}
      />
    </div>
  );
}

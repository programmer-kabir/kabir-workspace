import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CreditCard, FileText, Package, Plus, Printer, Save, ShoppingBag, Trash2, Truck, UserPlus } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { formatBDT } from '../../lib/formatters';
import { DELIVERY_STATUSES, PAYMENT_METHODS } from '../../lib/sales-constants';
import { ProductSearchBox, type SearchProductItem } from '../../components/ui/ProductSearchBox';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { ReceiptPrintModal, type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';

interface SaleLine {
  product_id: number;
  variation_id: number;
  name: string;
  sku: string;
  current_stock?: number;
  quantity: number;
  unit_price_before_discount: number;
  line_discount_type: 'fixed' | 'percentage';
  line_discount_amount: number;
  tax_id: string;
  sell_line_note: string;
}

export function SaleFormPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { locations } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();

  const queryStatus = searchParams.get('status') ?? 'final';
  const [status, setStatus] = useState<string>(queryStatus);
  useEffect(() => {
    if (!isEdit) setStatus(queryStatus);
  }, [queryStatus, isEdit]);

  const [locationId, setLocationId] = useState<number>(() => locations[0]?.id ?? 1);
  const [contactId, setContactId] = useState<number>(1);
  const [commissionAgent, setCommissionAgent] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [lines, setLines] = useState<SaleLine[]>([]);

  const [discType, setDiscType] = useState<'fixed' | 'percentage'>('fixed');
  const [discAmount, setDiscAmount] = useState('0');
  const [orderTaxId, setOrderTaxId] = useState('');
  const [shippingCharges, setShippingCharges] = useState('0');
  const [shippingStatus, setShippingStatus] = useState('');
  const [shippingDetails, setShippingDetails] = useState('');
  const [deliveredTo, setDeliveredTo] = useState('');
  const [saleNote, setSaleNote] = useState('');
  const [staffNote, setStaffNote] = useState('');

  const [paidAmount, setPaidAmount] = useState('0');
  const [paidOn, setPaidOn] = useState(new Date().toISOString().slice(0, 10));
  const [payMethod, setPayMethod] = useState('cash');
  const [payNote, setPayNote] = useState('');

  const [custModal, setCustModal] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustMobile, setNewCustMobile] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');

  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [bulkCatId, setBulkCatId] = useState('all');

  const { data: catalogRes } = useQuery({
    queryKey: ['admin-products-for-sale'],
    queryFn: () =>
      apiRequest<{
        products: Array<{
          id: number;
          name: string;
          sku: string;
          category_id: number | null;
          primary_variation_id: number;
          default_sell_price?: string | number;
          sell_price_inc_tax?: string | number;
          current_stock?: string | number;
        }>;
        meta: {
          categories: Array<{ id: number; name: string; parent_id: number }>;
        };
      }>('/products/list'),
  });

  const { data: custRes } = useQuery({
    queryKey: ['admin-sale-customers'],
    queryFn: () =>
      apiRequest<{
        contacts: { id: number; name: string; mobile: string | null; is_approved_investor?: boolean }[];
      }>('/contacts/list?type=customer'),
  });

  // Auto-select a valid existing customer if default ID is missing (e.g. after clearing contacts)
  useEffect(() => {
    if (isEdit) return;
    const list = custRes?.contacts ?? [];
    if (list.length > 0 && !list.some((c) => Number(c.id) === Number(contactId))) {
      setContactId(Number(list[0].id));
    }
  }, [custRes?.contacts, contactId, isEdit]);
  const { data: taxRes } = useQuery({
    queryKey: ['admin-tax-rates'],
    queryFn: () => apiRequest<{ tax_rates: { id: number; name: string; amount: string }[] }>('/settings/tax-rates'),
  });
  const { data: agentRes } = useQuery({
    queryKey: ['admin-commission-agents'],
    queryFn: () => apiRequest<{ agents: { id: number; name: string; cmmsn_percent: number }[] }>('/settings/commission-agents'),
  });
  const { data: editRes } = useQuery({
    queryKey: ['admin-sale-detail', id],
    queryFn: () =>
      apiRequest<{
        sale: Record<string, unknown>;
        lines: Record<string, unknown>[];
      }>(`/sales/show?id=${id}`),
    enabled: isEdit,
  });

  useEffect(() => {
    if (!editRes?.sale) return;
    const s = editRes.sale;
    setStatus(String(s.status ?? 'final'));
    setLocationId(Number(s.location_id ?? 1));
    setContactId(Number(s.contact_id ?? 1));
    setCommissionAgent(s.commission_agent ? String(s.commission_agent) : '');
    setInvoiceNo(String(s.invoice_no ?? ''));
    setTxDate(String(s.transaction_date ?? '').slice(0, 10) || new Date().toISOString().slice(0, 10));
    setDiscType(s.discount_type === 'percentage' ? 'percentage' : 'fixed');
    setDiscAmount(String(s.discount_amount ?? '0'));
    setOrderTaxId(s.tax_id ? String(s.tax_id) : '');
    setShippingCharges(String(s.shipping_charges ?? '0'));
    setShippingStatus(String(s.shipping_status ?? ''));
    setShippingDetails(String(s.shipping_details ?? ''));
    setDeliveredTo(String(s.delivered_to ?? ''));
    setSaleNote(String(s.additional_notes ?? ''));
    setStaffNote(String(s.staff_note ?? ''));
    setLines(
      (editRes.lines ?? []).map((l) => ({
        product_id: Number(l.product_id),
        variation_id: Number(l.variation_id),
        name: `${String(l.product_name ?? '')}${l.variation_name && l.variation_name !== 'DUMMY' ? ` (${String(l.variation_name)})` : ''}`,
        sku: String(l.sub_sku ?? l.sku ?? ''),
        quantity: Number(l.quantity ?? 1),
        unit_price_before_discount: Number(l.unit_price_before_discount ?? l.unit_price ?? 0),
        line_discount_type: l.line_discount_type === 'percentage' ? 'percentage' : 'fixed',
        line_discount_amount: Number(l.line_discount_amount ?? 0),
        tax_id: l.tax_id ? String(l.tax_id) : '',
        sell_line_note: String(l.sell_line_note ?? ''),
      }))
    );
  }, [editRes]);

  const taxRates = taxRes?.tax_rates ?? [];
  const taxMap = useMemo(() => {
    const m: Record<string, number> = {};
    taxRates.forEach((t) => {
      m[String(t.id)] = Number(t.amount);
    });
    return m;
  }, [taxRates]);

  const addLine = (item: SearchProductItem) => {
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.variation_id === item.variation_id);
      if (idx >= 0) {
        return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
      }
      return [
        ...prev,
        {
          product_id: item.product_id,
          variation_id: item.variation_id,
          name:
            item.variation_name && item.variation_name !== 'DUMMY'
              ? `${item.product_name} (${item.variation_name})`
              : item.product_name,
          sku: item.sub_sku,
          current_stock: item.qty_available !== undefined ? Math.round(Number(item.qty_available)) : undefined,
          quantity: 1,
          unit_price_before_discount: Number(item.default_sell_price || 0),
          line_discount_type: 'fixed',
          line_discount_amount: 0,
          tax_id: item.tax_id ? String(item.tax_id) : '',
          sell_line_note: '',
        },
      ];
    });
  };

  const lineTotal = (l: SaleLine) => {
    const afterDisc =
      l.line_discount_type === 'percentage'
        ? l.unit_price_before_discount * (1 - Math.min(100, l.line_discount_amount) / 100)
        : Math.max(0, l.unit_price_before_discount - l.line_discount_amount);
    const pct = l.tax_id ? taxMap[l.tax_id] ?? 0 : 0;
    return l.quantity * (afterDisc * (1 + pct / 100));
  };

  const { itemsGross, productDiscountTotal, lineTaxTotal, subtotal } = useMemo(() => {
    let gross = 0;
    let prodDisc = 0;
    let lTax = 0;
    let sub = 0;
    for (const l of lines) {
      const unitGross = Math.max(0, l.unit_price_before_discount);
      const discPerUnit =
        l.line_discount_type === 'percentage'
          ? unitGross * (Math.min(100, Math.max(0, l.line_discount_amount)) / 100)
          : Math.min(unitGross, Math.max(0, l.line_discount_amount));
      const afterDisc = Math.max(0, unitGross - discPerUnit);
      const pct = l.tax_id ? taxMap[l.tax_id] ?? 0 : 0;
      const taxPerUnit = afterDisc * (pct / 100);
      gross += l.quantity * unitGross;
      prodDisc += l.quantity * discPerUnit;
      lTax += l.quantity * taxPerUnit;
      sub += l.quantity * (afterDisc + taxPerUnit);
    }
    return {
      itemsGross: gross,
      productDiscountTotal: prodDisc,
      lineTaxTotal: lTax,
      subtotal: sub,
    };
  }, [lines, taxMap]);
  const discTotal =
    discType === 'percentage' ? subtotal * (Math.min(100, Number(discAmount || 0)) / 100) : Number(discAmount || 0);
  const taxable = Math.max(0, subtotal - discTotal);
  const orderTaxAmt = taxable * ((orderTaxId ? taxMap[orderTaxId] ?? 0 : 0) / 100);
  const selectedCustomer = useMemo(
    () => (custRes?.contacts ?? []).find((c) => Number(c.id) === Number(contactId)),
    [custRes?.contacts, contactId]
  );
  const isApprovedInvestor = Boolean(selectedCustomer?.is_approved_investor);
  const netBeforeInvestorDiscount = Math.max(0, taxable + orderTaxAmt + Number(shippingCharges || 0));
  const investorDiscountAmt = isApprovedInvestor
    ? Math.round(netBeforeInvestorDiscount * 0.02 * 100) / 100
    : 0;
  const grandTotal = Math.ceil(Math.max(0, Math.round((netBeforeInvestorDiscount - investorDiscountAmt) * 100) / 100));

  const saveSale = async (mode: 'paid' | 'due' | 'print' | 'default') => {
    if (lines.length === 0) {
      setError('কমপক্ষে একটি পণ্য যোগ করুন।');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const paidVal =
        status !== 'final' || mode === 'due'
          ? 0
          : Number(paidAmount || 0) > 0
            ? Number(paidAmount)
            : mode === 'print'
              ? grandTotal
              : 0;

      const res = await apiRequest<{ id: number }>(
        isEdit ? `/sales/update?id=${id}` : '/sales/create',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify({
            location_id: locationId,
            contact_id: contactId,
            status,
            invoice_no: invoiceNo || undefined,
            transaction_date: txDate,
            commission_agent: commissionAgent ? Number(commissionAgent) : null,
            discount_type: discType,
            discount_amount: Number(discAmount || 0),
            tax_id: orderTaxId ? Number(orderTaxId) : null,
            shipping_charges: Number(shippingCharges || 0),
            shipping_status: shippingStatus || null,
            shipping_details: shippingDetails || null,
            delivered_to: deliveredTo || null,
            additional_notes: saleNote,
            staff_note: staffNote,
            ...(isEdit
              ? {}
              : {
                  save_mode: mode === 'due' ? 'due' : undefined,
                  paid_amount: paidVal,
                  payment_method: payMethod,
                  paid_on: paidOn,
                  payment_note: payNote,
                }),
            items: lines.map((l) => ({
              product_id: l.product_id,
              variation_id: l.variation_id,
              quantity: l.quantity,
              unit_price_before_discount: l.unit_price_before_discount,
              line_discount_type: l.line_discount_type,
              line_discount_amount: l.line_discount_amount,
              tax_id: l.tax_id ? Number(l.tax_id) : null,
              sell_line_note: l.sell_line_note,
            })),
          }),
        }
      );

      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });

      if (mode === 'print') {
        const detail = await apiRequest<PrintableSaleDetail>(`/sales/show?id=${res.id}`);
        setPrintDocs([detail]);
      } else if (status === 'draft') {
        navigate('/sells/drafts');
      } else if (status === 'quotation') {
        navigate('/sells/quotations');
      } else {
        navigate('/sells');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'বিক্রয় সেভ করতে ব্যর্থ হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;
    const created = await apiRequest<{ id: number }>('/contacts/create', {
      method: 'POST',
      body: JSON.stringify({
        type: 'customer',
        first_name: newCustName.trim(),
        mobile: newCustMobile.trim(),
        email: newCustEmail.trim(),
      }),
    });
    await qc.invalidateQueries({ queryKey: ['admin-sale-customers'] });
    setContactId(created.id);
    setNewCustName('');
    setNewCustMobile('');
    setNewCustEmail('');
    setCustModal(false);
  };

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="p-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
          >
            {status === 'quotation' || status === 'draft' ? (
              <FileText className="w-5 h-5" />
            ) : (
              <ShoppingBag className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isEdit
                ? isBn
                  ? `বিক্রয় এডিট (${invoiceNo || `#${id}`})`
                  : `Edit Sale (${invoiceNo || `#${id}`})`
                : status === 'draft'
                  ? isBn
                    ? 'নতুন ড্রাফট যোগ করুন (Add Draft)'
                    : 'Add Draft'
                  : status === 'quotation'
                    ? isBn
                      ? 'নতুন কোটেশন যোগ করুন (Add Quotation)'
                      : 'Add Quotation'
                    : isBn
                      ? 'বিক্রয় যোগ করুন (Add Sale)'
                      : 'Add Sale'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'পণ্য, ডিসকাউন্ট, ডেলিভারি ও পেমেন্ট বিবরণ নির্ধারণ করুন'
                : 'Configure customer, line items, discounts, shipping & payment'}
            </p>
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--ss-sidebar-active-bg)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="px-4 py-2 rounded-xl text-right shadow-xs"
        >
          <div className="text-[10px] opacity-80 uppercase tracking-wider font-semibold">
            {isBn ? 'মোট বিল' : 'Total Bill'}
          </div>
          <div className="text-base sm:text-lg font-bold ss-num">{formatBDT(grandTotal)}</div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Invoice Metadata Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
          </label>
          <SelectField
            value={locationId}
            onChange={(val) => setLocationId(Number(val))}
            options={locations.map((l) => ({
              value: String(l.id),
              label: `${l.name} (${l.location_id})`,
            }))}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">Status *</label>
          <SelectField
            value={status}
            onChange={setStatus}
            options={[
              { value: 'final', label: isBn ? 'ফাইনাল (Final)' : 'Final' },
              { value: 'draft', label: isBn ? 'ড্রাফট (Draft)' : 'Draft' },
              { value: 'quotation', label: isBn ? 'কোটেশন (Quotation)' : 'Quotation' },
              { value: 'proforma', label: 'Proforma' },
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'কাস্টমার *' : 'Customer *'}
          </label>
          <div className="flex gap-1.5 items-center">
            <div className="flex-1 min-w-0">
              <SelectField
                value={contactId}
                onChange={(val) => setContactId(Number(val))}
                searchable={true}
                options={(custRes?.contacts ?? []).map((c) => ({
                  value: String(c.id),
                  label: c.is_approved_investor ? `${c.name} ★ (Investor 2%)` : c.name,
                  hint: c.mobile ?? undefined,
                }))}
              />
            </div>
            <button
              type="button"
              onClick={() => setCustModal(true)}
              className="px-2.5 py-2 rounded-xl bg-sky-500/15 text-sky-600 border border-sky-500/25 hover:bg-sky-500/25 transition-colors cursor-pointer shrink-0"
              title="New Customer"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'বিক্রয়ের তারিখ *' : 'Sale Date *'}
          </label>
          <input
            type="date"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'চালান নং / এজেন্ট' : 'Invoice No / Agent'}
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
              placeholder="Auto"
              className="px-2.5 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
            <SelectField
              value={commissionAgent}
              onChange={setCommissionAgent}
              options={[
                { value: '', label: 'Agent' },
                ...(agentRes?.agents ?? []).map((a) => ({
                  value: String(a.id),
                  label: `${a.name} (${a.cmmsn_percent}%)`,
                })),
              ]}
            />
          </div>
        </div>
      </div>

      {/* Product Search + Items Table Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Package className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
            <span>{isBn ? 'পণ্যের তালিকা' : 'Sale Line Items'}</span>
          </h2>
          <span className="text-[11px] opacity-60 ss-num">
            {lines.length} {isBn ? 'টি পণ্য যুক্ত' : 'items'}
          </span>
        </div>

        <div className="flex flex-wrap gap-2.5 items-center">
          <div className="flex-1 min-w-[240px]">
            <ProductSearchBox locationId={locationId} onSelect={addLine} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <select
              value={bulkCatId}
              onChange={(e) => setBulkCatId(e.target.value)}
              className="px-2.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 text-xs font-semibold"
            >
              <option value="all">{isBn ? 'সব ক্যাটাগরি (স্টক আছে)' : 'All In-Stock Categories'}</option>
              {(catalogRes?.meta?.categories ?? [])
                .filter((c) => c.parent_id === 0)
                .map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const prods = catalogRes?.products ?? [];
                const filtered = prods.filter((p) => {
                  const catMatch =
                    bulkCatId === 'all' || String(p.category_id ?? '') === bulkCatId;
                  return catMatch && Number(p.current_stock || 0) > 0;
                });
                if (filtered.length === 0) return;
                setLines((prev) => {
                  const existingVids = new Set(prev.map((l) => l.variation_id));
                  const additions = filtered
                    .filter((p) => p.primary_variation_id && !existingVids.has(p.primary_variation_id))
                    .map((p) => ({
                      product_id: p.id,
                      variation_id: p.primary_variation_id,
                      name: p.name,
                      sku: p.sku || '',
                      current_stock: Math.round(Number(p.current_stock || 0)),
                      quantity: 1,
                      unit_price_before_discount: Number(p.sell_price_inc_tax ?? p.default_sell_price ?? 0),
                      line_discount_type: 'fixed' as const,
                      line_discount_amount: 0,
                      tax_id: '',
                      sell_line_note: '',
                    }));
                  return [...prev, ...additions];
                });
              }}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'লোড' : 'Load'}</span>
            </button>
            {lines.length > 0 && (
              <button
                type="button"
                onClick={() => setLines([])}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 text-xs font-bold cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isBn ? 'খালি করুন' : 'Clear'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto text-xs rounded-xl border border-slate-500/15 ss-thin-scroll">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-500/8 border-b border-slate-500/15 text-[11px] uppercase tracking-wider opacity-80 whitespace-nowrap">
              <tr>
                <th className="py-3 px-3 font-bold w-10">#</th>
                <th className="py-3 px-3.5 font-bold">{isBn ? 'পণ্যের নাম' : 'Item Name'}</th>
                <th className="py-3 px-3 w-28 font-bold">{isBn ? 'পরিমাণ' : 'Quantity'}</th>
                <th className="py-3 px-3 w-32 font-bold">{isBn ? 'একক মূল্য (৳)' : 'Unit Price (৳)'}</th>
                <th className="py-3 px-3 w-36 font-bold">{isBn ? 'ডিসকাউন্ট' : 'Discount'}</th>
                <th className="py-3 px-3 w-32 font-bold">{isBn ? 'ট্যাক্স' : 'Tax'}</th>
                <th className="py-3 px-4 text-right font-bold">{isBn ? 'সাবটোটাল' : 'Subtotal'}</th>
                <th className="py-3 px-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-500/12">
              {lines.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center opacity-50">
                    {isBn
                      ? 'উপরের সার্চ বক্স থেকে পণ্য খুঁজে যোগ করুন বা ক্যাটাগরি লোড ব্যবহার করুন'
                      : 'Search products above or use Load by Category'}
                  </td>
                </tr>
              ) : (
                lines.map((l, idx) => (
                  <tr key={l.variation_id} className="even:bg-slate-500/[0.025] hover:bg-slate-500/6 transition-colors">
                    <td className="py-2.5 px-3 opacity-60 ss-num">{idx + 1}</td>
                    <td className="py-2.5 px-3.5 min-w-[220px]">
                      <div className="font-semibold">{l.name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[11px]">
                        {l.sku && <span className="opacity-60 font-mono">{l.sku}</span>}
                        {l.current_stock !== undefined && (
                          <span className="rounded bg-slate-200/80 px-1.5 py-0.2 font-semibold text-slate-700 ss-num">
                            {isBn ? `স্টক: ${l.current_stock}` : `Stock: ${l.current_stock}`}
                          </span>
                        )}
                      </div>
                      <input
                        type="text"
                        placeholder={isBn ? 'লাইন নোট / সিরিয়াল...' : 'Line note / serial...'}
                        value={l.sell_line_note}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, sell_line_note: e.target.value } : x))
                          )
                        }
                        className="mt-1.5 w-full max-w-[260px] px-2.5 py-1 text-[11px] border border-slate-500/15 bg-slate-500/5 rounded-lg"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={l.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, quantity: Math.max(0.01, Number(e.target.value || 1)) } : x
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num font-semibold"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={l.unit_price_before_discount}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, unit_price_before_discount: Math.max(0, Number(e.target.value || 0)) }
                                : x
                            )
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num font-medium"
                      />
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex gap-1">
                        <select
                          value={l.line_discount_type}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, line_discount_type: e.target.value as 'fixed' | 'percentage' }
                                  : x
                              )
                            )
                          }
                          className="px-1.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg"
                        >
                          <option value="fixed" className="text-slate-800">৳</option>
                          <option value="percentage" className="text-slate-800">%</option>
                        </select>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={l.line_discount_amount}
                          onChange={(e) =>
                            setLines((prev) =>
                              prev.map((x, i) =>
                                i === idx
                                  ? { ...x, line_discount_amount: Math.max(0, Number(e.target.value || 0)) }
                                  : x
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                        />
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <select
                        value={l.tax_id}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, tax_id: e.target.value } : x))
                          )
                        }
                        className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-lg"
                      >
                        <option value="" className="text-slate-800">None</option>
                        {taxRates.map((tr) => (
                          <option key={tr.id} value={tr.id} className="text-slate-800">
                            {tr.name} ({Number(tr.amount)}%)
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right font-bold ss-num whitespace-nowrap">
                      {formatBDT(lineTotal(l))}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label="Remove item"
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Balanced 2-Column Section: Adjustments/Delivery (Left) + Payment/Checkout (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs">
        {/* Left: Discount, Tax, Shipping & Notes */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Truck className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
            <span>{isBn ? 'ডিসকাউন্ট, ট্যাক্স ও ডেলিভারি' : 'Discount, Tax, Shipping & Notes'}</span>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'ছাড়ের ধরন ও পরিমাণ' : 'Discount Type & Amount'}
              </label>
              <div className="flex gap-2">
                <select
                  value={discType}
                  onChange={(e) => setDiscType(e.target.value as 'fixed' | 'percentage')}
                  className="px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
                >
                  <option value="fixed" className="text-slate-800">{isBn ? 'নির্দিষ্ট (৳)' : 'Fixed (৳)'}</option>
                  <option value="percentage" className="text-slate-800">{isBn ? 'শতকরা (%)' : 'Percent (%)'}</option>
                </select>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discAmount}
                  onChange={(e) => setDiscAmount(e.target.value)}
                  className="flex-1 px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'অর্ডার ট্যাক্স' : 'Order Tax'}
              </label>
              <SelectField
                value={orderTaxId}
                onChange={setOrderTaxId}
                options={[
                  { value: '', label: isBn ? 'কোনোটিই নয়' : 'None' },
                  ...taxRates.map((tr) => ({
                    value: String(tr.id),
                    label: `${tr.name} (${Number(tr.amount)}%)`,
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'ডেলিভারি চার্জ' : 'Shipping Charge'}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={shippingCharges}
                onChange={(e) => setShippingCharges(e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
              />
            </div>

            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'ডেলিভারির অবস্থা' : 'Shipping Status'}
              </label>
              <SelectField
                value={shippingStatus}
                onChange={setShippingStatus}
                options={[
                  { value: '', label: isBn ? 'বাছাই করুন' : 'Select Status' },
                  ...DELIVERY_STATUSES.map(([k, label]) => ({ value: k, label })),
                ]}
              />
            </div>

            <input
              placeholder={isBn ? 'ডেলিভারি প্রাপকের নাম/ঠিকানা...' : 'Delivered To...'}
              value={deliveredTo}
              onChange={(e) => setDeliveredTo(e.target.value)}
              className="px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
            <input
              placeholder={isBn ? 'ডেলিভারির বিস্তারিত...' : 'Shipping Details...'}
              value={shippingDetails}
              onChange={(e) => setShippingDetails(e.target.value)}
              className="px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <textarea
              rows={2}
              placeholder={isBn ? 'বিক্রয়ের নোট লিখুন...' : 'Write sale note here...'}
              value={saleNote}
              onChange={(e) => setSaleNote(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
            <textarea
              rows={2}
              placeholder={isBn ? 'স্টাফ নোট লিখুন...' : 'Staff note...'}
              value={staffNote}
              onChange={(e) => setStaffNote(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
        </div>

        {/* Right: Payment & Summary Checkout Card */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <CreditCard className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
            <span>{isBn ? 'পেমেন্ট ও বিল সারসংক্ষেপ' : 'Payment & Bill Summary'}</span>
          </h2>

          {/* Summary Breakdown */}
          <div className="rounded-xl bg-slate-500/5 border border-slate-500/12 p-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="opacity-70">{isBn ? 'পণ্যের মোট দাম (Item Total)' : 'Item Total'}</span>
              <span className="font-semibold ss-num">{formatBDT(itemsGross)}</span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">{isBn ? 'প্রোডাক্ট ডিসকাউন্ট (-)' : 'Product Discount (-)'}</span>
              <span className={`font-semibold ss-num ${productDiscountTotal > 0 ? 'text-rose-600' : 'opacity-60'}`}>
                -{formatBDT(productDiscountTotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">{isBn ? 'অর্ডার ডিসকাউন্ট (-)' : 'Order Discount (-)'}</span>
              <span className={`font-semibold ss-num ${discTotal > 0 ? 'text-rose-600' : 'opacity-60'}`}>
                -{formatBDT(discTotal)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">{isBn ? 'ট্যাক্স (+)' : 'Tax (+)'}</span>
              <span className="font-semibold ss-num">{formatBDT(lineTaxTotal + orderTaxAmt)}</span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-70">{isBn ? 'ডেলিভারি চার্জ (+)' : 'Shipping (+)'}</span>
              <span className="font-semibold ss-num">{formatBDT(Number(shippingCharges || 0))}</span>
            </div>
            {investorDiscountAmt > 0 && (
              <div className="flex justify-between text-emerald-700 font-semibold">
                <span>{isBn ? 'ইনভেস্টর এক্সট্রা ডিসকাউন্ট (২%)' : 'Investor Extra Discount (2%)'}</span>
                <span className="ss-num">-{formatBDT(investorDiscountAmt)}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-2 border-t border-slate-500/15 text-sm">
              <span className="font-bold">{isBn ? 'সর্বমোট বিল' : 'Total Payable'}</span>
              <span className="text-lg font-bold ss-num" style={{ color: 'var(--ss-accent)' }}>
                {formatBDT(grandTotal)}
              </span>
            </div>
          </div>

          {status === 'final' && !isEdit && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block font-semibold opacity-75 mb-1">
                  {isBn ? 'পরিশোধিত টাকা *' : 'Paid Amount *'}
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl font-bold ss-num"
                />
              </div>
              <div>
                <label className="block font-semibold opacity-75 mb-1">
                  {isBn ? 'পেমেন্টের তারিখ *' : 'Paid On *'}
                </label>
                <input
                  type="date"
                  value={paidOn}
                  onChange={(e) => setPaidOn(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
                />
              </div>
              <div>
                <label className="block font-semibold opacity-75 mb-1">
                  {isBn ? 'পেমেন্ট মাধ্যম *' : 'Payment Method *'}
                </label>
                <SelectField
                  value={payMethod}
                  onChange={setPayMethod}
                  options={PAYMENT_METHODS.map(([k, label]) => ({ value: k, label }))}
                />
              </div>
              <div>
                <label className="block font-semibold opacity-75 mb-1">
                  {isBn ? 'পেমেন্ট নোট' : 'Payment Note'}
                </label>
                <input
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder={isBn ? 'ঐচ্ছিক নোট...' : 'Optional note...'}
                  className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2 flex items-center justify-between px-3 py-2 rounded-xl bg-rose-500/8 border border-rose-500/15">
                <span className="font-medium text-rose-600">{isBn ? 'বকেয়া (Due):' : 'Balance Due:'}</span>
                <strong className="text-rose-600 ss-num">
                  {formatBDT(Math.max(0, grandTotal - Number(paidAmount || 0)))}
                </strong>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-500/12">
            {status === 'final' && !isEdit && (
              <>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveSale('due')}
                  className="px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold disabled:opacity-60 transition-colors cursor-pointer"
                >
                  DUE Sell
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void saveSale('print')}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{isBn ? 'সেভ ও প্রিন্ট' : 'Save & Print'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveSale('default')}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl hover:brightness-110 font-semibold disabled:opacity-60 shadow-xs transition-all cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? isBn ? 'সেভ হচ্ছে...' : 'Saving...'
                  : isEdit
                    ? isBn ? 'আপডেট করুন' : 'Update'
                    : isBn ? 'সেভ করুন' : 'Save'}
              </span>
            </button>
          </div>
        </div>
      </div>

      <Modal
        open={custModal}
        onClose={() => setCustModal(false)}
        title={isBn ? 'নতুন কাস্টমার Add' : 'Add New Customer'}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleQuickCustomer} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'নাম *' : 'Name *'}
            </label>
            <input
              required
              value={newCustName}
              onChange={(e) => setNewCustName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'মোবাইল' : 'Mobile'}
            </label>
            <input
              value={newCustMobile}
              onChange={(e) => setNewCustMobile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-75 mb-1">
              {isBn ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
            </label>
            <input
              type="email"
              value={newCustEmail}
              onChange={(e) => setNewCustEmail(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setCustModal(false)}
              className="px-3.5 py-2 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 font-medium cursor-pointer"
            >
              {isBn ? 'বন্ধ করুন' : 'Cancel'}
            </button>
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="px-4 py-2 rounded-xl hover:brightness-110 font-semibold cursor-pointer"
            >
              {isBn ? 'সেভ' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {printDocs && (
        <ReceiptPrintModal
          open={true}
          onClose={() => {
            setPrintDocs(null);
            navigate('/sells');
          }}
          invoices={printDocs}
          initialMode="classic"
        />
      )}
    </div>
  );
}

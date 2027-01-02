import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import { toLocalDateTimeInput } from '../../../lib/formatters';
import { useAuth } from '../../../lib/auth-context';
import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import type { PrintableSaleDetail } from '../../../components/print/ReceiptPrintModal';
import { useAdminOfferPreview } from '../../offers/AdminCouponBxgyPanel';
import {
  computeSaleLineTotals,
  type SaleCatalogCategory,
  type SaleCatalogProduct,
  type SaleCommissionAgent,
  type SaleCustomerItem,
  type SaleLine,
  type SaleTaxRate,
} from './saleFormTypes';

export function useSaleForm(isBn: boolean, id?: string) {
  const isEdit = Boolean(id);
  const { locations } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();

  const queryStatus = searchParams.get('status') ?? 'final';
  const [status, setStatusState] = useState<string>(queryStatus);
  const [initialStatus, setInitialStatus] = useState<string>(queryStatus);
  useEffect(() => {
    if (!isEdit) {
      setStatusState(queryStatus);
      setInitialStatus(queryStatus);
    }
  }, [queryStatus, isEdit]);

  const [locationId, setLocationId] = useState<number>(() => locations[0]?.id ?? 1);
  const [contactId, setContactId] = useState<number>(0);
  const [commissionAgent, setCommissionAgent] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');

  const setStatus = (nextStatus: string) => {
    setStatusState(nextStatus);
    if (
      isEdit &&
      initialStatus !== 'final' &&
      nextStatus === 'final' &&
      /^(DR|QT)-/i.test(invoiceNo.trim())
    ) {
      setInvoiceNo('');
    }
  };
  const [txDate, setTxDate] = useState(() => toLocalDateTimeInput());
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
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [rcInput, setRcInput] = useState('');
  const [appliedRcCredits, setAppliedRcCredits] = useState(0);

  const [paidAmount, setPaidAmount] = useState('0');
  const [paidOn, setPaidOn] = useState(() => toLocalDateTimeInput());
  const [payMethod, setPayMethod] = useState('cash');
  const [accountId, setAccountId] = useState('');
  const [payNote, setPayNote] = useState('');

  const [custModal, setCustModal] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustMobile, setNewCustMobile] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustMore, setNewCustMore] = useState({ businessName: '', taxNo: '', creditLimit: '', openingBalance: '' });

  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [bulkCatId, setBulkCatId] = useState('all');

  const { data: catalogRes } = useQuery({
    queryKey: ['admin-products-for-sale'],
    queryFn: () =>
      apiRequest<{ products: SaleCatalogProduct[]; meta: { categories: SaleCatalogCategory[] } }>(
        '/products/list'
      ),
  });
  const { data: custRes } = useQuery({
    queryKey: ['admin-sale-customers'],
    queryFn: () => apiRequest<{ contacts: SaleCustomerItem[] }>('/contacts/list?type=customer&status=active'),
  });
  const { data: taxRes } = useQuery({
    queryKey: ['admin-tax-rates'],
    queryFn: () => apiRequest<{ tax_rates: SaleTaxRate[] }>('/settings/tax-rates'),
  });
  const { data: agentRes } = useQuery({
    queryKey: ['admin-commission-agents'],
    queryFn: () => apiRequest<{ agents: SaleCommissionAgent[] }>('/settings/commission-agents'),
  });
  const { data: editRes } = useQuery({
    queryKey: ['admin-sale-detail', id],
    queryFn: () =>
      apiRequest<{ sale: Record<string, unknown>; lines: Record<string, unknown>[] }>(
        `/sales/show?id=${id}`
      ),
    enabled: isEdit,
  });

  useEffect(() => {
    if (isEdit) return;
    const list = custRes?.contacts ?? [];
    if (list.length > 0 && !list.some((c) => Number(c.id) === Number(contactId))) {
      const def =
        list.find((c) => Boolean(Number(c.is_default ?? 0))) ??
        list.find((c) => /walk[\s-]*in/i.test(String(c.name ?? '')));
      setContactId(def ? Number(def.id) : 0);
    }
  }, [custRes?.contacts, contactId, isEdit]);

  useEffect(() => {
    if (!editRes?.sale) return;
    const s = editRes.sale;
    const loadedStatus = String(s.status ?? 'final');
    setInitialStatus(loadedStatus);
    setStatusState(loadedStatus);
    setLocationId(Number(s.location_id ?? 1));
    setContactId(Number(s.contact_id ?? 1));
    setCommissionAgent(s.commission_agent ? String(s.commission_agent) : '');
    setInvoiceNo(String(s.invoice_no ?? ''));
    setTxDate(s.transaction_date ? toLocalDateTimeInput(String(s.transaction_date)) : toLocalDateTimeInput());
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
    setError(null);
    const avail = item.qty_available !== undefined ? Number(item.qty_available) : undefined;
    if (status === 'final' && avail !== undefined && avail <= 0) {
      setError(
        isBn
          ? `"${item.product_name}"-এর স্টক ০ (স্টক নেই), তাই বিক্রি করা যাবে না।`
          : `"${item.product_name}" is out of stock (0 available).`
      );
      return;
    }
    const existing = lines.find((l) => l.variation_id === item.variation_id);
    if (status === 'final' && existing && avail !== undefined && existing.quantity + 1 > avail) {
      setError(
        isBn
          ? `"${item.product_name}"-এর স্টক মাত্র ${Math.round(avail)} টি আছে।`
          : `Only ${Math.round(avail)} unit(s) available for "${item.product_name}".`
      );
      return;
    }
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.variation_id === item.variation_id);
      if (idx >= 0) return prev.map((l, i) => (i === idx ? { ...l, quantity: l.quantity + 1 } : l));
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

  const { itemsGross, productDiscountTotal, lineTaxTotal, subtotal } = useMemo(
    () => computeSaleLineTotals(lines, taxMap),
    [lines, taxMap]
  );

  const saleOfferItems = useMemo(
    () =>
      lines.map((l) => {
        const afterDisc =
          l.line_discount_type === 'percentage'
            ? l.unit_price_before_discount * (1 - Math.min(100, l.line_discount_amount) / 100)
            : Math.max(0, l.unit_price_before_discount - l.line_discount_amount);
        return { variation_id: l.variation_id, quantity: l.quantity, unit_price: afterDisc };
      }),
    [lines]
  );
  const { preview: offerPreview, loading: offerLoading } = useAdminOfferPreview({
    locationId,
    contactId,
    items: saleOfferItems,
    couponCode: appliedCouponCode,
    rewardCreditsToUse: appliedRcCredits,
    enabled: !isEdit,
  });
  const couponDiscAmt = offerPreview?.coupon_discount ?? 0;
  const rcDiscAmt = offerPreview?.reward_credit?.discount_amount ?? 0;
  const rcApplied = offerPreview?.reward_credit?.credits_applied ?? 0;
  const effectiveCouponCode = offerPreview?.applied_coupon ? appliedCouponCode : '';
  const couponFreeShip = Boolean(offerPreview?.applied_coupon?.free_shipping);

  const discTotal =
    discType === 'percentage' ? subtotal * (Math.min(100, Number(discAmount || 0)) / 100) : Number(discAmount || 0);
  const taxable = Math.max(0, subtotal - discTotal - couponDiscAmt);
  const orderTaxAmt = taxable * ((orderTaxId ? taxMap[orderTaxId] ?? 0 : 0) / 100);
  const selectedCustomer = useMemo(
    () => (custRes?.contacts ?? []).find((c) => Number(c.id) === Number(contactId)),
    [custRes?.contacts, contactId]
  );
  const netBeforeInvestorDiscount = Math.max(0, taxable + orderTaxAmt + (couponFreeShip ? 0 : Number(shippingCharges || 0)) - rcDiscAmt);
  // Turned off per official agreement Clause 9
  void selectedCustomer;
  const investorDiscountAmt = 0;
  const grandTotal = Math.ceil(Math.max(0, Math.round(netBeforeInvestorDiscount * 100) / 100));

  const saveSale = async (mode: 'paid' | 'due' | 'print' | 'default') => {
    if (!contactId || contactId <= 0) {
      return setError(isBn ? 'অনুগ্রহ করে একজন কাস্টমার নির্বাচন করুন।' : 'Please select a customer.');
    }
    if (lines.length === 0) return setError('কমপক্ষে একটি পণ্য যোগ করুন।');
    if (status === 'final') {
      const invalidLine = lines.find(
        (l) => l.current_stock !== undefined && (l.current_stock <= 0 || l.quantity > l.current_stock)
      );
      if (invalidLine) {
        return setError(
          isBn
            ? `"${invalidLine.name}"-এর পর্যাপ্ত স্টক নেই (স্টক: ${invalidLine.current_stock ?? 0}, চাওয়া হয়েছে: ${invalidLine.quantity})।`
            : `Insufficient stock for "${invalidLine.name}" (Stock: ${invalidLine.current_stock ?? 0}, Requested: ${invalidLine.quantity}).`
        );
      }
    }
    setSaving(true);
    setError(null);
    try {
      const allowInlinePayment = !isEdit || initialStatus !== 'final';
      const paidVal =
        status !== 'final' || mode === 'due'
          ? 0
          : Number(paidAmount || 0) > 0
            ? Number(paidAmount)
            : mode === 'print' ? grandTotal : 0;

      const res = await apiRequest<{ id: number }>(
        isEdit ? `/sales/update?id=${id}` : '/sales/create',
        {
          method: isEdit ? 'PUT' : 'POST',
          body: JSON.stringify({
            location_id: locationId, contact_id: contactId, status, invoice_no: invoiceNo || undefined,
            transaction_date: txDate, commission_agent: commissionAgent ? Number(commissionAgent) : null,
            discount_type: discType, discount_amount: Number(discAmount || 0),
            tax_id: orderTaxId ? Number(orderTaxId) : null, shipping_charges: Number(shippingCharges || 0),
            shipping_status: shippingStatus || null, shipping_details: shippingDetails || null,
            delivered_to: deliveredTo || null, additional_notes: saleNote, staff_note: staffNote,
            ...(effectiveCouponCode ? { coupon_code: effectiveCouponCode } : {}),
            ...(rcApplied > 0 ? { reward_credits_to_use: rcApplied } : {}),
            ...(!allowInlinePayment ? {} : {
              save_mode: mode === 'due' ? 'due' : undefined, paid_amount: paidVal,
              payment_method: payMethod, account_id: accountId ? Number(accountId) : null, paid_on: paidOn, payment_note: payNote,
            }),
            items: lines.map((l) => ({
              product_id: l.product_id, variation_id: l.variation_id, quantity: l.quantity,
              unit_price_before_discount: l.unit_price_before_discount,
              line_discount_type: l.line_discount_type, line_discount_amount: l.line_discount_amount,
              tax_id: l.tax_id ? Number(l.tax_id) : null, sell_line_note: l.sell_line_note,
            })),
          }),
        }
      );
      await qc.invalidateQueries({ queryKey: ['admin-sales-list'] });
      if (mode === 'print') {
        setPrintDocs([await apiRequest<PrintableSaleDetail>(`/sales/show?id=${res.id}`)]);
      } else {
        navigate(status === 'draft' ? '/sells/drafts' : status === 'quotation' ? '/sells/quotations' : '/sells');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'বিক্রয় সেভ করতে ব্যর্থ হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickCustomer = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCustMobile.trim()) return;
    try {
      const created = await apiRequest<{ id: number }>('/contacts/create', {
        method: 'POST',
        body: JSON.stringify({
          type: 'customer',
          first_name: newCustName.trim(),
          mobile: newCustMobile.trim(),
          email: newCustEmail.trim(),
          address_line_1: newCustAddress.trim(),
          supplier_business_name: newCustMore.businessName.trim(),
          tax_number: newCustMore.taxNo.trim(),
          credit_limit: newCustMore.creditLimit !== '' ? Number(newCustMore.creditLimit) : undefined,
          opening_balance: newCustMore.openingBalance !== '' ? Number(newCustMore.openingBalance) : 0,
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-sale-customers'] });
      setContactId(created.id);
      setNewCustName(''); setNewCustMobile(''); setNewCustEmail(''); setNewCustAddress('');
      setNewCustMore({ businessName: '', taxNo: '', creditLimit: '', openingBalance: '' });
      setCustModal(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'কাস্টমার যোগ করা যায়নি।');
    }
  };

  return {
    isEdit, initialStatus, locations, navigate, status, setStatus, locationId, setLocationId, contactId, setContactId,
    commissionAgent, setCommissionAgent, invoiceNo, setInvoiceNo, txDate, setTxDate, lines, setLines,
    discType, setDiscType, discAmount, setDiscAmount, orderTaxId, setOrderTaxId, shippingCharges, setShippingCharges,
    shippingStatus, setShippingStatus, shippingDetails, setShippingDetails, deliveredTo, setDeliveredTo,
    saleNote, setSaleNote, staffNote, setStaffNote, paidAmount, setPaidAmount, paidOn, setPaidOn,
    payMethod, setPayMethod, accountId, setAccountId, payNote, setPayNote, custModal, setCustModal, newCustName, setNewCustName,
    newCustMobile, setNewCustMobile, newCustEmail, setNewCustEmail,
    newCustAddress, setNewCustAddress, newCustMore, setNewCustMore,
    printDocs, setPrintDocs, error, saving,
    bulkCatId, setBulkCatId, catalogRes, custRes, taxRates, agentRes, taxMap, addLine,
    itemsGross, productDiscountTotal, lineTaxTotal, discTotal, orderTaxAmt, investorDiscountAmt, grandTotal,
    couponInput, setCouponInput, appliedCouponCode, setAppliedCouponCode, offerPreview, offerLoading, couponDiscAmt,
    rcInput, setRcInput, appliedRcCredits, setAppliedRcCredits, rcDiscAmt, rcApplied,
    saveSale, handleQuickCustomer,
  };
}

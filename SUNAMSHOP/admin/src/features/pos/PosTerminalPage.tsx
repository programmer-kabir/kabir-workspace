import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  CreditCard,
  FileText,
  Lock,
  PauseCircle,
  Plus,
  Printer,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { Can } from '../../lib/permissions';
import { formatBDT } from '../../lib/formatters';
import { PAYMENT_METHODS, parseWeighingBarcode } from '../../lib/sales-constants';
import type { SearchProductItem } from '../../components/ui/ProductSearchBox';
import { Modal } from '../../components/ui/Modal';
import { SelectField } from '../../components/ui/SelectField';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { ReceiptPrintModal, type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';
import { CloseRegisterModal, type OpenRegisterInfo } from './CashRegisterPage';

interface CartLine {
  product_id: number;
  variation_id: number;
  name: string;
  sku: string;
  unit_short_name: string;
  available_qty: number;
  enable_stock: boolean;
  quantity: number;
  unit_price: number;
  line_discount_type: 'fixed' | 'percentage';
  line_discount_amount: number;
  tax_id: number | null;
  tax_rate: number;
  sell_line_note: string;
}

interface DiscountRule {
  id: number;
  name: string;
  product_ids: number[];
  brand_id: number | null;
  category_id: number | null;
  location_id: number | null;
  discount_type: 'fixed' | 'percentage';
  discount_amount: string;
}

export function PosTerminalPage() {
  const { locations } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const barcodeRef = useRef<HTMLInputElement>(null);
  const payAmountRef = useRef<HTMLInputElement>(null);

  const [locationId, setLocationId] = useState<number>(() => locations[0]?.id ?? 1);
  const [contactId, setContactId] = useState<number>(1);
  const [priceGroupId, setPriceGroupId] = useState<number>(0);
  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('');
  const [brandFilter, setBrandFilter] = useState<string>('');
  const [cart, setCart] = useState<CartLine[]>([]);

  const [discType, setDiscType] = useState<'fixed' | 'percentage'>('fixed');
  const [discValue, setDiscValue] = useState('0');
  const [taxId, setTaxId] = useState<string>('');
  const [shippingCharges, setShippingCharges] = useState('0');
  const [saleNote, setSaleNote] = useState('');

  const [payModal, setPayModal] = useState(false);
  const [payments, setPayments] = useState<{ amount: string; method: string; note: string }[]>([
    { amount: '', method: 'cash', note: '' },
  ]);

  const [closeModal, setCloseModal] = useState(false);
  const [suspModal, setSuspModal] = useState(false);
  const [custModal, setCustModal] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustMobile, setNewCustMobile] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');

  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast, clear, success: showToastSuccess } = useLuxuryToast();

  // Cash Register Gate
  const { data: regRes, isLoading: regLoading } = useQuery({
    queryKey: ['admin-register-status'],
    queryFn: () =>
      apiRequest<{
        has_open_register: boolean;
        register: OpenRegisterInfo | null;
        suspended_sales: { id: number; invoice_no: string; customer_name: string; final_total: string }[];
        active_discounts: DiscountRule[];
      }>('/pos/register-status'),
  });

  useEffect(() => {
    if (!regLoading && regRes && !regRes.has_open_register) {
      navigate('/cash-register/create', { replace: true });
    }
  }, [regLoading, regRes, navigate]);

  useEffect(() => {
    if (searchParams.get('close_register') === '1' && regRes?.has_open_register) {
      setCloseModal(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, regRes, setSearchParams]);

  // Catalog & customers (only fetch once cash register gate confirms open)
  const registerOpen = Boolean(regRes?.has_open_register);
  const { data: custRes } = useQuery({
    queryKey: ['admin-pos-customers'],
    queryFn: () =>
      apiRequest<{
        contacts: {
          id: number;
          name: string;
          mobile: string | null;
          contact_id: string;
          is_approved_investor?: boolean;
        }[];
      }>('/contacts/list?type=customer'),
    enabled: registerOpen,
  });

  // Auto-select a valid existing customer if default ID is missing (e.g. after clearing contacts)
  useEffect(() => {
    const list = custRes?.contacts ?? [];
    if (list.length > 0 && !list.some((c) => Number(c.id) === Number(contactId))) {
      setContactId(Number(list[0].id));
    }
  }, [custRes?.contacts, contactId]);
  const { data: catRes } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<{ categories: { id: number; name: string }[] }>('/products/categories'),
    enabled: registerOpen,
  });
  const { data: brandRes } = useQuery({
    queryKey: ['admin-brands'],
    queryFn: () => apiRequest<{ brands: { id: number; name: string }[] }>('/products/brands'),
    enabled: registerOpen,
  });
  const { data: spgRes } = useQuery({
    queryKey: ['admin-price-groups'],
    queryFn: () => apiRequest<{ price_groups: { id: number; name: string }[] }>('/products/price-groups'),
    enabled: registerOpen,
  });
  const { data: taxRes } = useQuery({
    queryKey: ['admin-tax-rates'],
    queryFn: () => apiRequest<{ tax_rates: { id: number; name: string; amount: string }[] }>('/settings/tax-rates'),
    enabled: registerOpen,
  });

  const { data: prodRes } = useQuery({
    queryKey: ['admin-pos-products', barcodeQuery, locationId, catFilter, brandFilter, priceGroupId],
    queryFn: () =>
      apiRequest<{ items: SearchProductItem[] }>(
        `/products/search?sellable_only=1&limit=40&location_id=${locationId}&price_group_id=${priceGroupId}&q=${encodeURIComponent(barcodeQuery)}&category_id=${catFilter}&brand_id=${brandFilter}`
      ),
    enabled: registerOpen,
  });

  const gridProducts = prodRes?.items ?? [];
  const taxRates = taxRes?.tax_rates ?? [];
  const activeDiscounts = regRes?.active_discounts ?? [];

  const matchDiscount = (item: SearchProductItem): { type: 'fixed' | 'percentage'; amount: number } => {
    for (const d of activeDiscounts) {
      if (d.location_id && Number(d.location_id) !== locationId) continue;
      const matchesProd = d.product_ids?.includes(item.product_id);
      const matchesCat = d.category_id && item.category_id && Number(d.category_id) === Number(item.category_id);
      const matchesBrand = d.brand_id && item.brand_id && Number(d.brand_id) === Number(item.brand_id);
      if (matchesProd || matchesCat || matchesBrand) {
        return { type: d.discount_type, amount: Number(d.discount_amount) };
      }
    }
    return { type: 'fixed', amount: 0 };
  };

  const addToCart = (item: SearchProductItem, qtyOverride = 1) => {
    setError(null);
    const price = item.group_price_inc_tax
      ? Number(item.group_price_inc_tax)
      : Number(item.sell_price_inc_tax ?? item.default_sell_price ?? 0);
    const disc = matchDiscount(item);

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.variation_id === item.variation_id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: Number((next[idx].quantity + qtyOverride).toFixed(3)) };
        return next;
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
          unit_short_name: item.unit_short_name ?? 'Pc',
          available_qty: Number(item.qty_available),
          enable_stock: Number(item.enable_stock ?? 1) === 1,
          quantity: qtyOverride,
          unit_price: price,
          line_discount_type: disc.type,
          line_discount_amount: disc.amount,
          tax_id: item.tax_id ?? null,
          tax_rate: Number(item.tax_rate ?? 0),
          sell_line_note: '',
        },
      ];
    });
  };

  const handleBarcodeEnter = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const raw = barcodeQuery.trim();
    if (!raw) return;

    const weighed = parseWeighingBarcode(raw);
    const lookupSku = weighed ? weighed.sku : raw;
    const qty = weighed ? weighed.weightQty : 1;

    const exact = gridProducts.find(
      (p) => p.sub_sku.toLowerCase() === lookupSku.toLowerCase() || p.sku.toLowerCase() === lookupSku.toLowerCase()
    );
    if (exact) {
      addToCart(exact, qty);
      setBarcodeQuery('');
      return;
    }

    try {
      const res = await apiRequest<{ items: SearchProductItem[] }>(
        `/products/search?sellable_only=1&limit=5&location_id=${locationId}&price_group_id=${priceGroupId}&q=${encodeURIComponent(lookupSku)}`
      );
      if (res.items.length > 0) {
        addToCart(res.items[0], qty);
        setBarcodeQuery('');
      } else {
        setError(`SKU / Barcode "${lookupSku}" খুঁজে পাওয়া যায়নি।`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Barcode search failed.');
    }
  };

  const lineNetTotal = (l: CartLine) => {
    const afterDisc =
      l.line_discount_type === 'percentage'
        ? l.unit_price * (1 - Math.min(100, l.line_discount_amount) / 100)
        : Math.max(0, l.unit_price - l.line_discount_amount);
    const incTax = afterDisc * (1 + l.tax_rate / 100);
    return l.quantity * incTax;
  };

  const { itemsGross, productDiscountTotal, lineTaxTotal, subtotal } = useMemo(() => {
    let gross = 0;
    let prodDisc = 0;
    let lTax = 0;
    let sub = 0;
    for (const l of cart) {
      const unitGross = Math.max(0, l.unit_price);
      const discPerUnit =
        l.line_discount_type === 'percentage'
          ? unitGross * (Math.min(100, Math.max(0, l.line_discount_amount)) / 100)
          : Math.min(unitGross, Math.max(0, l.line_discount_amount));
      const afterDisc = Math.max(0, unitGross - discPerUnit);
      const taxPerUnit = afterDisc * (l.tax_rate / 100);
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
  }, [cart]);
  const orderDiscount = useMemo(() => {
    const v = Math.max(0, Number(discValue || 0));
    return discType === 'percentage' ? subtotal * (Math.min(100, v) / 100) : v;
  }, [subtotal, discType, discValue]);
  const orderTaxPct = useMemo(() => {
    const t = taxRates.find((tr) => String(tr.id) === taxId);
    return t ? Number(t.amount) : 0;
  }, [taxRates, taxId]);
  const orderTaxAmt = Math.max(0, subtotal - orderDiscount) * (orderTaxPct / 100);
  const selectedCustomer = useMemo(
    () => (custRes?.contacts ?? []).find((c) => Number(c.id) === Number(contactId)),
    [custRes?.contacts, contactId]
  );
  const isApprovedInvestor = Boolean(selectedCustomer?.is_approved_investor);
  const netBeforeInvestorDiscount = Math.max(0, subtotal - orderDiscount + orderTaxAmt + Number(shippingCharges || 0));
  const investorDiscountAmt = isApprovedInvestor
    ? Math.round(netBeforeInvestorDiscount * 0.02 * 100) / 100
    : 0;
  const grandTotal = Math.ceil(Math.max(0, Math.round((netBeforeInvestorDiscount - investorDiscountAmt) * 100) / 100));

  const totalTendered = payments.reduce((s, p) => s + Math.max(0, Number(p.amount || 0)), 0);
  const changeReturn = Math.max(0, totalTendered - grandTotal);

  // Keyboard shortcuts: F2 (Pay modal), F4 (Focus barcode search), Shift+* (Select last line qty)
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'F4') {
        ev.preventDefault();
        barcodeRef.current?.focus();
      } else if (ev.key === 'F2') {
        ev.preventDefault();
        if (cart.length > 0) {
          setPayments([{ amount: grandTotal.toFixed(2), method: 'cash', note: '' }]);
          setPayModal(true);
          setTimeout(() => payAmountRef.current?.select(), 50);
        }
      } else if (ev.shiftKey && ev.key === '*') {
        const qtyInput = document.querySelector<HTMLInputElement>('[data-pos-qty="last"]');
        if (qtyInput) {
          ev.preventDefault();
          qtyInput.focus();
          qtyInput.select();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cart.length, grandTotal]);

  const submitSale = async (opts: {
    status: 'final' | 'draft' | 'quotation';
    saveMode?: 'paid' | 'due';
    isSuspended?: boolean;
    printAfter?: boolean;
    overridePayments?: { amount: string; method: string; note: string }[];
  }) => {
    if (cart.length === 0) {
      setError('কার্টে কমপক্ষে একটি পণ্য যোগ করুন।');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const activePayments = opts.overridePayments ?? payments;
      const paymentPayload =
        opts.status === 'final' && opts.saveMode !== 'due' && !opts.isSuspended
          ? activePayments
              .filter((p) => Number(p.amount) > 0)
              .map((p) => ({ amount: Number(p.amount), method: p.method, note: p.note }))
          : [];

      if (opts.status === 'final' && opts.saveMode === 'paid' && paymentPayload.length === 0) {
        paymentPayload.push({ amount: grandTotal, method: 'cash', note: '' });
      }

      const res = await apiRequest<{ id: number; invoice_no: string }>('/pos/create', {
        method: 'POST',
        body: JSON.stringify({
          location_id: locationId,
          contact_id: contactId,
          selling_price_group_id: priceGroupId || null,
          status: opts.status,
          is_suspended: opts.isSuspended ? 1 : 0,
          discount_type: discType,
          discount_amount: Math.max(0, Number(discValue || 0)),
          tax_id: taxId ? Number(taxId) : null,
          shipping_charges: Math.max(0, Number(shippingCharges || 0)),
          additional_notes: saleNote,
          save_mode: opts.saveMode ?? 'paid',
          items: cart.map((l) => ({
            product_id: l.product_id,
            variation_id: l.variation_id,
            quantity: l.quantity,
            unit_price_before_discount: l.unit_price,
            line_discount_type: l.line_discount_type,
            line_discount_amount: l.line_discount_amount,
            tax_id: l.tax_id,
            sell_line_note: l.sell_line_note,
          })),
          payments: paymentPayload,
        }),
      });

      setPayModal(false);
      setCart([]);
      setDiscType('fixed');
      setDiscValue('0');
      setTaxId('');
      setShippingCharges('0');
      setSaleNote('');
      setPayments([{ amount: '0', method: 'cash', note: '' }]);
      await qc.invalidateQueries({ queryKey: ['admin-register-status'] });
      await qc.invalidateQueries({ queryKey: ['admin-pos-products'] });

      showToastSuccess(
        opts.isSuspended
          ? 'বিল সাসপেন্ড করা হয়েছে!'
          : opts.status === 'quotation'
            ? 'কোটেশন সেভ হয়েছে!'
            : opts.status === 'draft'
              ? 'ড্রাফট সেভ হয়েছে!'
              : `ইনভয়েস ${res.invoice_no} সফলভাবে সেভ হয়েছে!`
      );

      if (opts.printAfter) {
        try {
          const receipt = await apiRequest<PrintableSaleDetail>(`/pos/receipt?id=${res.id}`);
          setPrintDocs([receipt]);
        } catch {
          setError(`ইনভয়েস ${res.invoice_no} সেভ হয়েছে, কিন্তু রিসিট লোড করা যায়নি।`);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'POS সেল সেভ করতে ব্যর্থ হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustName.trim()) return;
    try {
      const created = await apiRequest<{ id: number }>('/contacts/create', {
        method: 'POST',
        body: JSON.stringify({
          type: 'customer',
          first_name: newCustName.trim(),
          mobile: newCustMobile.trim(),
          email: newCustEmail.trim(),
        }),
      });
      await qc.invalidateQueries({ queryKey: ['admin-pos-customers'] });
      setContactId(created.id);
      setNewCustName('');
      setNewCustMobile('');
      setNewCustEmail('');
      setCustModal(false);
      showToastSuccess('নতুন কাস্টমার যোগ হয়েছে!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'কাস্টমার যোগ করা যায়নি।');
    }
  };

  const totalQty = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);

  if (regLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-500/15 p-8 text-center text-sm opacity-70">
        Checking Cash Register status...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top POS Bar */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="w-44">
            <SelectField
              ariaLabel="শাখা নির্বাচন"
              size="sm"
              value={locationId}
              onChange={(val) => setLocationId(Number(val))}
              options={locations.map((l) => ({
                value: String(l.id),
                label: `${l.name} (${l.location_id})`,
              }))}
            />
          </div>

          <div className="w-48">
            <SelectField
              ariaLabel="প্রাইস গ্রুপ"
              size="sm"
              value={priceGroupId}
              onChange={(val) => setPriceGroupId(Number(val))}
              options={[
                { value: '0', label: 'ডিফল্ট বিক্রয়মূল্য' },
                ...(spgRes?.price_groups ?? []).map((pg) => ({
                  value: String(pg.id),
                  label: pg.name,
                })),
              ]}
            />
          </div>

          <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-500/5 border border-slate-500/15 text-[11px] opacity-75">
            <span>Shortcuts:</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-500/15 font-semibold">F2</kbd>
            <span>Pay</span>
            <span>·</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-500/15 font-semibold">F4</kbd>
            <span>Scan</span>
            <span>·</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-500/15 font-semibold">Shift+*</kbd>
            <span>Qty</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSuspModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 border border-amber-500/25 text-xs font-semibold transition-colors cursor-pointer"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            <span>Suspended ({regRes?.suspended_sales.length ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setCloseModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Close Register</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium rounded-xl px-4 py-2.5">
          {error}
        </div>
      )}

      {/* Main 2-column POS Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: Customer, Scan, Cart & Totals */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-5 flex gap-1.5 items-center">
                <div className="flex-1 min-w-0">
                  <SelectField
                    ariaLabel="কাস্টমার নির্বাচন"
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
                <Can permission="customer.create">
                  <button
                    type="button"
                    onClick={() => setCustModal(true)}
                    className="px-2.5 py-2 rounded-xl bg-sky-500/15 text-sky-700 border border-sky-500/25 hover:bg-sky-500/25 transition-colors cursor-pointer"
                    title="New Customer"
                  >
                    <UserPlus className="w-4 h-4" />
                  </button>
                </Can>
              </div>

              <div className="sm:col-span-7 relative">
                <Search className="w-4 h-4 opacity-45 absolute left-3.5 top-2.5 pointer-events-none" />
                <input
                  ref={barcodeRef}
                  type="text"
                  value={barcodeQuery}
                  onChange={(e) => setBarcodeQuery(e.target.value)}
                  onKeyDown={(e) => void handleBarcodeEnter(e)}
                  placeholder="Enter Product name / SKU / Scan barcode (Press Enter)"
                  className="w-full pl-10 pr-3.5 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/35"
                />
              </div>
            </div>

            {/* Cart Table */}
            <div className="border border-slate-500/15 rounded-xl overflow-x-auto max-h-[345px] overflow-y-auto ss-thin-scroll">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-500/8 border-b border-slate-500/15 sticky top-0 backdrop-blur-xs">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">পণ্য</th>
                    <th className="py-2.5 px-2 w-28 font-semibold">পরিমাণ</th>
                    <th className="py-2.5 px-2 w-24 font-semibold">একক মূল্য</th>
                    <th className="py-2.5 px-2 w-24 font-semibold">ডিসকাউন্ট</th>
                    <th className="py-2.5 px-3 text-right font-semibold">সাবটোটাল</th>
                    <th className="py-2.5 px-2 w-8"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-500/12">
                  {cart.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center opacity-50">
                        ডান পাশের তালিকা থেকে বা বারকোড স্ক্যান করে পণ্য যোগ করুন
                      </td>
                    </tr>
                  ) : (
                    cart.map((l, idx) => (
                      <tr key={l.variation_id} className="hover:bg-slate-500/5 transition-colors">
                        <td className="py-2.5 px-3">
                          <div className="font-semibold leading-snug">{l.name}</div>
                          <div className="text-[10.5px] opacity-60 mt-0.5 ss-num">
                            {l.sku} · Stock: {l.available_qty.toFixed(2)} {l.unit_short_name}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, quantity: Math.max(0.01, x.quantity - 1) } : x
                                  )
                                )
                              }
                              className="w-6 h-6 rounded-lg border border-slate-500/20 bg-slate-500/10 hover:bg-slate-500/20 font-bold cursor-pointer"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              data-pos-qty={idx === cart.length - 1 ? 'last' : undefined}
                              value={l.quantity}
                              onChange={(e) => {
                                const q = Math.max(0.01, Number(e.target.value || 1));
                                setCart((prev) =>
                                  prev.map((x, i) => (i === idx ? { ...x, quantity: q } : x))
                                );
                              }}
                              className="w-12 text-center px-1 py-1 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num font-semibold"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, quantity: x.quantity + 1 } : x
                                  )
                                )
                              }
                              className="w-6 h-6 rounded-lg border border-slate-500/20 bg-slate-500/10 hover:bg-slate-500/20 font-bold cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={l.unit_price}
                            onChange={(e) => {
                              const up = Math.max(0, Number(e.target.value || 0));
                              setCart((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, unit_price: up } : x))
                              );
                            }}
                            className="w-20 px-2 py-1 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num font-medium"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="flex items-center gap-1">
                            <select
                              value={l.line_discount_type}
                              onChange={(e) => {
                                const dt = e.target.value === 'percentage' ? 'percentage' : 'fixed';
                                setCart((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, line_discount_type: dt } : x
                                  )
                                );
                              }}
                              className="px-1 py-1 border border-slate-500/20 rounded-lg bg-slate-500/5 text-[11px]"
                            >
                              <option value="fixed" className="text-slate-800">৳</option>
                              <option value="percentage" className="text-slate-800">%</option>
                            </select>
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              value={l.line_discount_amount}
                              onChange={(e) => {
                                const d = Math.max(0, Number(e.target.value || 0));
                                setCart((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, line_discount_amount: d } : x
                                  )
                                );
                              }}
                              className="w-14 px-1.5 py-1 border border-slate-500/20 bg-slate-500/5 rounded-lg ss-num"
                            />
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold ss-num">
                          {formatBDT(lineNetTotal(l))}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                            aria-label="Remove item"
                            className="p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals & Action Bar */}
          <div className="border-t border-slate-500/15 pt-3.5 space-y-3.5 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold opacity-65 mb-1">Discount</label>
                <div className="flex gap-1">
                  <select
                    value={discType}
                    onChange={(e) => setDiscType(e.target.value as 'fixed' | 'percentage')}
                    className="px-2 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl"
                  >
                    <option value="fixed" className="text-slate-800">৳</option>
                    <option value="percentage" className="text-slate-800">%</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discValue}
                    onChange={(e) => setDiscValue(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold opacity-65 mb-1">Order Tax</label>
                <select
                  value={taxId}
                  onChange={(e) => setTaxId(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl"
                >
                  <option value="" className="text-slate-800">None</option>
                  {taxRates.map((tr) => (
                    <option key={tr.id} value={tr.id} className="text-slate-800">
                      {tr.name} ({Number(tr.amount)}%)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold opacity-65 mb-1">Shipping</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={shippingCharges}
                  onChange={(e) => setShippingCharges(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
                />
              </div>

              <div
                style={{
                  backgroundColor: 'var(--ss-sidebar-active-bg)',
                  color: 'var(--ss-sidebar-active-text)',
                }}
                className="rounded-xl px-3.5 py-2 flex flex-col justify-center text-right shadow-xs"
              >
                <div className="flex items-center justify-between text-[10px] opacity-80">
                  <span>{cart.length} items ({totalQty})</span>
                  <span>Payable</span>
                </div>
                {investorDiscountAmt > 0 && (
                  <div className="text-[10px] font-semibold text-emerald-300 ss-num">
                    Investor 2%: -{formatBDT(investorDiscountAmt)}
                  </div>
                )}
                <span className="text-lg font-bold tracking-tight ss-num">
                  {formatBDT(grandTotal)}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitSale({ status: 'draft' })}
                className="px-3 py-2 rounded-xl border border-slate-500/20 bg-slate-500/8 hover:bg-slate-500/15 font-semibold transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 inline mr-1 opacity-75" />
                Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitSale({ status: 'quotation' })}
                className="px-3 py-2 rounded-xl border border-indigo-500/20 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-600 font-semibold transition-colors cursor-pointer"
              >
                Quotation
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitSale({ status: 'draft', isSuspended: true })}
                className="px-3 py-2 rounded-xl border border-amber-500/25 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 font-semibold transition-colors cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5 inline mr-1" />
                Suspend
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void submitSale({ status: 'final', saveMode: 'due', printAfter: false })}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                DUE Sell
              </button>
              <button
                type="button"
                disabled={saving || cart.length === 0}
                onClick={() => {
                  setPayments([{ amount: grandTotal.toFixed(2), method: 'cash', note: '' }]);
                  setPayModal(true);
                }}
                style={{ backgroundColor: 'var(--ss-accent)' }}
                className="px-4 py-2 rounded-xl hover:brightness-110 disabled:opacity-50 text-white font-semibold shadow-xs transition-all ml-auto cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5 inline mr-1.5" />
                Multi-Pay (F2)
              </button>
              <button
                type="button"
                disabled={saving || cart.length === 0}
                onClick={() => {
                  const cashRows = [{ amount: grandTotal.toFixed(2), method: 'cash', note: '' }];
                  setPayments(cashRows);
                  void submitSale({
                    status: 'final',
                    saveMode: 'paid',
                    printAfter: true,
                    overridePayments: cashRows,
                  });
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5 inline mr-1.5" />
                Cash & Print
              </button>
            </div>
          </div>
        </div>

        {/* Right: Category/Brand Filters & Product Tiles */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 sm:p-5 flex flex-col space-y-3.5">
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <SelectField
              ariaLabel="ক্যাটাগরি ফিল্টার"
              size="sm"
              value={catFilter}
              onChange={setCatFilter}
              options={[
                { value: '', label: 'All Categories' },
                ...(catRes?.categories ?? []).map((c) => ({ value: String(c.id), label: c.name })),
              ]}
            />
            <SelectField
              ariaLabel="ব্র্যান্ড ফিল্টার"
              size="sm"
              value={brandFilter}
              onChange={setBrandFilter}
              options={[
                { value: '', label: 'All Brands' },
                ...(brandRes?.brands ?? []).map((b) => ({ value: String(b.id), label: b.name })),
              ]}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[490px] overflow-y-auto pr-1 ss-thin-scroll">
            {gridProducts.length === 0 ? (
              <div className="col-span-full py-12 text-center text-xs opacity-50">
                কোনো বিক্রয়যোগ্য পণ্য পাওয়া যায়নি।
              </div>
            ) : (
              gridProducts.map((item) => {
                const price = item.group_price_inc_tax
                  ? Number(item.group_price_inc_tax)
                  : Number(item.sell_price_inc_tax ?? item.default_sell_price ?? 0);
                const avail = Number(item.qty_available);
                return (
                  <button
                    key={item.variation_id}
                    type="button"
                    onClick={() => addToCart(item)}
                    className="text-left p-3 rounded-xl border border-slate-500/15 bg-slate-500/5 hover:bg-slate-500/10 hover:border-blue-500/40 active:scale-[0.98] transition-all flex flex-col justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="text-xs font-semibold line-clamp-2 leading-snug">
                        {item.product_name}
                        {item.variation_name !== 'DUMMY' ? ` (${item.variation_name})` : ''}
                      </div>
                      <div className="text-[10px] opacity-55 mt-1">{item.sub_sku}</div>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-slate-500/12 text-[11px]">
                      <span className="font-bold ss-num" style={{ color: 'var(--ss-accent)' }}>
                        {formatBDT(price)}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ss-num ${
                          avail > 0
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : 'bg-rose-500/10 text-rose-500'
                        }`}
                      >
                        {avail.toFixed(0)} {item.unit_short_name}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Multi-Payment Modal */}
      <Modal open={payModal} onClose={() => setPayModal(false)} title="পেমেন্ট ও প্রিন্ট (POS Checkout)" maxWidth="max-w-xl">
        <div className="space-y-3.5 text-xs">
          <div
            style={{
              backgroundColor: 'var(--ss-sidebar-active-bg)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="rounded-xl p-3.5 shadow-xs space-y-1"
          >
            <div className="flex justify-between items-center text-[11px] opacity-80">
              <span>Item Total</span>
              <span className="ss-num">{formatBDT(itemsGross)}</span>
            </div>
            {productDiscountTotal > 0 && (
              <div className="flex justify-between items-center text-[11px] text-rose-200">
                <span>Product Discount (-)</span>
                <span className="ss-num">-{formatBDT(productDiscountTotal)}</span>
              </div>
            )}
            {orderDiscount > 0 && (
              <div className="flex justify-between items-center text-[11px] text-rose-200">
                <span>Order Discount (-)</span>
                <span className="ss-num">-{formatBDT(orderDiscount)}</span>
              </div>
            )}
            {(lineTaxTotal + orderTaxAmt) > 0 && (
              <div className="flex justify-between items-center text-[11px] opacity-80">
                <span>Tax (+)</span>
                <span className="ss-num">{formatBDT(lineTaxTotal + orderTaxAmt)}</span>
              </div>
            )}
            {Number(shippingCharges || 0) > 0 && (
              <div className="flex justify-between items-center text-[11px] opacity-80">
                <span>Shipping (+)</span>
                <span className="ss-num">{formatBDT(Number(shippingCharges || 0))}</span>
              </div>
            )}
            {investorDiscountAmt > 0 && (
              <div className="flex justify-between items-center text-[11px] text-emerald-300 font-semibold">
                <span>Extra Investor Discount (2%)</span>
                <span className="ss-num">-{formatBDT(investorDiscountAmt)}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-1.5 border-t border-white/15">
              <span className="font-medium opacity-85">Total Payable</span>
              <span className="text-xl font-bold ss-num">{formatBDT(grandTotal)}</span>
            </div>
          </div>

          <div className="space-y-2">
            {payments.map((p, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center border border-slate-200 rounded-lg p-2">
                <div className="col-span-4">
                  <label className="block text-[10px] text-slate-500">টাকার পরিমাণ *</label>
                  <input
                    ref={idx === 0 ? payAmountRef : undefined}
                    type="number"
                    min="0"
                    step="0.01"
                    value={p.amount}
                    onChange={(e) =>
                      setPayments((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, amount: e.target.value } : x))
                      )
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded font-semibold"
                  />
                </div>
                <div className="col-span-4">
                  <label className="block text-[10px] text-slate-500">পেমেন্টের মাধ্যম *</label>
                  <select
                    value={p.method}
                    onChange={(e) =>
                      setPayments((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, method: e.target.value } : x))
                      )
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded"
                  >
                    {PAYMENT_METHODS.map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-3">
                  <label className="block text-[10px] text-slate-500">নোট</label>
                  <input
                    type="text"
                    value={p.note}
                    onChange={(e) =>
                      setPayments((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, note: e.target.value } : x))
                      )
                    }
                    className="w-full px-2 py-1.5 border border-slate-300 rounded"
                  />
                </div>
                <div className="col-span-1 text-right">
                  {payments.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPayments((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-rose-600 mt-3"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPayments((prev) => [...prev, { amount: '0', method: 'card', note: '' }])}
            className="inline-flex items-center gap-1 text-sky-700 font-semibold hover:underline"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Payment Row
          </button>

          <div className="grid grid-cols-3 gap-2.5 bg-slate-500/8 p-3.5 rounded-xl border border-slate-500/15">
            <div>
              <div className="text-[11px] opacity-65">Total Paying</div>
              <div className="text-sm font-bold ss-num mt-0.5">{formatBDT(totalTendered)}</div>
            </div>
            <div>
              <div className="text-[11px] opacity-65">ফেরত টাকা (Change)</div>
              <div className="text-sm font-bold text-emerald-600 ss-num mt-0.5">{formatBDT(changeReturn)}</div>
            </div>
            <div>
              <div className="text-[11px] opacity-65">ব্যালেন্স (Due)</div>
              <div className="text-sm font-bold text-rose-600 ss-num mt-0.5">
                {formatBDT(Math.max(0, grandTotal - totalTendered))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitSale({ status: 'final', printAfter: false })}
              style={{ backgroundColor: 'var(--ss-accent)' }}
              className="px-4 py-2 rounded-xl hover:brightness-110 text-white font-semibold cursor-pointer"
            >
              সেভ
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void submitSale({ status: 'final', printAfter: true })}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Finalize & Print'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Quick New Customer Modal */}
      <Modal open={custModal} onClose={() => setCustModal(false)} title="নতুন কাস্টমার Add" maxWidth="max-w-sm">
        <form onSubmit={handleQuickCustomer} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">নাম *</label>
            <input
              required
              value={newCustName}
              onChange={(e) => setNewCustName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">মোবাইল</label>
            <input
              value={newCustMobile}
              onChange={(e) => setNewCustMobile(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">ইমেইল (Optional)</label>
            <input
              type="email"
              value={newCustEmail}
              onChange={(e) => setNewCustEmail(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCustModal(false)} className="px-3 py-1.5 rounded border">
              বন্ধ করুন
            </button>
            <button type="submit" className="px-3 py-1.5 rounded bg-[#123b57] text-white font-semibold">
              সেভ
            </button>
          </div>
        </form>
      </Modal>

      {/* Suspended Bills Modal */}
      <Modal open={suspModal} onClose={() => setSuspModal(false)} title="Suspended Sales" maxWidth="max-w-lg">
        <div className="space-y-2 text-xs">
          {(regRes?.suspended_sales ?? []).length === 0 ? (
            <div className="py-6 text-center text-slate-500">কোনো Suspended বিল নেই।</div>
          ) : (
            (regRes?.suspended_sales ?? []).map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between border border-slate-200 rounded-lg p-2.5"
              >
                <div>
                  <div className="font-semibold">{s.invoice_no}</div>
                  <div className="text-slate-500">{s.customer_name}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold">{formatBDT(Number(s.final_total))}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      const detail = await apiRequest<{
                        sale: { location_id: number; contact_id: number };
                        lines: {
                          product_id: number;
                          variation_id: number;
                          product_name: string;
                          variation_name: string;
                          sub_sku: string;
                          unit_short_name: string;
                          quantity: string;
                          unit_price_before_discount: string;
                          line_discount_type: 'fixed' | 'percentage';
                          line_discount_amount: string;
                          tax_id: number | null;
                          sell_line_note: string | null;
                        }[];
                      }>(`/sales/show?id=${s.id}`);
                      setLocationId(detail.sale.location_id);
                      setContactId(detail.sale.contact_id);
                      setCart(
                        detail.lines.map((l) => ({
                          product_id: l.product_id,
                          variation_id: l.variation_id,
                          name: l.product_name,
                          sku: l.sub_sku,
                          unit_short_name: l.unit_short_name ?? 'Pc',
                          available_qty: 999,
                          enable_stock: true,
                          quantity: Number(l.quantity),
                          unit_price: Number(l.unit_price_before_discount),
                          line_discount_type: l.line_discount_type ?? 'fixed',
                          line_discount_amount: Number(l.line_discount_amount || 0),
                          tax_id: l.tax_id,
                          tax_rate: 0,
                          sell_line_note: l.sell_line_note ?? '',
                        }))
                      );
                      await apiRequest(`/sales/delete?id=${s.id}`, { method: 'DELETE' });
                      await qc.invalidateQueries({ queryKey: ['admin-register-status'] });
                      setSuspModal(false);
                    }}
                    className="px-2.5 py-1 rounded bg-sky-600 text-white font-medium"
                  >
                    Resume
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>

      <CloseRegisterModal
        open={closeModal}
        onClose={() => setCloseModal(false)}
        register={regRes?.register ?? null}
        onClosed={async () => {
          setCloseModal(false);
          await qc.invalidateQueries({ queryKey: ['admin-register-status'] });
          navigate('/cash-register/create', { replace: true });
        }}
      />

      {printDocs && (
        <ReceiptPrintModal
          open={true}
          onClose={() => setPrintDocs(null)}
          invoices={printDocs}
          initialMode="80mm"
          autoPrint={Boolean(printDocs[0]?.receipt_settings?.auto_print)}
        />
      )}
      <LuxuryToast toast={toast} onClose={clear} />
    </div>
  );
}

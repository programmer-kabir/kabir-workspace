import React, { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../../lib/api';
import { parseWeighingBarcode } from '../../../lib/sales-constants';
import type { SearchProductItem } from '../../../components/ui/ProductSearchBox';
import type { PrintableSaleDetail } from '../../../components/print/ReceiptPrintModal';
import { resolveNextCart } from './posCartHelpers';
import type { CartLine, DiscountRule, PaymentLineDraft } from './usePosTerminalData';

interface UsePosActionsParams {
  locationId: number;
  contactId: number;
  priceGroupId: number;
  cart: CartLine[];
  setCart: React.Dispatch<React.SetStateAction<CartLine[]>>;
  discType: 'fixed' | 'percentage';
  discValue: string;
  taxId: string;
  shippingCharges: string;
  shippingStatus: string;
  setShippingStatus: (v: string) => void;
  suspendedId: number | null;
  setSuspendedId: (id: number | null) => void;
  saleNote: string;
  couponCode?: string;
  rewardCreditsToUse?: number;
  onClearCoupon?: () => void;
  payments: PaymentLineDraft[];
  setPayments: React.Dispatch<React.SetStateAction<PaymentLineDraft[]>>;
  setPayModal: (v: boolean) => void;
  setDiscType: (t: 'fixed' | 'percentage') => void;
  setDiscValue: (v: string) => void;
  setTaxId: (v: string) => void;
  setShippingCharges: (v: string) => void;
  setSaleNote: (v: string) => void;
  grandTotal: number;
  barcodeQuery: string;
  setBarcodeQuery: (v: string) => void;
  gridProducts: SearchProductItem[];
  activeDiscounts: DiscountRule[];
  setError: (msg: string | null) => void;
  setSaving: (v: boolean) => void;
  showToastSuccess: (msg: string) => void;
  setPrintDocs: (docs: PrintableSaleDetail[] | null) => void;
  barcodeRef: React.RefObject<HTMLInputElement | null>;
  payAmountRef: React.RefObject<HTMLInputElement | null>;
}

export function usePosActions(params: UsePosActionsParams) {
  const qc = useQueryClient();
  const {
    locationId,
    contactId,
    priceGroupId,
    cart,
    setCart,
    discType,
    discValue,
    taxId,
    shippingCharges,
    shippingStatus,
    setShippingStatus,
    suspendedId,
    setSuspendedId,
    saleNote,
    couponCode,
    rewardCreditsToUse = 0,
    onClearCoupon,
    payments,
    setPayments,
    setPayModal,
    setDiscType,
    setDiscValue,
    setTaxId,
    setShippingCharges,
    setSaleNote,
    grandTotal,
    barcodeQuery,
    setBarcodeQuery,
    gridProducts,
    activeDiscounts,
    setError,
    setSaving,
    showToastSuccess,
    setPrintDocs,
    barcodeRef,
    payAmountRef,
  } = params;

  const addToCart = (item: SearchProductItem, qtyOverride = 1) => {
    setError(null);
    const result = resolveNextCart(cart, item, qtyOverride, activeDiscounts, locationId);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.nextCart) setCart(result.nextCart);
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart.length, grandTotal]);

  const submitSale = async (opts: {
    status: 'final' | 'draft' | 'quotation';
    saveMode?: 'paid' | 'due';
    isSuspended?: boolean;
    printAfter?: boolean;
    overridePayments?: PaymentLineDraft[];
  }) => {
    if (!contactId || contactId <= 0) {
      setError('অনুগ্রহ করে একজন কাস্টমার নির্বাচন করুন।');
      return;
    }
    if (cart.length === 0) {
      setError('কার্টে কমপক্ষে একটি পণ্য যোগ করুন।');
      return;
    }
    if (opts.status === 'final' && !opts.isSuspended) {
      const invalid = cart.find(
        (l) => l.enable_stock && (l.available_qty <= 0 || l.quantity > l.available_qty)
      );
      if (invalid) {
        setError(
          `"${invalid.name}"-এর পর্যাপ্ত স্টক নেই (স্টক: ${invalid.available_qty}, চাওয়া হয়েছে: ${invalid.quantity})।`
        );
        return;
      }
    }
    setSaving(true);
    setError(null);
    try {
      const activePayments = opts.overridePayments ?? payments;
      const paymentPayload: Array<{ amount: number; method: string; account_id?: number; note: string }> =
        opts.status === 'final' && opts.saveMode !== 'due' && !opts.isSuspended
          ? activePayments
              .filter((p) => Number(p.amount) > 0)
              .map((p) => ({
                amount: Number(p.amount),
                method: p.method,
                ...(p.method !== 'advance' && p.account_id ? { account_id: Number(p.account_id) } : {}),
                note: p.note,
              }))
          : [];

      if (opts.status === 'final' && opts.saveMode === 'paid' && paymentPayload.length === 0) {
        paymentPayload.push({ amount: grandTotal, method: 'cash', note: '' });
      }

      const res = await apiRequest<{ id: number; invoice_no: string }>('/pos/create', {
        method: 'POST',
        body: JSON.stringify({
          ...(suspendedId ? { id: suspendedId } : {}),
          location_id: locationId,
          contact_id: contactId,
          selling_price_group_id: priceGroupId || null,
          status: opts.status,
          is_suspended: opts.isSuspended ? 1 : 0,
          discount_type: discType,
          discount_amount: Math.max(0, Number(discValue || 0)),
          tax_id: taxId ? Number(taxId) : null,
          shipping_charges: Math.max(0, Number(shippingCharges || 0)),
          shipping_status: shippingStatus || null,
          additional_notes: saleNote,
          ...(couponCode ? { coupon_code: couponCode } : {}),
          ...(rewardCreditsToUse > 0 ? { reward_credits_to_use: rewardCreditsToUse } : {}),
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
      setShippingStatus('');
      setSuspendedId(null);
      setSaleNote('');
      onClearCoupon?.();
      setPayments([{ amount: '0', method: 'cash', note: '' }]);
      await qc.invalidateQueries({ queryKey: ['admin-register-status'] });
      await qc.invalidateQueries({ queryKey: ['admin-pos-products'] });
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts'] });
      void qc.invalidateQueries({ queryKey: ['admin-payment-accounts-active'] });
      void qc.invalidateQueries({ queryKey: ['admin-cash-flow'] });
      void qc.invalidateQueries({ queryKey: ['admin-dashboard-totals'] });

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

  return { addToCart, handleBarcodeEnter, submitSale };
}

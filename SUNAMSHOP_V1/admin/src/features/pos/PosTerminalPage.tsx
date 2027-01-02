import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { LuxuryToast, useLuxuryToast } from '../../components/ui/LuxuryToast';
import { ReceiptPrintModal, type PrintableSaleDetail } from '../../components/print/ReceiptPrintModal';
import { CloseRegisterModal } from './CashRegisterPage';
import { computeCartSummary } from './components/posCartHelpers';
import {
  usePosTerminalData,
  type CartLine,
  type PaymentLineDraft,
} from './components/usePosTerminalData';
import { usePosActions } from './components/usePosActions';
import { PosTopBar } from './components/PosTopBar';
import { PosCartSection } from './components/PosCartSection';
import { PosTotalsBar } from './components/PosTotalsBar';
import { PosProductGrid } from './components/PosProductGrid';
import { PosCheckoutModal } from './components/PosCheckoutModal';
import { PosAuxModals } from './components/PosAuxModals';
import { AdminCouponBxgyPanel, useAdminOfferPreview } from '../offers/AdminCouponBxgyPanel';
import { matchPaymentAccountId, usePaymentAccounts } from '../accounts/usePaymentAccounts';

export function PosTerminalPage() {
  const { locations } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const barcodeRef = useRef<HTMLInputElement>(null);
  const payAmountRef = useRef<HTMLInputElement>(null);

  const [locationId, setLocationId] = useState<number>(() => locations[0]?.id ?? 1);
  const [contactId, setContactId] = useState<number>(0);
  const [priceGroupId, setPriceGroupId] = useState<number>(0);
  const [barcodeQuery, setBarcodeQuery] = useState('');
  const [catFilter, setCatFilter] = useState<string>('');
  const [brandFilter, setBrandFilter] = useState<string>('');
  const [cart, setCart] = useState<CartLine[]>([]);

  const [discType, setDiscType] = useState<'fixed' | 'percentage'>('fixed');
  const [discValue, setDiscValue] = useState('0');
  const [taxId, setTaxId] = useState<string>('');
  const [shippingCharges, setShippingCharges] = useState('0');
  const [shippingStatus, setShippingStatus] = useState('');
  const [suspendedId, setSuspendedId] = useState<number | null>(null);
  const [saleNote, setSaleNote] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [rcInput, setRcInput] = useState('');
  const [appliedRcCredits, setAppliedRcCredits] = useState(0);

  // Clear suspended bill link if cashier manually empties the cart
  useEffect(() => {
    if (cart.length === 0 && suspendedId !== null) {
      setSuspendedId(null);
    }
  }, [cart.length, suspendedId]);

  const [payModal, setPayModal] = useState(false);
  const [payments, setPayments] = useState<PaymentLineDraft[]>([
    { amount: '', method: 'cash', note: '' },
  ]);

  const [closeModal, setCloseModal] = useState(false);
  const [suspModal, setSuspModal] = useState(false);
  const [historyModal, setHistoryModal] = useState(false);
  const [custModal, setCustModal] = useState(false);

  const [printDocs, setPrintDocs] = useState<PrintableSaleDetail[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { toast, clear, success: showToastSuccess } = useLuxuryToast();
  const { data: paymentAccounts = [] } = usePaymentAccounts();

  const {
    regRes,
    regLoading,
    customers,
    categories,
    brands,
    priceGroups,
    taxRates,
    gridProducts,
    activeDiscounts,
  } = usePosTerminalData({
    locationId,
    contactId,
    setContactId,
    priceGroupId,
    barcodeQuery,
    catFilter,
    brandFilter,
    onOpenCloseModal: () => setCloseModal(true),
  });

  const { itemsGross, productDiscountTotal, lineTaxTotal, subtotal } = useMemo(
    () => computeCartSummary(cart),
    [cart]
  );
  const orderDiscount = useMemo(() => {
    const v = Math.max(0, Number(discValue || 0));
    return discType === 'percentage' ? subtotal * (Math.min(100, v) / 100) : v;
  }, [subtotal, discType, discValue]);
  const posOfferItems = useMemo(
    () =>
      cart.map((l) => {
        const afterDisc =
          l.line_discount_type === 'percentage'
            ? l.unit_price * (1 - Math.min(100, l.line_discount_amount) / 100)
            : Math.max(0, l.unit_price - l.line_discount_amount);
        return { variation_id: l.variation_id, quantity: l.quantity, unit_price: afterDisc };
      }),
    [cart]
  );
  const { preview: offerPreview, loading: offerLoading } = useAdminOfferPreview({
    locationId,
    contactId,
    items: posOfferItems,
    couponCode: appliedCouponCode,
    rewardCreditsToUse: appliedRcCredits,
  });
  const couponDiscAmt = offerPreview?.coupon_discount ?? 0;
  const rcDiscAmt = offerPreview?.reward_credit?.discount_amount ?? 0;
  const rcApplied = offerPreview?.reward_credit?.credits_applied ?? 0;
  const effectiveCouponCode = offerPreview?.applied_coupon ? appliedCouponCode : '';
  const couponFreeShip = Boolean(offerPreview?.applied_coupon?.free_shipping);
  const orderTaxPct = useMemo(() => {
    const t = taxRates.find((tr) => String(tr.id) === taxId);
    return t ? Number(t.amount) : 0;
  }, [taxRates, taxId]);
  const orderTaxAmt = Math.max(0, subtotal - orderDiscount - couponDiscAmt) * (orderTaxPct / 100);
  const selectedCustomer = useMemo(
    () => customers.find((c) => Number(c.id) === Number(contactId)),
    [customers, contactId]
  );
  const netBeforeInvestorDiscount = Math.max(
    0,
    subtotal - orderDiscount - couponDiscAmt + orderTaxAmt + (couponFreeShip ? 0 : Number(shippingCharges || 0)) - rcDiscAmt
  );
  // Turned off per official agreement Clause 9
  void selectedCustomer;
  const investorDiscountAmt = 0;
  const grandTotal = Math.ceil(
    Math.max(0, Math.round(netBeforeInvestorDiscount * 100) / 100)
  );

  const totalTendered = payments.reduce((s, p) => s + Math.max(0, Number(p.amount || 0)), 0);
  const changeReturn = Math.max(0, totalTendered - grandTotal);
  const totalQty = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);

  const { addToCart, handleBarcodeEnter, submitSale } = usePosActions({
    locationId,
    contactId,
    priceGroupId,
    cart,
    setCart,
    discType,
    discValue,
    taxId,
    shippingCharges,
    saleNote,
    payments,
    setPayments,
    setPayModal,
    setDiscType,
    setDiscValue,
    setTaxId,
    setShippingCharges,
    shippingStatus,
    setShippingStatus,
    suspendedId,
    setSuspendedId,
    setSaleNote,
    couponCode: effectiveCouponCode,
    onClearCoupon: () => {
      setAppliedCouponCode('');
      setCouponInput('');
      setAppliedRcCredits(0);
      setRcInput('');
    },
    rewardCreditsToUse: rcApplied,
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
  });

  if (regLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-500/15 p-8 text-center text-sm opacity-70">
        Checking Cash Register status...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PosTopBar
        locationId={locationId}
        setLocationId={setLocationId}
        locations={locations}
        priceGroupId={priceGroupId}
        setPriceGroupId={setPriceGroupId}
        priceGroups={priceGroups}
        suspendedCount={regRes?.suspended_sales.length ?? 0}
        onOpenSuspended={() => setSuspModal(true)}
        onOpenHistory={() => setHistoryModal(true)}
        onRefresh={() => {
          void qc.invalidateQueries({ queryKey: ['admin-pos-products'] });
          void qc.invalidateQueries({ queryKey: ['admin-register-status'] });
          void qc.invalidateQueries({ queryKey: ['admin-pos-customers'] });
        }}
        onScanBarcode={() => barcodeRef.current?.focus()}
        onOpenCloseRegister={() => setCloseModal(true)}
      />

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium rounded-xl px-4 py-2.5">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-4 sm:p-5 flex flex-col justify-between space-y-4">
          <PosCartSection
            contactId={contactId}
            setContactId={setContactId}
            customers={customers}
            onOpenNewCustomer={() => setCustModal(true)}
            barcodeRef={barcodeRef}
            barcodeQuery={barcodeQuery}
            setBarcodeQuery={setBarcodeQuery}
            onBarcodeEnter={handleBarcodeEnter}
            cart={cart}
            setCart={setCart}
          />
          <PosTotalsBar
            offerSlot={
              cart.length > 0 ? (
                <AdminCouponBxgyPanel
                  couponInput={couponInput}
                  setCouponInput={setCouponInput}
                  appliedCouponCode={appliedCouponCode}
                  onApply={() => {
                    const clean = couponInput.trim().toUpperCase().replace(/\s+/g, '');
                    if (clean) setAppliedCouponCode(clean);
                  }}
                  onRemove={() => {
                    setAppliedCouponCode('');
                    setCouponInput('');
                  }}
                  rcInput={rcInput}
                  setRcInput={setRcInput}
                  appliedRcCredits={appliedRcCredits}
                  onApplyRc={(cr) => setAppliedRcCredits(cr)}
                  onClearRc={() => {
                    setRcInput('');
                    setAppliedRcCredits(0);
                  }}
                  preview={offerPreview}
                  loading={offerLoading}
                />
              ) : null
            }
            discType={discType}
            setDiscType={setDiscType}
            discValue={discValue}
            setDiscValue={setDiscValue}
            taxId={taxId}
            setTaxId={setTaxId}
            taxRates={taxRates}
            shippingCharges={shippingCharges}
            setShippingCharges={setShippingCharges}
            shippingStatus={shippingStatus}
            setShippingStatus={setShippingStatus}
            saleNote={saleNote}
            setSaleNote={setSaleNote}
            advanceBalance={Number(
              customers.find((c) => Number(c.id) === Number(contactId))?.advance_balance ?? 0
            )}
            changeReturn={changeReturn}
            itemsCount={cart.length}
            totalQty={totalQty}
            investorDiscountAmt={investorDiscountAmt}
            grandTotal={grandTotal}
            saving={saving}
            onSubmitDraft={() => void submitSale({ status: 'draft' })}
            onSubmitQuotation={() => void submitSale({ status: 'quotation' })}
            onSubmitSuspend={() => void submitSale({ status: 'draft', isSuspended: true })}
            onSubmitDue={() => void submitSale({ status: 'final', saveMode: 'due', printAfter: false })}
            onQuickPay={(method) => {
              const matchedAccountId = matchPaymentAccountId(paymentAccounts, method);
              const rows: PaymentLineDraft[] = [
                {
                  amount: grandTotal.toFixed(2),
                  method,
                  ...(matchedAccountId ? { account_id: matchedAccountId } : {}),
                  note: '',
                },
              ];
              setPayments(rows);
              void submitSale({ status: 'final', saveMode: 'paid', printAfter: true, overridePayments: rows });
            }}
            onOpenMultiPay={() => {
              const matchedCashId = matchPaymentAccountId(paymentAccounts, 'cash');
              setPayments([
                {
                  amount: grandTotal.toFixed(2),
                  method: 'cash',
                  ...(matchedCashId ? { account_id: matchedCashId } : {}),
                  note: '',
                },
              ]);
              setPayModal(true);
            }}
          />
        </div>

        <PosProductGrid
          catFilter={catFilter}
          setCatFilter={setCatFilter}
          categories={categories}
          brandFilter={brandFilter}
          setBrandFilter={setBrandFilter}
          brands={brands}
          gridProducts={gridProducts}
          onAddToCart={(item) => addToCart(item)}
        />
      </div>

      <PosCheckoutModal
        open={payModal}
        onClose={() => setPayModal(false)}
        payAmountRef={payAmountRef}
        itemsGross={itemsGross}
        productDiscountTotal={productDiscountTotal}
        orderDiscount={orderDiscount}
        lineTaxTotal={lineTaxTotal}
        orderTaxAmt={orderTaxAmt}
        shippingCharges={shippingCharges}
        investorDiscountAmt={investorDiscountAmt}
        grandTotal={grandTotal}
        payments={payments}
        setPayments={setPayments}
        totalTendered={totalTendered}
        changeReturn={changeReturn}
        saving={saving}
        onSaveOnly={() => void submitSale({ status: 'final', printAfter: false })}
        onFinalizeAndPrint={() => void submitSale({ status: 'final', printAfter: true })}
      />

      <PosAuxModals
        custModal={custModal}
        onCloseCustModal={() => setCustModal(false)}
        onCustomerCreated={setContactId}
        onToastSuccess={showToastSuccess}
        onError={setError}
        suspModal={suspModal}
        onCloseSuspModal={() => setSuspModal(false)}
        suspendedSales={regRes?.suspended_sales ?? []}
        taxRates={taxRates}
        onResumeSuspended={(sId, locId, custId, lines, meta) => {
          setSuspendedId(sId);
          setLocationId(locId);
          setContactId(custId);
          setCart(lines);
          setDiscType(meta.discount_type);
          setDiscValue(meta.discount_amount);
          setTaxId(meta.tax_id);
          setShippingCharges(meta.shipping_charges);
          setShippingStatus(meta.shipping_status);
          setSaleNote(meta.additional_notes);
        }}
        historyModal={historyModal}
        onCloseHistoryModal={() => setHistoryModal(false)}
        onPrintSale={(saleId) => {
          void (async () => {
            try {
              const receipt = await apiRequest<PrintableSaleDetail>(`/pos/receipt?id=${saleId}`);
              setPrintDocs([receipt]);
              setHistoryModal(false);
            } catch {
              setError('রিসিট লোড করা যায়নি।');
            }
          })();
        }}
      />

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

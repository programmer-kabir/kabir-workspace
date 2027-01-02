import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ReceiptPrintModal } from '../../components/print/ReceiptPrintModal';
import { SaleDeliverySection } from './form/SaleDeliverySection';
import { SaleItemsSection } from './form/SaleItemsSection';
import { SaleMetaSection } from './form/SaleMetaSection';
import { SalePaymentSummaryCard } from './form/SalePaymentSummaryCard';
import { SaleQuickCustomerModal } from './form/SaleQuickCustomerModal';
import { useSaleForm } from './form/useSaleForm';
import { AdminCouponBxgyPanel } from '../offers/AdminCouponBxgyPanel';

export function SaleFormPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { id } = useParams();
  const f = useSaleForm(isBn, id);

  return (
    <div className="space-y-4">
      <SaleMetaSection
        isBn={isBn}
        isEdit={f.isEdit}
        id={id}
        invoiceNo={f.invoiceNo}
        status={f.status}
        setStatus={f.setStatus}
        grandTotal={f.grandTotal}
        error={f.error}
        locationId={f.locationId}
        setLocationId={f.setLocationId}
        locations={f.locations}
        contactId={f.contactId}
        setContactId={f.setContactId}
        customers={f.custRes?.contacts ?? []}
        txDate={f.txDate}
        setTxDate={f.setTxDate}
        setInvoiceNo={f.setInvoiceNo}
        commissionAgent={f.commissionAgent}
        setCommissionAgent={f.setCommissionAgent}
        agents={f.agentRes?.agents ?? []}
        onBack={() => f.navigate(-1)}
        onOpenCustModal={() => f.setCustModal(true)}
      />

      <SaleItemsSection
        isBn={isBn}
        locationId={f.locationId}
        bulkCatId={f.bulkCatId}
        setBulkCatId={f.setBulkCatId}
        categories={f.catalogRes?.meta?.categories ?? []}
        products={f.catalogRes?.products ?? []}
        taxRates={f.taxRates}
        taxMap={f.taxMap}
        lines={f.lines}
        setLines={f.setLines}
        onAddLine={f.addLine}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start text-xs">
        <SaleDeliverySection
          isBn={isBn}
          discType={f.discType}
          setDiscType={f.setDiscType}
          discAmount={f.discAmount}
          setDiscAmount={f.setDiscAmount}
          orderTaxId={f.orderTaxId}
          setOrderTaxId={f.setOrderTaxId}
          taxRates={f.taxRates}
          shippingCharges={f.shippingCharges}
          setShippingCharges={f.setShippingCharges}
          shippingStatus={f.shippingStatus}
          setShippingStatus={f.setShippingStatus}
          deliveredTo={f.deliveredTo}
          setDeliveredTo={f.setDeliveredTo}
          shippingDetails={f.shippingDetails}
          setShippingDetails={f.setShippingDetails}
          saleNote={f.saleNote}
          setSaleNote={f.setSaleNote}
          staffNote={f.staffNote}
          setStaffNote={f.setStaffNote}
        />

        <SalePaymentSummaryCard
          offerSlot={
            !f.isEdit && f.lines.length > 0 ? (
              <AdminCouponBxgyPanel
                couponInput={f.couponInput}
                setCouponInput={f.setCouponInput}
                appliedCouponCode={f.appliedCouponCode}
                onApply={() => {
                  const clean = f.couponInput.trim().toUpperCase().replace(/\s+/g, '');
                  if (clean) f.setAppliedCouponCode(clean);
                }}
                onRemove={() => {
                  f.setAppliedCouponCode('');
                  f.setCouponInput('');
                }}
                rcInput={f.rcInput}
                setRcInput={f.setRcInput}
                appliedRcCredits={f.appliedRcCredits}
                onApplyRc={(cr) => f.setAppliedRcCredits(cr)}
                onClearRc={() => {
                  f.setRcInput('');
                  f.setAppliedRcCredits(0);
                }}
                preview={f.offerPreview}
                loading={f.offerLoading}
              />
            ) : null
          }
          couponDiscAmt={f.couponDiscAmt}
          couponCode={f.offerPreview?.applied_coupon?.code ?? null}
          rcDiscAmt={f.rcDiscAmt}
          rcApplied={f.rcApplied}
          isBn={isBn}
          isEdit={f.isEdit}
          initialStatus={f.initialStatus}
          status={f.status}
          saving={f.saving}
          itemsGross={f.itemsGross}
          productDiscountTotal={f.productDiscountTotal}
          discTotal={f.discTotal}
          lineTaxTotal={f.lineTaxTotal}
          orderTaxAmt={f.orderTaxAmt}
          shippingCharges={f.shippingCharges}
          investorDiscountAmt={f.investorDiscountAmt}
          advanceBalance={Number(
            (f.custRes?.contacts ?? []).find((c) => Number(c.id) === Number(f.contactId))?.advance_balance ?? 0
          )}
          grandTotal={f.grandTotal}
          paidAmount={f.paidAmount}
          setPaidAmount={f.setPaidAmount}
          paidOn={f.paidOn}
          setPaidOn={f.setPaidOn}
          payMethod={f.payMethod}
          setPayMethod={f.setPayMethod}
          accountId={f.accountId}
          setAccountId={f.setAccountId}
          payNote={f.payNote}
          setPayNote={f.setPayNote}
          onSave={f.saveSale}
        />
      </div>

      <SaleQuickCustomerModal
        isBn={isBn}
        open={f.custModal}
        onClose={() => f.setCustModal(false)}
        newCustName={f.newCustName}
        setNewCustName={f.setNewCustName}
        newCustMobile={f.newCustMobile}
        setNewCustMobile={f.setNewCustMobile}
        newCustEmail={f.newCustEmail}
        setNewCustEmail={f.setNewCustEmail}
        newCustAddress={f.newCustAddress}
        setNewCustAddress={f.setNewCustAddress}
        newCustMore={f.newCustMore}
        setNewCustMore={f.setNewCustMore}
        onSubmit={f.handleQuickCustomer}
      />

      {f.printDocs && (
        <ReceiptPrintModal
          open={true}
          onClose={() => {
            f.setPrintDocs(null);
            f.navigate('/sells');
          }}
          invoices={f.printDocs}
          initialMode="classic"
        />
      )}
    </div>
  );
}

import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PurchaseItemsTable } from './form/PurchaseItemsTable';
import { PurchaseItemsToolbar } from './form/PurchaseItemsToolbar';
import { PurchaseMetaSection } from './form/PurchaseMetaSection';
import { PurchasePaymentAndFooter } from './form/PurchasePaymentAndFooter';
import { PurchaseQuickModals } from './form/PurchaseQuickModals';
import { PurchaseTotalsAndDocs } from './form/PurchaseTotalsAndDocs';
import { usePurchaseForm } from './form/usePurchaseForm';

export function PurchaseFormPage() {
  const { id } = useParams();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const f = usePurchaseForm(id);

  return (
    <div className="space-y-4">
      <PurchaseMetaSection
        isBn={isBn}
        isEdit={f.isEdit}
        id={id}
        refNo={f.refNo}
        error={f.error}
        locationId={f.locationId}
        setLocationId={f.setLocationId}
        supplierId={f.supplierId}
        setSupplierId={f.setSupplierId}
        status={f.status}
        setStatus={f.setStatus}
        txDate={f.txDate}
        setTxDate={f.setTxDate}
        setRefNo={f.setRefNo}
        locations={f.metaRes?.meta?.locations ?? []}
        suppliers={f.metaRes?.meta?.suppliers ?? []}
        onBack={() => f.navigate('/purchases')}
        onOpenSupModal={() => f.setSupModal(true)}
      />

      {/* Product Search + Line Items Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 space-y-4">
        <PurchaseItemsToolbar
          isBn={isBn}
          locationId={f.locationId}
          onAddItem={f.addItem}
          onOpenProdModal={() => f.setProdModal(true)}
          bulkCatId={f.bulkCatId}
          setBulkCatId={f.setBulkCatId}
          onlyZeroStock={f.onlyZeroStock}
          setOnlyZeroStock={f.setOnlyZeroStock}
          categories={f.catalogRes?.meta?.categories ?? []}
          products={f.catalogRes?.products ?? []}
          lines={f.lines}
          setLines={f.setLines}
        />
        <PurchaseItemsTable
          isBn={isBn}
          status={f.status}
          lines={f.lines}
          setLines={f.setLines}
        />
        <PurchaseTotalsAndDocs
          isBn={isBn}
          note={f.note}
          setNote={f.setNote}
          discType={f.discType}
          setDiscType={f.setDiscType}
          discValue={f.discValue}
          setDiscValue={f.setDiscValue}
          addCharges={f.addCharges}
          setAddCharges={f.setAddCharges}
          existingDocs={f.existingDocs}
          setExistingDocs={f.setExistingDocs}
          docFiles={f.docFiles}
          setDocFiles={f.setDocFiles}
          linesCount={f.lines.length}
          totalQty={f.totalQty}
          subTotal={f.subTotal}
          discAmt={f.discAmt}
          totalBill={f.totalBill}
        />
      </div>

      <PurchasePaymentAndFooter
        isBn={isBn}
        isEdit={f.isEdit}
        saving={f.saving}
        linesCount={f.lines.length}
        activeReturnCredit={f.activeReturnCredit}
        useReturnCredit={f.useReturnCredit}
        setUseReturnCredit={f.setUseReturnCredit}
        advanceBalance={Number(f.selectedSup?.advance_balance ?? 0)}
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
        dueAmount={f.dueAmount}
        totalBill={f.totalBill}
        onSubmit={f.submitPurchase}
      />

      <PurchaseQuickModals
        isBn={isBn}
        supModal={f.supModal}
        setSupModal={f.setSupModal}
        newSupName={f.newSupName}
        setNewSupName={f.setNewSupName}
        newSupMobile={f.newSupMobile}
        setNewSupMobile={f.setNewSupMobile}
        onCreateSupplier={f.createQuickSupplier}
        prodModal={f.prodModal}
        setProdModal={f.setProdModal}
        newProdName={f.newProdName}
        setNewProdName={f.setNewProdName}
        newProdPp={f.newProdPp}
        setNewProdPp={f.setNewProdPp}
        newProdSp={f.newProdSp}
        setNewProdSp={f.setNewProdSp}
        onCreateProduct={f.createQuickProduct}
      />
    </div>
  );
}

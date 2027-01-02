import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, CheckCircle2, Loader2, Package, PlusCircle } from 'lucide-react';
import { LuxuryToast } from '../../components/ui/LuxuryToast';
import { ProductBasicInfoCard } from './form/ProductBasicInfoCard';
import { ProductPricingMediaCard } from './form/ProductPricingMediaCard';
import { ProductExtraAndComboSection } from './form/ProductExtraAndComboSection';
import { useProductForm } from './form/useProductForm';

export function ProductFormPage() {
  const { id } = useParams();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const f = useProductForm(isBn, id);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void f.submitProduct('list');
      }}
      className="space-y-4"
    >
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/15 text-indigo-600 border border-indigo-500/20 flex items-center justify-center shrink-0">
            <Package className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {f.isEdit
                ? isBn
                  ? 'পণ্য এডিট করুন (Edit Product)'
                  : 'Edit Product'
                : isBn
                  ? 'নতুন প্রোডাক্ট যোগ করুন (Add Product)'
                  : 'Add New Product'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'পণ্যের তথ্য, ক্যাটাগরি, স্টক সেটিংস ও ক্রয়-বিক্রয় মূল্য নির্ধারণ করুন'
                : 'Configure product details, categories, stock tracking & pricing margins'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => f.navigate('/products')}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isBn ? 'তালিকায় ফিরুন' : 'Back to List'}</span>
        </button>
      </div>

      {f.error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          {f.error}
        </div>
      )}

      <ProductBasicInfoCard
        isBn={isBn}
        meta={f.meta}
        mainCategories={f.mainCategories}
        subCategories={f.subCategories}
        name={f.name}
        setName={f.setName}
        nameEn={f.nameEn}
        setNameEn={f.setNameEn}
        sku={f.sku}
        setSku={f.setSku}
        barcodeType={f.barcodeType}
        setBarcodeType={f.setBarcodeType}
        unitId={f.unitId}
        setUnitId={f.setUnitId}
        brandId={f.brandId}
        setBrandId={f.setBrandId}
        categoryId={f.categoryId}
        setCategoryId={f.setCategoryId}
        subCategoryId={f.subCategoryId}
        setSubCategoryId={f.setSubCategoryId}
        locationIds={f.locationIds}
        setLocationIds={f.setLocationIds}
        enableStock={f.enableStock}
        setEnableStock={f.setEnableStock}
        notForSelling={f.notForSelling}
        setNotForSelling={f.setNotForSelling}
        alertQty={f.alertQty}
        setAlertQty={f.setAlertQty}
        warrantyId={f.warrantyId}
        setWarrantyId={f.setWarrantyId}
      />

      <ProductPricingMediaCard
        isBn={isBn}
        isEdit={f.isEdit}
        enableStock={f.enableStock}
        meta={f.meta}
        type={f.type}
        setType={f.setType}
        taxId={f.taxId}
        setTaxId={f.setTaxId}
        taxType={f.taxType}
        setTaxType={f.setTaxType}
        taxRate={f.taxRate}
        unitProfit={f.unitProfit}
        variations={f.variations}
        setVariations={f.setVariations}
        onUpdateVar={f.updateVar}
        purchasePrice={f.purchasePrice}
        setPurchasePrice={f.setPurchasePrice}
        marginPercent={f.marginPercent}
        setMarginPercent={f.setMarginPercent}
        sellPrice={f.sellPrice}
        setSellPrice={f.setSellPrice}
        openingStock={f.openingStock}
        setOpeningStock={f.setOpeningStock}
        recalcSellFromMargin={f.recalcSellFromMargin}
        recalcMarginFromSell={f.recalcMarginFromSell}
        description={f.description}
        setDescription={f.setDescription}
        descriptionEn={f.descriptionEn}
        setDescriptionEn={f.setDescriptionEn}
        previewUrl={f.previewUrl}
        imageFile={f.imageFile}
        setImageFile={f.setImageFile}
        isDraggingImage={f.isDraggingImage}
        setIsDraggingImage={f.setIsDraggingImage}
      />

      <ProductExtraAndComboSection
        isBn={isBn}
        type={f.type}
        meta={f.meta}
        unitId={f.unitId}
        subUnitIds={f.subUnitIds}
        setSubUnitIds={f.setSubUnitIds}
        enableImei={f.enableImei}
        setEnableImei={f.setEnableImei}
        weight={f.weight}
        setWeight={f.setWeight}
        rack={f.rack}
        setRack={f.setRack}
        rowPos={f.rowPos}
        setRowPos={f.setRowPos}
        position={f.position}
        setPosition={f.setPosition}
        expiryPeriod={f.expiryPeriod}
        setExpiryPeriod={f.setExpiryPeriod}
        expiryPeriodType={f.expiryPeriodType}
        setExpiryPeriodType={f.setExpiryPeriodType}
        customFields={f.customFields}
        setCustomFields={f.setCustomFields}
        brochureFile={f.brochureFile}
        setBrochureFile={f.setBrochureFile}
        existingBrochure={f.existingBrochure}
        removeBrochure={f.removeBrochure}
        setRemoveBrochure={f.setRemoveBrochure}
        comboItems={f.comboItems}
        setComboItems={f.setComboItems}
        onApplyComboTotals={(pp, sp) => {
          f.setPurchasePrice(pp.toFixed(2));
          f.setSellPrice(sp.toFixed(2));
          f.recalcMarginFromSell(pp.toFixed(2), sp.toFixed(2));
        }}
      />

      {/* Footer Actions Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-end gap-2.5">
        {!f.isEdit && (
          <>
            <button
              type="button"
              disabled={f.saving || !f.isRequiredFilled}
              onClick={() => void f.submitProduct('opening')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500/15 text-amber-700 border border-amber-500/25 hover:bg-amber-500/25 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold transition-colors cursor-pointer"
            >
              <span>{isBn ? 'সেভ ও ওপেনিং স্টক যোগ করুন' : 'Save & Add Opening Stock'}</span>
            </button>

            <button
              type="button"
              disabled={f.saving || !f.isRequiredFilled}
              onClick={() => void f.submitProduct('add_another')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-500/20 bg-slate-500/8 hover:bg-slate-500/15 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold transition-colors cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{isBn ? 'সেভ করে আরেকটি যোগ করুন' : 'Save & Add Another'}</span>
            </button>
          </>
        )}

        <button
          type="submit"
          disabled={f.saving || !f.isRequiredFilled}
          style={{
            backgroundColor: 'var(--ss-accent)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold shadow-xs transition-all cursor-pointer"
        >
          {f.saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
          <span>{f.saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'পণ্য সেভ করুন' : 'Save Product'}</span>
        </button>
      </div>

      <LuxuryToast toast={f.toast} onClose={f.clear} />
    </form>
  );
}

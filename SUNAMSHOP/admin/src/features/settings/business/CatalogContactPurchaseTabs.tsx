import { SelectField } from '../../../components/ui/SelectField';
import {
  ToggleCard,
  type BusinessSettingsData,
  type GetGroupFieldFn,
  type SetGroupFieldFn,
  type TabKey,
} from './businessSettingsConfig';

interface CatalogContactPurchaseTabsProps {
  activeTab: Extract<TabKey, 'tax' | 'product' | 'contact' | 'purchase'>;
  isBn: boolean;
  data: BusinessSettingsData | undefined;
  getGroupField: GetGroupFieldFn;
  setGroupField: SetGroupFieldFn;
}

export function CatalogContactPurchaseTabs({
  activeTab,
  isBn,
  data,
  getGroupField,
  setGroupField,
}: CatalogContactPurchaseTabsProps) {
  if (activeTab === 'tax') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            ['tax_label_1', 'Tax 1 Name'],
            ['tax_number_1', 'Tax 1 No.'],
            ['tax_label_2', 'Tax 2 Name'],
            ['tax_number_2', 'Tax 2 No.'],
          ].map(([k, label]) => (
            <div key={k}>
              <label className="block font-semibold opacity-80 mb-1.5">{label}</label>
              <input
                value={getGroupField('tax', k, '')}
                onChange={(e) => setGroupField('tax', k, e.target.value)}
                className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl"
              />
            </div>
          ))}
        </div>
        <ToggleCard
          checked={getGroupField('tax', 'enable_inline_tax', false)}
          onChange={(v) => setGroupField('tax', 'enable_inline_tax', v)}
          label={
            isBn
              ? 'ক্রয় ও বিক্রয়ের প্রতিটি পণ্যে ট্যাক্স চালু করুন (Enable inline tax)'
              : 'Enable inline tax on purchase & sell line items'
          }
        />
      </div>
    );
  }

  if (activeTab === 'product') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'SKU প্রিফিক্স' : 'SKU Prefix'}
            </label>
            <input
              value={getGroupField('product', 'sku_prefix', '')}
              onChange={(e) => setGroupField('product', 'sku_prefix', e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'ডিফল্ট ইউনিট' : 'Default Unit'}
            </label>
            <SelectField
              value={String(getGroupField('product', 'default_unit', ''))}
              onChange={(val) => setGroupField('product', 'default_unit', val)}
              placeholder={isBn ? 'বাছাই করুন' : 'Select unit'}
              options={[
                { value: '', label: isBn ? '— বাছাই করুন —' : '— Select —' },
                ...(data?.meta.units ?? []).map((u) => ({ value: String(u.id), label: u.actual_name })),
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Expiry Type</label>
            <SelectField
              disabled={!getGroupField('product', 'enable_product_expiry', false)}
              value={getGroupField('product', 'expiry_type', 'add_expiry')}
              onChange={(val) => setGroupField('product', 'expiry_type', val)}
              searchable={false}
              options={[
                { value: 'add_expiry', label: 'Add Expiry' },
                { value: 'add_manufacturing', label: 'Add Manufacturing Date & Expiry Period' },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {[
            ['enable_product_expiry', 'পণ্যের মেয়াদ চালু করুন'],
            ['enable_sku_sequence', 'Enable SKU Sequence'],
            ['enable_brand', 'ব্র্যান্ড চালু করুন'],
            ['enable_category', 'ক্যাটাগরি চালু করুন'],
            ['enable_sub_category', 'সাব-ক্যাটাগরি চালু করুন'],
            ['enable_price_tax', 'দাম ও ট্যাক্সের তথ্য চালু করুন'],
            ['logo_print_in_barcode', 'Logo Print In Barcode ?'],
            ['enable_racks', 'র‍্যাক চালু করুন'],
            ['enable_row', 'সারি চালু করুন'],
            ['enable_product_image', 'Enable Image?'],
            ['enable_warranty', 'Enable Warranty'],
            ['is_product_image_required', 'Is product image required?'],
          ].map(([k, label]) => (
            <ToggleCard
              key={k}
              checked={getGroupField(
                'product',
                k,
                ['enable_brand', 'enable_category', 'enable_sub_category', 'enable_price_tax'].includes(k)
              )}
              onChange={(v) => setGroupField('product', k, v)}
              label={label}
            />
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'contact') {
    return (
      <div className="max-w-sm">
        <label className="block font-semibold opacity-80 mb-1.5">Default credit limit</label>
        <input
          type="number"
          step="0.01"
          value={String(getGroupField('contact', 'default_credit_limit', ''))}
          onChange={(e) => setGroupField('contact', 'default_credit_limit', e.target.value)}
          className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl ss-num"
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {[
        ['enable_editing_product_from_purchase', 'Enable editing product price from purchase screen', true],
        ['enable_purchase_status', 'ক্রয়ের স্ট্যাটাস চালু করুন', true],
        ['enable_lot_number', 'লট নম্বর চালু করুন', false],
        ['enable_purchase_order', 'Enable purchase order', false],
        ['enable_purchase_requisition', 'Enable Purchase Requisition', false],
      ].map(([k, label, def]) => (
        <ToggleCard
          key={String(k)}
          checked={getGroupField('purchase', String(k), Boolean(def))}
          onChange={(v) => setGroupField('purchase', String(k), v)}
          label={String(label)}
        />
      ))}
    </div>
  );
}

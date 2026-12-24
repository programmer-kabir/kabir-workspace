import { SelectField } from '../../../components/ui/SelectField';
import {
  POS_TOGGLE_OPTIONS,
  ToggleCard,
  type BusinessSettingsData,
  type GetGroupFieldFn,
  type SetGroupFieldFn,
  type TabKey,
} from './businessSettingsConfig';

interface SalePosPaymentTabsProps {
  activeTab: Extract<TabKey, 'sale' | 'pos' | 'payment' | 'dashboard'>;
  isBn: boolean;
  data: BusinessSettingsData | undefined;
  getGroupField: GetGroupFieldFn;
  setGroupField: SetGroupFieldFn;
}

export function SalePosPaymentTabs({
  activeTab,
  isBn,
  data,
  getGroupField,
  setGroupField,
}: SalePosPaymentTabsProps) {
  if (activeTab === 'sale') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'ডিফল্ট বিক্রয় ডিসকাউন্ট (%)*' : 'Default Sale Discount (%)*'}
            </label>
            <input
              type="number"
              step="0.01"
              value={String(getGroupField('sale', 'default_sale_discount', '0.00'))}
              onChange={(e) => setGroupField('sale', 'default_sale_discount', e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'ডিফল্ট বিক্রয় ট্যাক্স' : 'Default Sales Tax'}
            </label>
            <SelectField
              value={String(getGroupField('sale', 'default_sales_tax', ''))}
              onChange={(val) => setGroupField('sale', 'default_sales_tax', val)}
              searchable={false}
              options={[
                { value: '', label: 'None' },
                ...(data?.meta.tax_rates ?? []).map((tr) => ({
                  value: String(tr.id),
                  label: `${tr.name} (${tr.amount}%)`,
                })),
              ]}
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              {isBn ? 'সেলস কমিশন এজেন্ট' : 'Sales Commission Agent'}
            </label>
            <SelectField
              value={getGroupField('sale', 'sales_cmsn_agnt', '')}
              onChange={(val) => setGroupField('sale', 'sales_cmsn_agnt', val)}
              searchable={false}
              options={[
                { value: '', label: isBn ? 'বন্ধ করুন (Disable)' : 'Disable' },
                { value: 'logged_in_user', label: 'Logged in user' },
                { value: 'user', label: 'Select from user list' },
                { value: 'cmsn_agnt', label: 'Select from commission agent list' },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            ['allow_overselling', 'Allow Overselling'],
            ['sales_price_is_minimum', 'Sales price is minimum selling price'],
            ['enable_sales_order', 'Enable Sales Order'],
            ['is_pay_term_required', 'Is pay term required?'],
            ['is_commission_agent_required', 'Is commission agent required?'],
            ['enable_payment_link', 'Enable Payment Link (Razorpay / Stripe)'],
          ].map(([k, label]) => (
            <ToggleCard
              key={k}
              checked={getGroupField('sale', k, false)}
              onChange={(v) => setGroupField('sale', k, v)}
              label={label}
            />
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === 'pos') {
    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {POS_TOGGLE_OPTIONS.map(([k, label]) => (
            <ToggleCard
              key={k}
              checked={getGroupField('pos', k, false)}
              onChange={(v) => setGroupField('pos', k, v)}
              label={label}
            />
          ))}
        </div>
        <div className="border-t border-slate-500/15 pt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Weighing Prefix</label>
            <input
              value={getGroupField('pos', 'weighing_prefix', '')}
              onChange={(e) => setGroupField('pos', 'weighing_prefix', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">SKU Length</label>
            <input
              type="number"
              value={String(getGroupField('pos', 'weighing_sku_len', '5'))}
              onChange={(e) => setGroupField('pos', 'weighing_sku_len', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Qty Int Length</label>
            <input
              type="number"
              value={String(getGroupField('pos', 'weighing_int_len', '4'))}
              onChange={(e) => setGroupField('pos', 'weighing_int_len', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">Qty Dec Length</label>
            <input
              type="number"
              value={String(getGroupField('pos', 'weighing_dec_len', '3'))}
              onChange={(e) => setGroupField('pos', 'weighing_dec_len', e.target.value)}
              className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
            />
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'payment') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              Cash Denominations (comma separated)
            </label>
            <input
              value={getGroupField('payment', 'cash_denominations', '1000,500,200,100,50,20,10,5,2,1')}
              onChange={(e) => setGroupField('payment', 'cash_denominations', e.target.value)}
              className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold opacity-80 mb-1.5">
              Enable cash denomination on
            </label>
            <SelectField
              value={getGroupField('payment', 'enable_cash_denomination_on', 'all_screens')}
              onChange={(val) => setGroupField('payment', 'enable_cash_denomination_on', val)}
              searchable={false}
              options={[
                { value: 'pos_screen', label: 'POS screen' },
                { value: 'all_screens', label: 'All screens' },
              ]}
            />
          </div>
        </div>
        <ToggleCard
          checked={getGroupField('payment', 'strict_check', false)}
          onChange={(v) => setGroupField('payment', 'strict_check', v)}
          label="Strict cash denomination check"
        />
      </div>
    );
  }

  return (
    <div className="max-w-sm">
      <label className="block font-semibold opacity-80 mb-1.5">
        View Stock Expiry Alert For (Days) *
      </label>
      <input
        type="number"
        min="1"
        value={String(getGroupField('dashboard', 'stock_expiry_alert_days', 30))}
        onChange={(e) => setGroupField('dashboard', 'stock_expiry_alert_days', Number(e.target.value))}
        className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl ss-num font-semibold"
      />
    </div>
  );
}

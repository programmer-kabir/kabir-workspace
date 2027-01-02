import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { AlertCircle, Building2, CreditCard, FileText, Loader2, Search, Sparkles } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import { usePaymentAccounts } from '../../accounts/usePaymentAccounts';
import { PAYMENT_OPTIONS, type LocationFormState, type LocationRow } from './locationsTypes';

interface InputProps {
  label: string; value: string; onChange: (val: string) => void;
  type?: string; required?: boolean; placeholder?: string;
}

function InputField({ label, value, onChange, type = 'text', required = false, placeholder }: InputProps) {
  return (
    <div>
      <label className="block text-[11px] font-semibold text-slate-600 mb-1">{label}</label>
      <input
        type={type} value={value} onChange={(e) => onChange(e.target.value)}
        required={required} placeholder={placeholder}
        className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
      />
    </div>
  );
}

interface SelectOpt { value: string; label: string; }

interface LocationFormModalProps {
  isBn: boolean;
  open: boolean;
  onClose: () => void;
  editing: LocationRow | null;
  formError: string | null;
  form: LocationFormState;
  setForm: Dispatch<SetStateAction<LocationFormState>>;
  customFields: Record<string, string>;
  setCustomFields: Dispatch<SetStateAction<Record<string, string>>>;
  payments: Record<string, number>;
  setPayments: Dispatch<SetStateAction<Record<string, number>>>;
  accountMap: Record<string, number>;
  setAccountMap: Dispatch<SetStateAction<Record<string, number>>>;
  featuredProducts: number[];
  setFeaturedProducts: Dispatch<SetStateAction<number[]>>;
  productOptions: Array<{ id: number; name: string; sku: string }>;
  onToggleAllPayments: (enable: boolean) => void;
  schemeOptions: SelectOpt[];
  layoutOptions: SelectOpt[];
  priceGroupOptions: SelectOpt[];
  saving: boolean;
  onSave: (e: FormEvent) => Promise<void>;
}

export function LocationFormModal({
  isBn, open, onClose, editing, formError, form, setForm,
  customFields, setCustomFields, payments, setPayments, accountMap, setAccountMap,
  featuredProducts, setFeaturedProducts, productOptions, onToggleAllPayments,
  schemeOptions, layoutOptions, priceGroupOptions, saving, onSave,
}: LocationFormModalProps) {
  const { data: paymentAccounts = [] } = usePaymentAccounts(true);
  const [prodSearch, setProdSearch] = useState('');
  const enabledPaymentsCount = PAYMENT_OPTIONS.filter(([k]) => Boolean(payments[k])).length;
  const filteredProducts = prodSearch.trim()
    ? productOptions.filter((p) => {
        const q = prodSearch.trim().toLowerCase();
        return p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q);
      })
    : productOptions;

  return (
    <Modal
      open={open}
      title={
        editing
          ? `${isBn ? 'শাখা এডিট' : 'Edit Location'} (${editing.location_id})`
          : isBn ? 'নতুন ব্যবসার শাখা যোগ করুন' : 'Add New Business Location'
      }
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={(e) => void onSave(e)} className="space-y-5">
        {formError && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Section 1: Basic & Address Info */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Building2 className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
            <span>{isBn ? 'শাখার বিবরণ ও ঠিকানা' : 'Branch Information & Address'}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <InputField label={isBn ? 'শাখার নাম *' : 'Location Name *'} value={form.name} onChange={(v) => setForm((p) => ({ ...p, name: v }))} required />
            <InputField label="Location ID" value={form.location_id} onChange={(v) => setForm((p) => ({ ...p, location_id: v }))} placeholder="Auto (e.g. BL0002)" />
            <InputField label={isBn ? 'এলাকার পরিচিত স্থান' : 'Landmark'} value={form.landmark} onChange={(v) => setForm((p) => ({ ...p, landmark: v }))} />
            <InputField label={isBn ? 'শহর *' : 'City *'} value={form.city} onChange={(v) => setForm((p) => ({ ...p, city: v }))} required />
            <InputField label="Zip Code *" value={form.zip_code} onChange={(v) => setForm((p) => ({ ...p, zip_code: v }))} required />
            <InputField label={isBn ? 'জেলা / বিভাগ *' : 'State / District *'} value={form.state} onChange={(v) => setForm((p) => ({ ...p, state: v }))} required />
            <InputField label={isBn ? 'দেশ *' : 'Country *'} value={form.country} onChange={(v) => setForm((p) => ({ ...p, country: v }))} required />
            <InputField label={isBn ? 'মোবাইল' : 'Mobile'} value={form.mobile} onChange={(v) => setForm((p) => ({ ...p, mobile: v }))} />
            <InputField label={isBn ? 'অন্য ফোন নম্বর' : 'Alternate Phone'} value={form.alternate_number} onChange={(v) => setForm((p) => ({ ...p, alternate_number: v }))} />
            <InputField label={isBn ? 'ইমেইল' : 'Email'} type="email" value={form.email} onChange={(v) => setForm((p) => ({ ...p, email: v }))} />
            <div className="md:col-span-2">
              <InputField label="Website" value={form.website} onChange={(v) => setForm((p) => ({ ...p, website: v }))} placeholder="https://" />
            </div>
          </div>
        </div>

        {/* Section 2: Invoice & Pricing */}
        <div className="space-y-3 pt-4 border-t border-slate-500/15">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <FileText className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
            <span>{isBn ? 'ইনভয়েস এবং প্রাইসিং কনফিগারেশন' : 'Invoice & Pricing Settings'}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Invoice scheme *</label>
              <SelectField value={form.invoice_scheme_id} onChange={(v) => setForm((p) => ({ ...p, invoice_scheme_id: v }))} options={schemeOptions} searchable={false} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Invoice layout for POS *</label>
              <SelectField value={form.invoice_layout_id} onChange={(v) => setForm((p) => ({ ...p, invoice_layout_id: v }))} options={layoutOptions} searchable={false} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Invoice layout for sale *</label>
              <SelectField value={form.sale_invoice_layout_id} onChange={(v) => setForm((p) => ({ ...p, sale_invoice_layout_id: v }))} options={layoutOptions} searchable={false} />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Default Selling Price Group</label>
              <SelectField value={form.selling_price_group_id} onChange={(v) => setForm((p) => ({ ...p, selling_price_group_id: v }))} options={priceGroupOptions} searchable={false} />
            </div>
          </div>
        </div>

        {/* Section 3: Custom fields 1-4 */}
        <div className="space-y-3 pt-4 border-t border-slate-500/15">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
            <span>{isBn ? 'কাস্টম ফিল্ডসমূহ' : 'Custom Fields'}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            {['1', '2', '3', '4'].map((num) => (
              <InputField
                key={num}
                label={`Custom field ${num}`}
                value={customFields[`custom_field_${num}`] ?? ''}
                onChange={(v) => setCustomFields((p) => ({ ...p, [`custom_field_${num}`]: v }))}
              />
            ))}
          </div>
        </div>

        {/* Section 4: 12 Payment Options */}
        <div className="space-y-3 pt-4 border-t border-slate-500/15">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <CreditCard className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
              <span>
                {isBn
                  ? `পেমেন্ট মাধ্যমসমূহ (${enabledPaymentsCount}/${PAYMENT_OPTIONS.length} সক্রিয়)`
                  : `Payment Options (${enabledPaymentsCount}/${PAYMENT_OPTIONS.length} enabled)`}
              </span>
            </div>
            <div className="inline-flex items-center gap-2 text-[11px]">
              <button type="button" onClick={() => onToggleAllPayments(true)} className="font-semibold text-sky-700 hover:underline cursor-pointer">
                {isBn ? 'সব চালু করুন' : 'Enable All'}
              </button>
              <span className="text-slate-300">|</span>
              <button type="button" onClick={() => onToggleAllPayments(false)} className="font-semibold text-slate-500 hover:underline cursor-pointer">
                {isBn ? 'সব বন্ধ করুন' : 'Disable All'}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {PAYMENT_OPTIONS.map(([key, bnLabel, enLabel]) => {
              const checked = Boolean(payments[key]);
              return (
                <div
                  key={key}
                  className={`rounded-xl border px-3 py-2 text-xs transition space-y-1.5 ${
                    checked
                      ? 'border-sky-500/40 bg-sky-500/8 text-slate-900'
                      : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
                  }`}
                >
                  <label className="flex items-center gap-2 cursor-pointer font-semibold">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => setPayments((p) => ({ ...p, [key]: e.target.checked ? 1 : 0 }))}
                      className="rounded border-slate-300 accent-sky-600"
                    />
                    <span className="truncate">{isBn ? bnLabel : enLabel}</span>
                  </label>
                  {checked && paymentAccounts.length > 0 && (
                    <select
                      aria-label={`Default account for ${enLabel}`}
                      value={accountMap[key] ? String(accountMap[key]) : ''}
                      onChange={(e) => {
                        const val = Number(e.target.value || 0);
                        setAccountMap((prev) => {
                          const next = { ...prev };
                          if (val > 0) next[key] = val;
                          else delete next[key];
                          return next;
                        });
                      }}
                      className="w-full px-2 py-1 text-[10.5px] rounded-lg border border-slate-300 bg-white text-slate-800"
                    >
                      <option value="">{isBn ? '— ডিফল্ট অ্যাকাউন্ট —' : '— Default Account —'}</option>
                      {paymentAccounts.map((acc) => (
                        <option key={acc.id} value={String(acc.id)}>
                          {acc.name}{acc.is_closed ? ' (Closed)' : ''}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Section 5: POS Featured Products */}
        {productOptions.length > 0 && (
          <div className="space-y-2.5 pt-4 border-t border-slate-500/15">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800">
                {isBn
                  ? `POS ফিচার্ড পণ্য (${featuredProducts.length}টি সিলেক্টেড)`
                  : `POS Featured Products (${featuredProducts.length} selected)`}
              </div>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={prodSearch}
                  onChange={(e) => setProdSearch(e.target.value)}
                  placeholder={isBn ? 'পণ্য বা SKU খুঁজুন...' : 'Search product or SKU...'}
                  className="w-full pl-8 pr-2.5 py-1 text-[11px] rounded-lg border border-slate-300 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
            </div>
            <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 rounded-xl border border-slate-500/15 bg-slate-500/4 p-2.5">
              {filteredProducts.map((prod) => {
                const selected = featuredProducts.includes(prod.id);
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() =>
                      setFeaturedProducts((prev) =>
                        selected ? prev.filter((x) => x !== prod.id) : [...prev, prod.id]
                      )
                    }
                    className={`px-2.5 py-1 rounded-lg text-[11px] border transition cursor-pointer ${
                      selected
                        ? 'bg-sky-600 text-white border-sky-600 font-semibold'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {prod.name}
                  </button>
                );
              })}
              {filteredProducts.length === 0 && (
                <span className="text-[11px] text-slate-500 px-1 py-0.5">
                  {isBn ? 'কোনো পণ্য পাওয়া যায়নি' : 'No products match your search'}
                </span>
              )}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-4 border-t border-slate-500/15">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer">
            {isBn ? 'বন্ধ করুন' : 'Close'}
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? (isBn ? 'সংরক্ষণ হচ্ছে...' : 'Saving...') : isBn ? 'সংরক্ষণ করুন' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

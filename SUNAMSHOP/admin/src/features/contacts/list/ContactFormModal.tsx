import React from 'react';
import { Loader2 } from 'lucide-react';
import { API_ORIGIN } from '../../../lib/api';
import { BD_ALL_DISTRICTS, BD_DIVISIONS, BD_DIVISIONS_DISTRICTS } from '../../../lib/bd-locations';
import { Modal } from '../../../components/ui/Modal';
import { SelectField } from '../../../components/ui/SelectField';
import type { ContactFormState, ContactRow } from './contactsListTypes';

interface InputProps {
  label: string; value: string; onChange: (val: string) => void;
  type?: string; required?: boolean; placeholder?: string;
}

function Input({ label, value, onChange, type = 'text', required = false, placeholder }: InputProps) {
  return (
    <div>
      <label className="block font-semibold opacity-75 mb-1.5">{label}</label>
      <input
        type={type} value={value} onChange={(e) => onChange(e.target.value)}
        required={required} placeholder={placeholder}
        className={`w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl focus:outline-none ${type === 'number' ? 'ss-num' : ''}`}
      />
    </div>
  );
}

interface ContactFormModalProps {
  isBn: boolean;
  isSupplier: boolean;
  open: boolean;
  onClose: () => void;
  editing: ContactRow | null;
  form: ContactFormState;
  setForm: React.Dispatch<React.SetStateAction<ContactFormState>>;
  showMoreInfo: boolean;
  setShowMoreInfo: React.Dispatch<React.SetStateAction<boolean>>;
  customerGroups: { id: number; name: string }[];
  imagePreview: string | null;
  setImageFile: (file: File | null) => void;
  customFields: Record<string, string>;
  setCustomFields: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  saving: boolean;
  onSave: (e: React.FormEvent) => Promise<void>;
}

export function ContactFormModal({
  isBn,
  isSupplier,
  open,
  onClose,
  editing,
  form,
  setForm,
  showMoreInfo,
  setShowMoreInfo,
  customerGroups,
  imagePreview,
  setImageFile,
  customFields,
  setCustomFields,
  saving,
  onSave,
}: ContactFormModalProps) {
  return (
    <Modal
      open={open}
      title={
        editing
          ? `${isBn ? 'কন্টাক্ট এডিট' : 'Edit Contact'} (${editing.contact_id})`
          : isBn
            ? 'নতুন কন্টাক্ট যোগ করুন'
            : 'Add Contact'
      }
      onClose={onClose}
      maxWidth="max-w-3xl"
    >
      <form onSubmit={(e) => void onSave(e)} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Input label={isBn ? 'নাম *' : 'Name *'} value={form.first_name} onChange={(v) => setForm((p) => ({ ...p, first_name: v }))} required />
          <Input label={isBn ? 'মোবাইল নম্বর' : 'Mobile'} value={form.mobile} onChange={(v) => setForm((p) => ({ ...p, mobile: v }))} />
          <Input label="Address line 2" value={form.address_line_2} onChange={(v) => setForm((p) => ({ ...p, address_line_2: v }))} />
        </div>

        <button
          type="button"
          onClick={() => setShowMoreInfo((s) => !s)}
          style={{ color: 'var(--ss-accent)' }}
          className="text-xs font-semibold hover:underline cursor-pointer"
        >
          {showMoreInfo
            ? isBn
              ? '− অতিরিক্ত তথ্য লুকান'
              : '− Hide More Informations'
            : isBn
              ? '+ আরও তথ্য যোগ করুন'
              : '+ More Informations'}
        </button>

        {showMoreInfo && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-3 border-t border-slate-500/15">
            <Input
              label={isBn ? 'ব্যবসার নাম' : 'Business Name'}
              value={form.supplier_business_name}
              onChange={(v) => setForm((p) => ({ ...p, supplier_business_name: v }))}
            />
            <Input
              label={isBn ? 'যোগাযোগ আইডি' : 'Contact ID'}
              value={form.contact_id}
              onChange={(v) => setForm((p) => ({ ...p, contact_id: v }))}
              placeholder={isBn ? 'ফাঁকা রাখলে অটো তৈরি হবে' : 'Leave empty to autogenerate'}
            />
            <Input
              label={isBn ? 'ইমেইল' : 'Email'}
              type="email"
              value={form.email}
              onChange={(v) => setForm((p) => ({ ...p, email: v }))}
            />
            <Input
              label={isBn ? 'ওপেনিং ব্যালেন্স' : 'Opening Balance'}
              type="number"
              value={form.opening_balance}
              onChange={(v) => setForm((p) => ({ ...p, opening_balance: v }))}
            />
            <Input
              label="Credit Limit"
              type="number"
              value={form.credit_limit}
              onChange={(v) => setForm((p) => ({ ...p, credit_limit: v }))}
              placeholder="Blank for no limit"
            />
            {!isSupplier && (
              <div>
                <label className="block font-semibold opacity-75 mb-1.5">
                  {isBn ? 'ক্রেতার গ্রুপ' : 'Customer Group'}
                </label>
                <SelectField
                  size="sm"
                  searchable={false}
                  value={form.customer_group_id}
                  onChange={(val) => setForm((p) => ({ ...p, customer_group_id: val }))}
                  options={[
                    { value: '', label: isBn ? 'কোনোটিই নয়' : 'None' },
                    ...customerGroups.map((g) => ({
                      value: String(g.id),
                      label: g.name,
                    })),
                  ]}
                />
              </div>
            )}
            <Input
              label={isBn ? 'ট্যাক্স নম্বর' : 'Tax Number'}
              value={form.tax_number}
              onChange={(v) => setForm((p) => ({ ...p, tax_number: v }))}
            />
            <Input
              label="Address line 1"
              value={form.address_line_1}
              onChange={(v) => setForm((p) => ({ ...p, address_line_1: v }))}
            />
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'বিভাগ (State)' : 'State / Division'}
              </label>
              <SelectField
                value={form.state}
                onChange={(v) => setForm((p) => ({ ...p, state: v, city: '' }))}
                placeholder={isBn ? 'বিভাগ নির্বাচন করুন' : 'Select Division'}
                options={BD_DIVISIONS.map((d) => ({ value: d, label: d }))}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'জেলা (City)' : 'City / District'}
              </label>
              <SelectField
                value={form.city}
                onChange={(v) => setForm((p) => ({ ...p, city: v }))}
                placeholder={isBn ? 'জেলা নির্বাচন করুন' : 'Select District'}
                options={(BD_DIVISIONS_DISTRICTS[form.state] ?? BD_ALL_DISTRICTS).map((c) => ({
                  value: c,
                  label: c,
                }))}
              />
            </div>
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'ছবি (Photo)' : 'Profile Photo'}
              </label>
              <div className="flex items-center gap-2.5">
                {Boolean(imagePreview || (editing && typeof (editing as unknown as Record<string, unknown>).image === 'string' && (editing as unknown as Record<string, unknown>).image)) && (
                  <img
                    src={
                      imagePreview ||
                      `${API_ORIGIN}/${String((editing as unknown as Record<string, unknown>).image).replace(/^\/+/, '')}`
                    }
                    alt="Preview"
                    className="h-9 w-9 rounded-lg object-cover border border-slate-300 shrink-0"
                  />
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                  className="w-full text-xs file:mr-2 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
              </div>
            </div>
            <Input
              label={isBn ? 'দেশ' : 'Country'}
              value={form.country}
              onChange={(v) => setForm((p) => ({ ...p, country: v }))}
            />
            <Input
              label="Zip Code"
              value={form.zip_code}
              onChange={(v) => setForm((p) => ({ ...p, zip_code: v }))}
            />
            <div>
              <label className="block font-semibold opacity-75 mb-1.5">
                {isBn ? 'পেমেন্ট সময়সীমা (Pay Term)' : 'Pay Term'}
              </label>
              <div className="flex gap-1.5">
                <input
                  type="number"
                  value={form.pay_term_number}
                  onChange={(e) => setForm((p) => ({ ...p, pay_term_number: e.target.value }))}
                  className="w-24 px-2.5 py-1.5 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
                />
                <div className="flex-1">
                  <SelectField
                    size="sm"
                    searchable={false}
                    value={form.pay_term_type}
                    onChange={(val) => setForm((p) => ({ ...p, pay_term_type: val }))}
                    options={[
                      { value: 'days', label: isBn ? 'দিন (Days)' : 'Days' },
                      { value: 'months', label: isBn ? 'মাস (Months)' : 'Months' },
                    ]}
                  />
                </div>
              </div>
            </div>
            {['1', '2', '3', '4'].map((num) => (
              <Input
                key={num}
                label={`Custom Field ${num}`}
                value={customFields[`custom_field_${num}`] ?? ''}
                onChange={(v) =>
                  setCustomFields((p) => ({ ...p, [`custom_field_${num}`]: v }))
                }
              />
            ))}
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-500/15">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 font-semibold cursor-pointer"
          >
            {isBn ? 'বন্ধ করুন' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={saving}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl hover:brightness-110 font-semibold disabled:opacity-55 cursor-pointer"
          >
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{saving ? (isBn ? 'সেভ হচ্ছে...' : 'Saving...') : isBn ? 'সেভ করুন' : 'Save'}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}

import type { Dispatch, SetStateAction } from 'react';
import { BadgePercent, Landmark, Loader2, Save } from 'lucide-react';
import { Field, Section } from './UserFormPrimitives';

interface UserFormSalesAndHrmSectionsProps {
  isBn: boolean;
  isEdit: boolean;
  cmmsnPercent: string;
  setCmmsnPercent: (v: string) => void;
  maxDiscountPercent: string;
  setMaxDiscountPercent: (v: string) => void;
  selectedContacts: boolean;
  setSelectedContacts: (v: boolean) => void;
  hrmDetails: Record<string, string>;
  setHrmDetails: Dispatch<SetStateAction<Record<string, string>>>;
  moreInfo: Record<string, string>;
  setMoreInfo: Dispatch<SetStateAction<Record<string, string>>>;
  bankDetails: Record<string, string>;
  setBankDetails: Dispatch<SetStateAction<Record<string, string>>>;
  submitting: boolean;
  onCancel: () => void;
}

export function UserFormSalesAndHrmSections({
  isBn,
  isEdit,
  cmmsnPercent,
  setCmmsnPercent,
  maxDiscountPercent,
  setMaxDiscountPercent,
  selectedContacts,
  setSelectedContacts,
  hrmDetails,
  setHrmDetails,
  moreInfo,
  setMoreInfo,
  bankDetails,
  setBankDetails,
  submitting,
  onCancel,
}: UserFormSalesAndHrmSectionsProps) {
  return (
    <>
      <Section icon={BadgePercent} title={isBn ? 'বিক্রয় ও কমিশন (Sales)' : 'Sales Settings'}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
          <Field
            label={isBn ? 'সেলস কমিশনের হার (%)' : 'Sales Commission Percentage (%)'}
            type="number"
            value={cmmsnPercent}
            onChange={setCmmsnPercent}
          />
          <Field
            label="Max sales discount percent"
            type="number"
            value={maxDiscountPercent}
            onChange={setMaxDiscountPercent}
            placeholder="No limit"
          />
          <div>
            <label
              className={`inline-flex items-center gap-2.5 rounded-xl border px-3.5 py-2 text-xs cursor-pointer transition ${
                selectedContacts
                  ? 'border-sky-500/40 bg-sky-500/8 text-slate-900 font-semibold'
                  : 'border-slate-500/15 bg-slate-500/4 text-slate-600'
              }`}
            >
              <input
                type="checkbox"
                checked={selectedContacts}
                onChange={(e) => setSelectedContacts(e.target.checked)}
                className="rounded border-slate-300 accent-sky-600"
              />
              <span>Allow Selected Contacts</span>
            </label>
          </div>
        </div>
      </Section>

      <Section
        icon={Landmark}
        title={
          isBn
            ? 'এইচআরএম, বেতন ও ব্যাংক তথ্য (HRM & Bank Details)'
            : 'HRM Details, Payroll & Bank Details'
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Field
            label="Department"
            value={hrmDetails.department ?? ''}
            onChange={(v) => setHrmDetails((p) => ({ ...p, department: v }))}
          />
          <Field
            label="Designation"
            value={hrmDetails.designation ?? ''}
            onChange={(v) => setHrmDetails((p) => ({ ...p, designation: v }))}
          />
          <Field
            label="Basic salary"
            value={hrmDetails.basic_salary ?? ''}
            onChange={(v) => setHrmDetails((p) => ({ ...p, basic_salary: v }))}
          />
          <Field
            label="Pay Components"
            value={hrmDetails.pay_components ?? ''}
            onChange={(v) => setHrmDetails((p) => ({ ...p, pay_components: v }))}
          />
          <Field
            label={isBn ? 'মোবাইল নম্বর' : 'Contact Number'}
            value={moreInfo.contact_number ?? ''}
            onChange={(v) => setMoreInfo((p) => ({ ...p, contact_number: v }))}
          />
          <Field
            label="Account Holder's Name"
            value={bankDetails.account_holder_name ?? ''}
            onChange={(v) => setBankDetails((p) => ({ ...p, account_holder_name: v }))}
          />
          <Field
            label={isBn ? 'হিসাব নম্বর' : 'Account Number'}
            value={bankDetails.account_number ?? ''}
            onChange={(v) => setBankDetails((p) => ({ ...p, account_number: v }))}
          />
          <Field
            label="Bank Name"
            value={bankDetails.bank_name ?? ''}
            onChange={(v) => setBankDetails((p) => ({ ...p, bank_name: v }))}
          />
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-slate-500/15">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2.5 rounded-xl border border-slate-500/20 text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
          >
            {isBn ? 'বাতিল' : 'Cancel'}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition cursor-pointer"
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
          >
            {submitting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            {submitting
              ? isBn
                ? 'সংরক্ষণ হচ্ছে...'
                : 'Saving...'
              : isEdit
                ? isBn
                  ? 'আপডেট করুন'
                  : 'Update User'
                : isBn
                  ? 'সেভ করুন'
                  : 'Save User'}
          </button>
        </div>
      </Section>
    </>
  );
}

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
            ? 'এইচআরএম, বেতন, অতিরিক্ত তথ্য ও ব্যাংক বিবরণ'
            : 'HRM Details, Payroll, More Info & Bank Details'
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Field label="Department" value={hrmDetails.department ?? ''} onChange={(v) => setHrmDetails((p) => ({ ...p, department: v }))} />
          <Field label="Designation" value={hrmDetails.designation ?? ''} onChange={(v) => setHrmDetails((p) => ({ ...p, designation: v }))} />
          <Field label="Basic salary" type="number" value={hrmDetails.basic_salary ?? ''} onChange={(v) => setHrmDetails((p) => ({ ...p, basic_salary: v }))} />
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
              {isBn ? 'বেতনের ধরন (Payroll Frequency)' : 'Payroll Frequency'}
            </label>
            <select
              value={hrmDetails.salary_cycle ?? 'month'}
              onChange={(e) => setHrmDetails((p) => ({ ...p, salary_cycle: e.target.value }))}
              className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white"
            >
              <option value="month">{isBn ? 'মাসিক (Month)' : 'Month'}</option>
              <option value="week">{isBn ? 'সাপ্তাহিক (Week)' : 'Week'}</option>
              <option value="day">{isBn ? 'দৈনিক (Day)' : 'Day'}</option>
            </select>
          </div>
          <Field label="Pay Components" value={hrmDetails.pay_components ?? ''} onChange={(v) => setHrmDetails((p) => ({ ...p, pay_components: v }))} />
        </div>

        <div className="pt-4 border-t border-slate-500/12 space-y-3">
          <div className="text-xs font-bold text-slate-700">{isBn ? 'অতিরিক্ত ব্যক্তিগত তথ্য (More Informations)' : 'More Informations'}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
            <Field label={isBn ? 'জন্ম তারিখ (DOB)' : 'Date of Birth'} type="date" value={moreInfo.dob ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, dob: v }))} />
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">{isBn ? 'লিঙ্গ (Gender)' : 'Gender'}</label>
              <select value={moreInfo.gender ?? ''} onChange={(e) => setMoreInfo((p) => ({ ...p, gender: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white">
                <option value="">—</option>
                <option value="male">{isBn ? 'পুরুষ (Male)' : 'Male'}</option>
                <option value="female">{isBn ? 'মহিলা (Female)' : 'Female'}</option>
                <option value="other">{isBn ? 'অন্যান্য (Other)' : 'Other'}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">{isBn ? 'বৈবাহিক অবস্থা' : 'Marital Status'}</label>
              <select value={moreInfo.marital_status ?? ''} onChange={(e) => setMoreInfo((p) => ({ ...p, marital_status: e.target.value }))} className="w-full px-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white">
                <option value="">—</option>
                <option value="married">{isBn ? 'বিবাহিত (Married)' : 'Married'}</option>
                <option value="unmarried">{isBn ? 'অবিবাহিত (Unmarried)' : 'Unmarried'}</option>
                <option value="divorced">{isBn ? 'তালাকপ্রাপ্ত (Divorced)' : 'Divorced'}</option>
              </select>
            </div>
            <Field label={isBn ? 'রক্তের গ্রুপ (Blood Group)' : 'Blood Group'} value={moreInfo.blood_group ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, blood_group: v }))} placeholder="e.g. O+" />
            <Field label={isBn ? 'মোবাইল নম্বর' : 'Contact Number'} value={moreInfo.contact_number ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, contact_number: v }))} />
            <Field label={isBn ? 'বিকল্প নম্বর' : 'Alternate Number'} value={moreInfo.alt_number ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, alt_number: v }))} />
            <Field label={isBn ? 'পরিবারের নম্বর' : 'Family Contact Number'} value={moreInfo.family_number ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, family_number: v }))} />
            <Field label={isBn ? 'অভিভাবকের নাম' : 'Guardian Name'} value={moreInfo.guardian_name ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, guardian_name: v }))} />
            <Field label="Facebook Link" value={moreInfo.fb_link ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, fb_link: v }))} />
            <Field label="Twitter / X Link" value={moreInfo.twitter_link ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, twitter_link: v }))} />
            <Field label="Social Media 1" value={moreInfo.social_media_1 ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, social_media_1: v }))} />
            <Field label="Social Media 2" value={moreInfo.social_media_2 ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, social_media_2: v }))} />
            <Field label="ID Proof Name" value={moreInfo.id_proof_name ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, id_proof_name: v }))} placeholder="NID / Passport" />
            <Field label="ID Proof Number" value={moreInfo.id_proof_number ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, id_proof_number: v }))} />
            <Field label="Custom Field 1" value={moreInfo.custom_field_1 ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, custom_field_1: v }))} />
            <Field label="Custom Field 2" value={moreInfo.custom_field_2 ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, custom_field_2: v }))} />
            <Field label="Custom Field 3" value={moreInfo.custom_field_3 ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, custom_field_3: v }))} />
            <Field label="Custom Field 4" value={moreInfo.custom_field_4 ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, custom_field_4: v }))} />
            <div className="sm:col-span-2">
              <Field label={isBn ? 'স্থায়ী ঠিকানা (Permanent Address)' : 'Permanent Address'} value={moreInfo.permanent_address ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, permanent_address: v }))} />
            </div>
            <div className="sm:col-span-2">
              <Field label={isBn ? 'বর্তমান ঠিকানা (Current Address)' : 'Current Address'} value={moreInfo.current_address ?? ''} onChange={(v) => setMoreInfo((p) => ({ ...p, current_address: v }))} />
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-500/12 space-y-3">
          <div className="text-xs font-bold text-slate-700">{isBn ? 'ব্যাংক বিবরণ (Bank Details)' : 'Bank Details'}</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <Field label="Account Holder's Name" value={bankDetails.account_holder_name ?? ''} onChange={(v) => setBankDetails((p) => ({ ...p, account_holder_name: v }))} />
            <Field label={isBn ? 'হিসাব নম্বর' : 'Account Number'} value={bankDetails.account_number ?? ''} onChange={(v) => setBankDetails((p) => ({ ...p, account_number: v }))} />
            <Field label="Bank Name" value={bankDetails.bank_name ?? ''} onChange={(v) => setBankDetails((p) => ({ ...p, bank_name: v }))} />
            <Field label="Bank Identifier Code (BIC/SWIFT)" value={bankDetails.bank_code ?? ''} onChange={(v) => setBankDetails((p) => ({ ...p, bank_code: v }))} />
            <Field label={isBn ? 'ব্রাঞ্চ (Branch)' : 'Branch'} value={bankDetails.branch ?? ''} onChange={(v) => setBankDetails((p) => ({ ...p, branch: v }))} />
            <Field label="Tax Payer ID" value={bankDetails.tax_payer_id ?? ''} onChange={(v) => setBankDetails((p) => ({ ...p, tax_payer_id: v }))} />
          </div>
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

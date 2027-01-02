import { SelectField } from '../../../components/ui/SelectField';
import { FilePick } from './InvestorMedia';

export type EntryMode = 'lead' | 'approved' | 'edit' | 'confirm_lead';

export interface EntryFormState {
  fullName: string;
  guardianName: string;
  phone: string;
  email: string;
  address: string;
  nidNumber: string;
  nomineeName: string;
  nomineeRelation: string;
  nomineeNidPhone: string;
  paymentMethod: string;
  password: string;
  leadNote: string;
  kycPending: boolean;
  photoFile: File | null;
  nidFrontFile: File | null;
  nidBackFile: File | null;
  slipFile: File | null;
}

interface InvestorEntryFieldsProps {
  isBn: boolean;
  entryMode: EntryMode;
  form: EntryFormState;
  accounts: { id: number; name: string }[];
  accountId: string;
  bankName: string;
  transactionId: string;
  aiScanning: boolean;
  onField: <K extends keyof EntryFormState>(key: K, val: EntryFormState[K]) => void;
  onAccountIdChange: (val: string) => void;
  onBankNameChange: (val: string) => void;
  onTransactionIdChange: (val: string) => void;
  onAiPassport: (f: File) => void;
  onAiScan: (f: File) => void;
}

export function InvestorEntryFields({
  isBn,
  entryMode,
  form,
  accounts,
  accountId,
  bankName,
  transactionId,
  aiScanning,
  onField,
  onAccountIdChange,
  onBankNameChange,
  onTransactionIdChange,
  onAiPassport,
  onAiScan,
}: InvestorEntryFieldsProps) {
  const kycRequired = (entryMode === 'approved' || entryMode === 'confirm_lead') && !form.kycPending;

  return (
    <>
      {(entryMode === 'approved' || entryMode === 'confirm_lead') && (
        <label className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 cursor-pointer">
          <div>
            <div className="text-xs font-bold text-amber-900">
              {isBn
                ? 'কাগজপত্র পরে জমা দিবে (KYC Pending)'
                : 'Submit Documents Later (KYC Pending)'}
            </div>
            <div className="text-[11px] text-amber-700">
              {isBn
                ? 'টিক দিলে NID ও নমিনি ছাড়াই টাকা নিয়ে স্লট কনফার্ম হবে; পরে Edit করে কাগজ যোগ করতে পারবেন।'
                : 'Confirm slot with payment now and upload NID/Nominee details later via Edit.'}
            </div>
          </div>
          <input
            type="checkbox"
            checked={form.kycPending}
            onChange={(e) => onField('kycPending', e.target.checked)}
            className="h-4 w-4 accent-amber-600"
          />
        </label>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {isBn ? 'পূর্ণ নাম *' : 'Full Name *'}
          </label>
          <input
            required
            value={form.fullName}
            onChange={(e) => onField('fullName', e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {isBn ? 'মোবাইল নম্বর (১১ ডিজিট) *' : 'Mobile Number (11 digits) *'}
          </label>
          <input
            required
            value={form.phone}
            onChange={(e) => onField('phone', e.target.value)}
            placeholder="017XXXXXXXX"
            className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
          />
        </div>

        {entryMode !== 'lead' && (
          <>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn
                  ? `পিতা / স্বামীর নাম ${kycRequired ? '*' : ''}`
                  : 'Father / Husband Name'}
              </label>
              <input
                required={kycRequired}
                value={form.guardianName}
                onChange={(e) => onField('guardianName', e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn
                  ? `NID নম্বর (১০/১৩/১৭ ডিজিট) ${kycRequired ? '*' : ''}`
                  : 'NID Number (10/13/17 digits)'}
              </label>
              <input
                required={kycRequired}
                value={form.nidNumber}
                onChange={(e) => onField('nidNumber', e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
          </>
        )}

        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {isBn ? 'বর্তমান ঠিকানা *' : 'Address *'}
          </label>
          <input
            required
            value={form.address}
            onChange={(e) => onField('address', e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
          />
        </div>

        <div className={entryMode === 'lead' ? 'sm:col-span-2' : ''}>
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {entryMode === 'lead'
              ? isBn
                ? 'ইমেইল *'
                : 'Email *'
              : isBn
                ? 'ইমেইল (ঐচ্ছিক)'
                : 'Email (Optional)'}
          </label>
          <input
            type="email"
            required={entryMode === 'lead'}
            value={form.email}
            onChange={(e) => onField('email', e.target.value)}
            placeholder="example@email.com"
            className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
          />
        </div>

        {entryMode !== 'lead' && (
          <>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {entryMode === 'edit'
                  ? isBn
                    ? 'নতুন পোর্টাল পাসওয়ার্ড (পরিবর্তন না করলে খালি রাখুন)'
                    : 'New Portal Password (Optional)'
                  : isBn
                    ? 'পোর্টাল লগইন পাসওয়ার্ড/পিন (খালি রাখলে 123456)'
                    : 'Portal Login PIN (default 123456)'}
              </label>
              <input
                value={form.password}
                onChange={(e) => onField('password', e.target.value)}
                placeholder={entryMode === 'edit' ? '••••••' : '123456'}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? `নমিনির নাম ${kycRequired ? '*' : ''}` : 'Nominee Name'}
              </label>
              <input
                required={kycRequired}
                value={form.nomineeName}
                onChange={(e) => onField('nomineeName', e.target.value)}
                className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'সম্পর্ক' : 'Relation'}
                </label>
                <input
                  required={kycRequired}
                  value={form.nomineeRelation}
                  onChange={(e) => onField('nomineeRelation', e.target.value)}
                  placeholder="স্ত্রী / পুত্র / ভাই"
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'নমিনি ফোন/NID' : 'Nominee Phone/NID'}
                </label>
                <input
                  required={kycRequired}
                  value={form.nomineeNidPhone}
                  onChange={(e) => onField('nomineeNidPhone', e.target.value)}
                  className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                />
              </div>
            </div>
          </>
        )}

        {entryMode !== 'lead' && (
          <>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                {isBn ? 'পেমেন্ট মাধ্যম *' : 'Payment Method *'}
              </label>
              <SelectField
                value={form.paymentMethod}
                onChange={(v) => onField('paymentMethod', v)}
                searchable={false}
                options={[
                  { value: 'cash', label: 'Cash (নগদ)' },
                  { value: 'bkash', label: 'bKash' },
                  { value: 'nagad', label: 'Nagad' },
                  { value: 'bank_transfer', label: 'Bank Transfer' },
                  { value: 'bank_deposit', label: 'Bank Deposit' },
                ]}
              />
            </div>

            {(entryMode === 'approved' || entryMode === 'confirm_lead') && (
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {isBn ? 'যে অ্যাকাউন্টে জমা হবে (Cash/Bank) *' : 'Deposit To Account *'}
                </label>
                <SelectField
                  value={accountId}
                  onChange={onAccountIdChange}
                  searchable={accounts.length > 5}
                  placeholder={isBn ? 'অ্যাকাউন্ট নির্বাচন করুন' : 'Select payment account'}
                  options={accounts.map((a) => ({ value: String(a.id), label: a.name }))}
                />
              </div>
            )}

            {form.paymentMethod !== 'cash' && (
              <>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {isBn ? 'ব্যাংক / অ্যাকাউন্টের নাম' : 'Bank / Account Name'}
                  </label>
                  <input
                    value={bankName}
                    onChange={(e) => onBankNameChange(e.target.value)}
                    placeholder={
                      form.paymentMethod === 'bkash' || form.paymentMethod === 'nagad'
                        ? isBn
                          ? 'যেমন: Merchant / Personal নম্বর'
                          : 'e.g. Sender number / wallet'
                        : isBn
                          ? 'যেমন: Sonali Bank / Islami Bank'
                          : 'e.g. Sonali Bank / Islami Bank'
                    }
                    className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    {isBn
                      ? 'ট্রানজেকশন আইডি / ব্যাংক রেফারেন্স'
                      : 'Transaction ID / Bank Reference'}
                  </label>
                  <input
                    value={transactionId}
                    onChange={(e) => onTransactionIdChange(e.target.value)}
                    placeholder={isBn ? 'খালি রাখলে অটো রেফারেন্স তৈরি হবে' : 'Auto-generated if left blank'}
                    className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white font-mono"
                  />
                </div>
              </>
            )}
          </>
        )}

        <div className="sm:col-span-2">
          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
            {isBn ? 'নোট / মন্তব্য' : 'Note / Remarks'}
          </label>
          <input
            value={form.leadNote}
            onChange={(e) => onField('leadNote', e.target.value)}
            placeholder={isBn ? 'যেমন: আগামী সপ্তাহে কনফার্ম করবে...' : 'Optional remarks...'}
            className="w-full px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
          />
        </div>

        <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-500/12">
          <FilePick
            label={isBn ? 'ইনভেস্টরের ছবি (ঐচ্ছিক)' : 'Investor Photo (Optional)'}
            file={form.photoFile}
            onPick={(f) => onField('photoFile', f)}
            onAiPassport={onAiPassport}
            scanning={aiScanning}
          />
          {entryMode !== 'lead' && (
            <>
              <FilePick
                label={isBn ? 'NID সামনের ছবি' : 'NID Front Image'}
                file={form.nidFrontFile}
                onPick={(f) => onField('nidFrontFile', f)}
                onAiScan={onAiScan}
                scanning={aiScanning}
              />
              <FilePick
                label={isBn ? 'NID পেছনের ছবি' : 'NID Back Image'}
                file={form.nidBackFile}
                onPick={(f) => onField('nidBackFile', f)}
                onAiScan={onAiScan}
                scanning={aiScanning}
              />
              {form.paymentMethod !== 'cash' && (
                <FilePick
                  label={
                    isBn
                      ? `বিকাশ স্ক্রিনশট / ব্যাংক স্টেটমেন্ট ${entryMode !== 'edit' ? '*' : ''}`
                      : `bKash Screenshot / Bank Statement ${entryMode !== 'edit' ? '*' : ''}`
                  }
                  file={form.slipFile}
                  onPick={(f) => onField('slipFile', f)}
                />
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

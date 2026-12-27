import { ArrowLeft, FileText, ShoppingBag, UserPlus } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';
import type { SaleCommissionAgent, SaleCustomerItem } from './saleFormTypes';

interface SaleMetaSectionProps {
  isBn: boolean;
  isEdit: boolean;
  id?: string;
  invoiceNo: string;
  status: string;
  setStatus: (v: string) => void;
  grandTotal: number;
  error: string | null;
  locationId: number;
  setLocationId: (v: number) => void;
  locations: { id: number; location_id: string; name: string }[];
  contactId: number;
  setContactId: (v: number) => void;
  customers: SaleCustomerItem[];
  txDate: string;
  setTxDate: (v: string) => void;
  setInvoiceNo: (v: string) => void;
  commissionAgent: string;
  setCommissionAgent: (v: string) => void;
  agents: SaleCommissionAgent[];
  onBack: () => void;
  onOpenCustModal: () => void;
}

export function SaleMetaSection({
  isBn,
  isEdit,
  id,
  invoiceNo,
  status,
  setStatus,
  grandTotal,
  error,
  locationId,
  setLocationId,
  locations,
  contactId,
  setContactId,
  customers,
  txDate,
  setTxDate,
  setInvoiceNo,
  commissionAgent,
  setCommissionAgent,
  agents,
  onBack,
  onOpenCustModal,
}: SaleMetaSectionProps) {
  return (
    <>
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="p-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div
            style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-xs"
          >
            {status === 'quotation' || status === 'draft' ? (
              <FileText className="w-5 h-5" />
            ) : (
              <ShoppingBag className="w-5 h-5" />
            )}
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isEdit
                ? isBn
                  ? `বিক্রয় এডিট (${invoiceNo || `#${id}`})`
                  : `Edit Sale (${invoiceNo || `#${id}`})`
                : status === 'draft'
                  ? isBn
                    ? 'নতুন ড্রাফট যোগ করুন (Add Draft)'
                    : 'Add Draft'
                  : status === 'quotation'
                    ? isBn
                      ? 'নতুন কোটেশন যোগ করুন (Add Quotation)'
                      : 'Add Quotation'
                    : isBn
                      ? 'বিক্রয় যোগ করুন (Add Sale)'
                      : 'Add Sale'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'পণ্য, ডিসকাউন্ট, ডেলিভারি ও পেমেন্ট বিবরণ নির্ধারণ করুন'
                : 'Configure customer, line items, discounts, shipping & payment'}
            </p>
          </div>
        </div>

        <div
          style={{
            backgroundColor: 'var(--ss-sidebar-active-bg)',
            color: 'var(--ss-sidebar-active-text)',
          }}
          className="px-4 py-2 rounded-xl text-right shadow-xs"
        >
          <div className="text-[10px] opacity-80 uppercase tracking-wider font-semibold">
            {isBn ? 'মোট বিল' : 'Total Bill'}
          </div>
          <div className="text-base sm:text-lg font-bold ss-num">{formatBDT(grandTotal)}</div>
        </div>
      </div>

      {error && (
        <div className="bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Invoice Metadata Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
          </label>
          <SelectField
            value={locationId}
            onChange={(val) => setLocationId(Number(val))}
            options={locations.map((l) => ({
              value: String(l.id),
              label: `${l.name} (${l.location_id})`,
            }))}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">Status *</label>
          <SelectField
            value={status}
            onChange={setStatus}
            options={[
              { value: 'final', label: isBn ? 'ফাইনাল (Final)' : 'Final' },
              { value: 'draft', label: isBn ? 'ড্রাফট (Draft)' : 'Draft' },
              { value: 'quotation', label: isBn ? 'কোটেশন (Quotation)' : 'Quotation' },
              { value: 'proforma', label: 'Proforma' },
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'কাস্টমার *' : 'Customer *'}
          </label>
          <div className="flex gap-1.5 items-center">
            <div className="flex-1 min-w-0">
              <SelectField
                value={contactId > 0 ? String(contactId) : ''}
                placeholder={isBn ? 'কাস্টমার নির্বাচন করুন' : 'Select customer'}
                onChange={(val) => setContactId(Number(val || 0))}
                searchable={true}
                options={customers.map((c) => ({
                  value: String(c.id),
                  label: c.is_approved_investor ? `${c.name} ★ (Investor)` : c.name,
                  hint: c.mobile ?? undefined,
                }))}
              />
            </div>
            <button
              type="button"
              onClick={onOpenCustModal}
              className="px-2.5 py-2 rounded-xl bg-sky-500/15 text-sky-600 border border-sky-500/25 hover:bg-sky-500/25 transition-colors cursor-pointer shrink-0"
              title="New Customer"
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>
          {(() => {
            const sel = customers.find((c) => Number(c.id) === Number(contactId));
            const adv = Number(sel?.advance_balance ?? 0);
            return adv > 0 ? (
              <div className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/12 text-emerald-700 text-[10.5px] font-bold ss-num">
                {isBn ? 'অ্যাডভান্স ব্যালেন্স:' : 'Advance:'} {formatBDT(adv)}
              </div>
            ) : null;
          })()}
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'বিক্রয়ের তারিখ ও সময় *' : 'Sale Date & Time *'}
          </label>
          <input
            type="datetime-local"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="w-full px-3 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'চালান নং / এজেন্ট' : 'Invoice No / Agent'}
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
              placeholder="Auto"
              className="px-2.5 py-2 border border-slate-500/20 bg-slate-500/5 rounded-xl"
            />
            <SelectField
              value={commissionAgent}
              onChange={setCommissionAgent}
              options={[
                { value: '', label: 'Agent' },
                ...agents.map((a) => ({
                  value: String(a.id),
                  label: `${a.name} (${a.cmmsn_percent}%)`,
                })),
              ]}
            />
          </div>
        </div>
      </div>
    </>
  );
}

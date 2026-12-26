import { ArrowLeft, Building2, ShoppingBag, UserPlus } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import { SelectField } from '../../../components/ui/SelectField';
import type { PurchaseLocation, PurchaseSupplier } from './purchaseFormTypes';

interface PurchaseMetaSectionProps {
  isBn: boolean;
  isEdit: boolean;
  id?: string;
  refNo: string;
  error: string | null;
  locationId: string;
  setLocationId: (v: string) => void;
  supplierId: string;
  setSupplierId: (v: string) => void;
  status: string;
  setStatus: (v: string) => void;
  txDate: string;
  setTxDate: (v: string) => void;
  setRefNo: (v: string) => void;
  locations: PurchaseLocation[];
  suppliers: PurchaseSupplier[];
  onBack: () => void;
  onOpenSupModal: () => void;
}

export function PurchaseMetaSection({
  isBn,
  isEdit,
  id,
  refNo,
  error,
  locationId,
  setLocationId,
  supplierId,
  setSupplierId,
  status,
  setStatus,
  txDate,
  setTxDate,
  setRefNo,
  locations,
  suppliers,
  onBack,
  onOpenSupModal,
}: PurchaseMetaSectionProps) {
  const selectedSup = suppliers.find((s) => String(s.id) === supplierId);
  const supAddress = selectedSup
    ? [
        selectedSup.address_line_1,
        selectedSup.address_line_2,
        selectedSup.city,
        selectedSup.state,
        selectedSup.country,
        selectedSup.zip_code,
      ]
        .filter(Boolean)
        .join(', ')
    : '';

  return (
    <>
      {/* Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-600 border border-amber-500/20 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {isEdit
                ? isBn
                  ? `ক্রয় এডিট (${refNo || `#${id}`})`
                  : `Edit Purchase (${refNo || `#${id}`})`
                : isBn
                  ? 'নতুন ক্রয় যোগ করুন (Add Purchase)'
                  : 'Add Purchase'}
            </h1>
            <p className="text-xs opacity-60">
              {isBn
                ? 'সাপ্লায়ার থেকে নতুন স্টক ক্রয় এন্ট্রি, খরচ ও পেমেন্ট রেকর্ড'
                : 'Record supplier stock intake, purchase discounts, extra charges & payment'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>{isBn ? 'তালিকায় ফিরুন' : 'Back to List'}</span>
        </button>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Meta Fields Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 shadow-2xs p-5 grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ব্যবসার শাখা *' : 'Business Location *'}
          </label>
          <SelectField
            value={locationId}
            onChange={setLocationId}
            searchable={false}
            options={locations.map((l) => ({
              value: String(l.id),
              label: `${l.name} (${l.location_id})`,
            }))}
          />
        </div>

        <div className="lg:col-span-2">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'সাপ্লায়ার *' : 'Supplier *'}
          </label>
          <div className="flex gap-1.5">
            <div className="flex-1 min-w-0">
              <SelectField
                value={supplierId}
                onChange={setSupplierId}
                searchable={true}
                placeholder={isBn ? 'সাপ্লায়ার বাছাই করুন' : 'Select supplier'}
                options={suppliers.map((s) => ({
                  value: String(s.id),
                  label: s.supplier_business_name || s.name,
                }))}
              />
            </div>
            <button
              type="button"
              onClick={onOpenSupModal}
              className="px-3 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/12 transition-colors cursor-pointer shrink-0"
              title={isBn ? 'নতুন সাপ্লায়ার' : 'Quick Add Supplier'}
            >
              <UserPlus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'ক্রয়ের অবস্থা *' : 'Purchase Status *'}
          </label>
          <SelectField
            value={status}
            onChange={setStatus}
            searchable={false}
            options={[
              { value: 'received', label: 'Received' },
              { value: 'pending', label: 'Pending' },
              { value: 'ordered', label: 'Ordered' },
            ]}
          />
        </div>

        <div>
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'তারিখ ও সময় *' : 'Purchase Date & Time *'}
          </label>
          <input
            type="datetime-local"
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        <div className="md:col-span-3 lg:col-span-2">
          <label className="block font-semibold opacity-75 mb-1.5">
            {isBn ? 'রেফারেন্স নং (Purchase Ref. No)' : 'Purchase Ref. No'}
          </label>
          <input
            type="text"
            value={refNo}
            onChange={(e) => setRefNo(e.target.value)}
            placeholder={isBn ? 'ফাঁকা রাখলে স্বয়ংক্রিয়ভাবে তৈরি হবে' : 'Auto-generated if left blank'}
            className="w-full px-3 py-2 text-xs border border-slate-500/20 bg-slate-500/5 rounded-xl ss-num"
          />
        </div>

        {selectedSup && (
          <div className="md:col-span-3 lg:col-span-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-start gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <div className="font-bold truncate">
                  {selectedSup.supplier_business_name || selectedSup.name}
                  {selectedSup.contact_id ? ` (${selectedSup.contact_id})` : ''}
                </div>
                <div className="opacity-70 truncate">
                  {[
                    selectedSup.mobile,
                    selectedSup.tax_number ? `Tax: ${selectedSup.tax_number}` : '',
                    supAddress,
                  ]
                    .filter(Boolean)
                    .join(' • ') || (isBn ? 'কোনো অতিরিক্ত তথ্য নেই' : 'No extra contact info')}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0 ss-num font-semibold">
              {Number(selectedSup.purchase_due || 0) > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-rose-500/12 text-rose-700">
                  {isBn ? 'বাকি:' : 'Due:'} {formatBDT(Number(selectedSup.purchase_due || 0))}
                </span>
              )}
              {Number(selectedSup.advance_balance || 0) > 0 && (
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/12 text-emerald-700">
                  {isBn ? 'অ্যাডভান্স:' : 'Adv:'} {formatBDT(Number(selectedSup.advance_balance || 0))}
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

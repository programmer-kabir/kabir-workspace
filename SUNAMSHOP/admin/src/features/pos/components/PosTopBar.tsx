import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { History, List, Lock, PauseCircle, PlusCircle, RefreshCw, RotateCcw, ScanBarcode } from 'lucide-react';
import { Can } from '../../../lib/permissions';
import { SelectField } from '../../../components/ui/SelectField';

interface PosTopBarProps {
  locationId: number;
  setLocationId: (id: number) => void;
  locations: { id: number; name: string; location_id: string }[];
  priceGroupId: number;
  setPriceGroupId: (id: number) => void;
  priceGroups: { id: number; name: string }[];
  suspendedCount: number;
  onOpenSuspended: () => void;
  onOpenHistory: () => void;
  onRefresh: () => void;
  onScanBarcode: () => void;
  onOpenCloseRegister: () => void;
}

export function PosTopBar({
  locationId,
  setLocationId,
  locations,
  priceGroupId,
  setPriceGroupId,
  priceGroups,
  suspendedCount,
  onOpenSuspended,
  onOpenHistory,
  onRefresh,
  onScanBarcode,
  onOpenCloseRegister,
}: PosTopBarProps) {
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="w-40">
          <SelectField
            ariaLabel={isBn ? 'শাখা নির্বাচন' : 'Select Branch'}
            size="sm"
            value={locationId}
            onChange={(val) => setLocationId(Number(val))}
            options={locations.map((l) => ({
              value: String(l.id),
              label: `${l.name} (${l.location_id})`,
            }))}
          />
        </div>

        <div className="w-44">
          <SelectField
            ariaLabel={isBn ? 'প্রাইস গ্রুপ' : 'Price Group'}
            size="sm"
            value={priceGroupId}
            onChange={(val) => setPriceGroupId(Number(val))}
            options={[
              { value: '0', label: isBn ? 'ডিফল্ট বিক্রয়মূল্য' : 'Default Selling Price' },
              ...priceGroups.map((pg) => ({
                value: String(pg.id),
                label: pg.name,
              })),
            ]}
          />
        </div>

        <div className="hidden 2xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-500/5 border border-slate-500/15 text-[11px] opacity-75">
          <kbd className="px-1.5 py-0.5 rounded bg-slate-500/15 font-semibold">F2</kbd>
          <span>Pay</span>
          <span>·</span>
          <kbd className="px-1.5 py-0.5 rounded bg-slate-500/15 font-semibold">F4</kbd>
          <span>Scan</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={onScanBarcode}
          title="Scan Barcode (F4)"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-500/8 hover:bg-slate-500/15 border border-slate-500/15 text-xs font-semibold transition-colors cursor-pointer"
        >
          <ScanBarcode className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Scan</span>
        </button>

        <button
          type="button"
          onClick={onRefresh}
          title="Refresh products & register"
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-500/8 hover:bg-slate-500/15 border border-slate-500/15 text-xs font-semibold transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Refresh</span>
        </button>

        <Can permission={['sell.view', 'pos.view']}>
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 border border-indigo-500/20 text-xs font-semibold transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">History</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/sells')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 border border-sky-500/20 text-xs font-semibold transition-colors cursor-pointer"
          >
            <List className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sales</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/sell-return')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 text-orange-700 border border-orange-500/20 text-xs font-semibold transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Return</span>
          </button>
        </Can>

        <Can permission="product.create">
          <button
            type="button"
            onClick={() => navigate('/products/create')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 border border-emerald-500/20 text-xs font-semibold transition-colors cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">New Product</span>
          </button>
        </Can>

        <button
          type="button"
          onClick={onOpenSuspended}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 border border-amber-500/25 text-xs font-semibold transition-colors cursor-pointer"
        >
          <PauseCircle className="w-3.5 h-3.5" />
          <span>Suspended ({suspendedCount})</span>
        </button>
        <button
          type="button"
          onClick={onOpenCloseRegister}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>Close Register</span>
        </button>
      </div>
    </div>
  );
}

import { Lock, PauseCircle } from 'lucide-react';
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
  onOpenCloseRegister,
}: PosTopBarProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <div className="w-44">
          <SelectField
            ariaLabel="শাখা নির্বাচন"
            size="sm"
            value={locationId}
            onChange={(val) => setLocationId(Number(val))}
            options={locations.map((l) => ({
              value: String(l.id),
              label: `${l.name} (${l.location_id})`,
            }))}
          />
        </div>

        <div className="w-48">
          <SelectField
            ariaLabel="প্রাইস গ্রুপ"
            size="sm"
            value={priceGroupId}
            onChange={(val) => setPriceGroupId(Number(val))}
            options={[
              { value: '0', label: 'ডিফল্ট বিক্রয়মূল্য' },
              ...priceGroups.map((pg) => ({
                value: String(pg.id),
                label: pg.name,
              })),
            ]}
          />
        </div>

        <div className="hidden xl:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-slate-500/5 border border-slate-500/15 text-[11px] opacity-75">
          <span>Shortcuts:</span>
          <kbd className="px-1.5 py-0.5 rounded bg-slate-500/15 font-semibold">F2</kbd>
          <span>Pay</span>
          <span>·</span>
          <kbd className="px-1.5 py-0.5 rounded bg-slate-500/15 font-semibold">F4</kbd>
          <span>Scan</span>
          <span>·</span>
          <kbd className="px-1.5 py-0.5 rounded bg-slate-500/15 font-semibold">Shift+*</kbd>
          <span>Qty</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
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

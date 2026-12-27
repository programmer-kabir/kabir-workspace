import { Link } from 'react-router-dom';
import { Activity, Calendar } from 'lucide-react';
import { Can } from '../../../lib/permissions';
import { SelectField } from '../../../components/ui/SelectField';
import { REPORT_DATE_PRESETS } from './dashboardTypes';

interface DashboardHeaderBarProps {
  isBn: boolean;
  business: { name?: string; logo?: string | null } | null;
  locations: { id: number; location_id: string; name: string }[];
  locationId: string;
  setLocationId: (v: string) => void;
  datePreset: string;
  setDatePreset: (v: string) => void;
  customStart: string;
  setCustomStart: (v: string) => void;
  customEnd: string;
  setCustomEnd: (v: string) => void;
}

export function DashboardHeaderBar({
  isBn,
  business,
  locations,
  locationId,
  setLocationId,
  datePreset,
  setDatePreset,
  customStart,
  setCustomStart,
  customEnd,
  setCustomEnd,
}: DashboardHeaderBarProps) {
  const activeLoc = locations[0];

  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3.5">
        {business?.logo ? (
          <img
            src={
              business.logo.startsWith('http') || business.logo.startsWith('/')
                ? business.logo
                : `/${business.logo}`
            }
            alt={business.name}
            className="h-11 w-11 rounded-xl object-contain border border-slate-500/15 bg-white p-1 shrink-0"
          />
        ) : (
          <div className="h-11 w-11 rounded-xl bg-white p-1 flex items-center justify-center shadow-xs ring-1 ring-slate-200/80 shrink-0 overflow-hidden">
            <img src="/favicon.png" alt={business?.name ?? 'SunamShop'} className="h-full w-full object-contain" />
          </div>
        )}
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">
              {business?.name ?? 'সুনামশপ'}
            </h1>
            <span className="px-2 py-0.5 rounded-md bg-slate-500/10 text-[11px] font-semibold opacity-75">
              {activeLoc?.location_id ?? 'BL0001'}
            </span>
          </div>
          <p className="text-xs opacity-60 mt-0.5">
            {isBn
              ? 'দৈনিক ক্রয়, বিক্রয়, খরচ ও লাইভ ইনভেন্টরি সারসংক্ষেপ'
              : 'Daily purchase, sales, expense & live inventory overview'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Can permission={['account.view', 'account.manage']}>
          <Link
            to="/account/cash-flow"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/15 text-xs font-bold transition-colors"
          >
            <Activity className="w-3.5 h-3.5" />
            <span>{isBn ? 'ক্যাশ ফ্লো' : 'Cash Flow'}</span>
          </Link>
        </Can>
        {locations.length > 1 && (
          <div className="w-48">
            <SelectField
              ariaLabel="শাখা নির্বাচন করুন"
              value={locationId}
              onChange={setLocationId}
              options={[
                { value: '', label: isBn ? 'সব শাখা' : 'All Locations' },
                ...locations.map((l) => ({
                  value: String(l.id),
                  label: `${l.name} (${l.location_id})`,
                })),
              ]}
            />
          </div>
        )}

        <div className="w-56">
          <SelectField
            ariaLabel="রিপোর্টের তারিখ নির্বাচন করুন"
            icon={Calendar}
            value={datePreset}
            onChange={setDatePreset}
            searchable={true}
            options={REPORT_DATE_PRESETS.map(([val, labelBn, labelEn]) => ({
              value: val,
              label: isBn ? `সময়কাল: ${labelBn}` : `Period: ${labelEn}`,
            }))}
          />
        </div>

        {datePreset === 'custom' && (
          <div className="flex items-center gap-1.5 text-xs">
            <input
              type="date"
              aria-label="শুরুর তারিখ"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-500/20 rounded-xl bg-slate-500/5"
            />
            <span className="opacity-50">-</span>
            <input
              type="date"
              aria-label="শেষ তারিখ"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-500/20 rounded-xl bg-slate-500/5"
            />
          </div>
        )}
      </div>
    </div>
  );
}

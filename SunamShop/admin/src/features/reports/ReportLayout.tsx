import React from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart3, Download, Filter, Printer, RotateCcw } from 'lucide-react';
import { useAuth } from '../../lib/auth-context';
import { SelectField } from '../../components/ui/SelectField';

export function ReportShell({
  title,
  subtitle,
  locationId,
  onLocationChange,
  startDate,
  onStartDateChange,
  endDate,
  onEndDateChange,
  hideLocation = false,
  hideDates = false,
  extraFilters,
  onExportCsv,
  children,
}: {
  title: string;
  subtitle?: string;
  locationId?: string;
  onLocationChange?: (v: string) => void;
  startDate?: string;
  onStartDateChange?: (v: string) => void;
  endDate?: string;
  onEndDateChange?: (v: string) => void;
  hideLocation?: boolean;
  hideDates?: boolean;
  extraFilters?: React.ReactNode;
  onExportCsv?: () => void;
  children: React.ReactNode;
}) {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const { locations } = useAuth();

  const hasFilters = Boolean(locationId || startDate || endDate);

  const resetFilters = () => {
    onLocationChange?.('');
    onStartDateChange?.('');
    onEndDateChange?.('');
  };

  return (
    <div className="space-y-4">
      {/* Modern Report Header Card */}
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
          >
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-bold tracking-tight">{title}</h1>
            <p className="text-xs opacity-65 mt-0.5">
              {subtitle ??
                (isBn
                  ? 'রিয়েল-টাইম অ্যানালিটিক্স, ফিল্টার ও এক্সপোর্ট'
                  : 'Real-time analytics, branch filters & export')}
            </p>
          </div>
        </div>

        <div className="no-print flex items-center gap-2">
          {onExportCsv && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isBn ? 'CSV এক্সপোর্ট' : 'Export CSV'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isBn ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
          </button>
        </div>
      </div>

      {/* Modern Filter Bar */}
      {(!hideLocation || !hideDates || extraFilters) && (
        <div className="no-print bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs space-y-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold opacity-80">
              <Filter className="w-3.5 h-3.5" />
              {isBn ? 'রিপোর্ট ফিল্টার' : 'Report Filters'}
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isBn ? 'রিসেট করুন' : 'Reset'}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            {!hideLocation && onLocationChange && (
              <div className="min-w-[200px]">
                <label className="block font-semibold opacity-75 mb-1.5">
                  {isBn ? 'ব্যবসার শাখা' : 'Business Location'}
                </label>
                <SelectField
                  size="sm"
                  value={locationId ?? ''}
                  onChange={onLocationChange}
                  placeholder={isBn ? 'সব শাখা' : 'All Locations'}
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

            {!hideDates && onStartDateChange && onEndDateChange && (
              <>
                <div>
                  <label className="block font-semibold opacity-75 mb-1.5">
                    {isBn ? 'শুরুর তারিখ' : 'Start Date'}
                  </label>
                  <input
                    type="date"
                    value={startDate ?? ''}
                    onChange={(e) => onStartDateChange(e.target.value)}
                    className="px-3 py-2 border border-slate-500/20 rounded-xl text-xs ss-num"
                  />
                </div>
                <div>
                  <label className="block font-semibold opacity-75 mb-1.5">
                    {isBn ? 'শেষ তারিখ' : 'End Date'}
                  </label>
                  <input
                    type="date"
                    value={endDate ?? ''}
                    onChange={(e) => onEndDateChange(e.target.value)}
                    className="px-3 py-2 border border-slate-500/20 rounded-xl text-xs ss-num"
                  />
                </div>
              </>
            )}

            {extraFilters}
          </div>
        </div>
      )}

      {children}
    </div>
  );
}

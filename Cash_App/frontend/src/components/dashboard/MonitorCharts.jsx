import { useState } from 'react';
import AmountText from '../common/AmountText';
import { useLanguage } from '../../context/LanguageContext';

export function MonthlyTrendChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(Number(d.income || 0), Number(d.expense || 0)))
  );

  const activeItem = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-bold">গত ৬ মাসের আয় বনাম খরচ</h3>
          {activeItem ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {activeItem.label}: আয় <span className="text-emerald-600 dark:text-emerald-400 font-semibold"><AmountText value={activeItem.income} /></span> • খরচ <span className="text-rose-600 dark:text-rose-400 font-semibold"><AmountText value={activeItem.expense} /></span>
            </p>
          ) : (
            <p className="text-xs text-slate-400 mt-0.5">বিস্তারিত দেখতে যেকোনো মাসে টাচ/হোভার করুন</p>
          )}
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 dark:bg-emerald-500" /> আয়
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" /> খরচ
          </span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-2.5 items-end h-44 pt-2 border-b border-slate-100 dark:border-slate-800 pb-2">
        {data.map((item, idx) => {
          const incPct = Math.round((Number(item.income || 0) / maxVal) * 100);
          const expPct = Math.round((Number(item.expense || 0) / maxVal) * 100);
          const isHovered = hoveredIdx === idx;
          return (
            <div
              key={item.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(isHovered ? null : idx)}
              className={`flex flex-col items-center h-full justify-end gap-2 rounded-xl px-1 py-1 cursor-pointer transition ${
                isHovered ? 'bg-slate-50 dark:bg-slate-800/50' : ''
              }`}
            >
              <div className="w-full flex items-end justify-center gap-1.5 h-32">
                <div
                  className="w-3 sm:w-4 rounded-t-md bg-emerald-600 dark:bg-emerald-500 transition-all duration-300"
                  style={{ height: `${Math.max(4, incPct)}%` }}
                />
                <div
                  className="w-3 sm:w-4 rounded-t-md bg-rose-500 transition-all duration-300"
                  style={{ height: `${Math.max(4, expPct)}%` }}
                />
              </div>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{item.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TopCategoriesDonut({ data = [] }) {
  const { language } = useLanguage();
  const total = data.reduce((s, d) => s + Number(d.amount || 0), 0);

  let cumulative = 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;

  return (
    <div className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
      <h3 className="text-sm font-bold">খরচের শীর্ষ খাতসমূহ</h3>

      {data.length === 0 || total === 0 ? (
        <div className="h-36 flex items-center justify-center text-xs text-slate-400">
          এই মাসে এখনো কোনো খরচের ডেটা নেই।
        </div>
      ) : (
        <div className="flex items-center gap-5">
          <div className="relative w-28 h-28 shrink-0">
            <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
              <circle
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke="currentColor"
                strokeWidth="13"
                className="text-slate-100 dark:text-slate-800"
              />
              {data.map((item, idx) => {
                const frac = Number(item.amount) / total;
                const dash = frac * circumference;
                const offset = -(cumulative * circumference);
                cumulative += frac;
                return (
                  <circle
                    key={idx}
                    cx="50"
                    cy="50"
                    r={radius}
                    fill="none"
                    stroke={item.color || '#64748b'}
                    strokeWidth="13"
                    strokeDasharray={`${dash} ${circumference}`}
                    strokeDashoffset={offset}
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[10px] text-slate-400">মোট</span>
              <span className="text-xs font-bold tabular-nums"><AmountText value={total} /></span>
            </div>
          </div>

          <div className="flex-1 space-y-2.5 min-w-0">
            {data.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                    {language === 'en' ? item.name_en : item.name_bn}
                  </span>
                </div>
                <span className="font-bold tabular-nums shrink-0">{item.percent}%</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

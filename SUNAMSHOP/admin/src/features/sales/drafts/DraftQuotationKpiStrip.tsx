import { ClipboardList, DollarSign, FileText, Package, TrendingUp } from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';
import type { DraftQuotationSummary } from './draftsQuotationsTypes';

interface DraftQuotationKpiStripProps {
  isBn: boolean;
  isDraft: boolean;
  summary: DraftQuotationSummary;
}

export function DraftQuotationKpiStrip({
  isBn,
  isDraft,
  summary,
}: DraftQuotationKpiStripProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isDraft
              ? isBn
                ? 'মোট ড্রাফট'
                : 'Total Drafts'
              : isBn
                ? 'মোট কোটেশন'
                : 'Total Quotations'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">{summary.count}</p>
          <p className="text-[11px] opacity-55 mt-0.5">
            {isBn ? 'ফাইনাল করার অপেক্ষায়' : 'Pending conversion'}
          </p>
        </div>
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
            isDraft ? 'bg-amber-500/12 text-amber-600' : 'bg-indigo-500/12 text-indigo-600'
          }`}
        >
          {isDraft ? <ClipboardList className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'সম্ভাব্য মোট মূল্য' : 'Estimated Value'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num text-emerald-600">
            {formatBDT(summary.totalAmount)}
          </p>
          <p className="text-[11px] opacity-55 mt-0.5">
            {isBn ? 'ফিল্টারকৃত তালিকার যোগফল' : 'Across listed entries'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-500/12 text-emerald-600 flex items-center justify-center shrink-0">
          <DollarSign className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'মোট পণ্যের পরিমাণ' : 'Total Items'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">{summary.totalItems.toFixed(0)}</p>
          <p className="text-[11px] opacity-55 mt-0.5">
            {isBn ? 'ইউনিট / পিস সংরক্ষিত' : 'Units queued for sale'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-sky-500/12 text-sky-600 flex items-center justify-center shrink-0">
          <Package className="w-5 h-5" />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
            {isBn ? 'গড় অর্ডার মূল্য' : 'Average Value'}
          </p>
          <p className="text-xl font-bold mt-1 ss-num">{formatBDT(summary.avgAmount)}</p>
          <p className="text-[11px] opacity-55 mt-0.5">
            {isBn ? 'প্রতি এন্ট্রির গড়' : 'Per entry average'}
          </p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-violet-500/12 text-violet-600 flex items-center justify-center shrink-0">
          <TrendingUp className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

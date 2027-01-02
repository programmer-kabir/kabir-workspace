import {
  ArrowDownRight,
  ArrowUpRight,
  Calculator,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { formatBDT } from '../../../lib/formatters';

export interface ProfitLossSummary {
  opening_stock: number;
  closing_stock: number;
  total_purchase: number;
  total_purchase_discount: number;
  total_purchase_return: number;
  total_sell: number;
  total_sell_discount: number;
  total_sell_return: number;
  total_sell_shipping: number;
  total_stock_adjustment: number;
  total_recovered: number;
  total_expense: number;
  gross_profit: number;
  net_profit: number;
}

interface ProfitLossStatementSectionProps {
  isBn: boolean;
  summary: ProfitLossSummary | undefined;
}

export function ProfitLossStatementSection({ isBn, summary: s }: ProfitLossStatementSectionProps) {
  return (
    <>
      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট লাভ (Gross Profit)' : 'Gross Profit'}
            </p>
            <p
              className={`text-xl font-bold mt-1 ss-num ${(s?.gross_profit ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}
            >
              {formatBDT(s?.gross_profit ?? 0)}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'নেট লাভ (Net Profit)' : 'Net Profit'}
            </p>
            <p
              className={`text-xl font-bold mt-1 ss-num ${(s?.net_profit ?? 0) >= 0 ? 'text-indigo-600' : 'text-rose-600'}`}
            >
              {formatBDT(s?.net_profit ?? 0)}
            </p>
          </div>
          <div
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
          >
            <Calculator className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট বিক্রয় (ট্যাক্স ছাড়া)' : 'Total Sell (Ex. Tax)'}
            </p>
            <p className="text-xl font-bold mt-1 text-sky-600 ss-num">{formatBDT(s?.total_sell ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <ShoppingCart className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider opacity-55">
              {isBn ? 'মোট খরচ' : 'Total Expense'}
            </p>
            <p className="text-xl font-bold mt-1 text-amber-600 ss-num">{formatBDT(s?.total_expense ?? 0)}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 2-Column Statement Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-1">
          <div className="flex items-center gap-2 pb-2.5 mb-1 border-b border-slate-500/15">
            <div className="w-7 h-7 rounded-lg bg-amber-500/12 text-amber-600 flex items-center justify-center">
              <ArrowDownRight className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-bold">{isBn ? 'ক্রয়, স্টক ও ব্যয় সমূহ' : 'Opening Stock, Purchases & Expenses'}</h2>
          </div>

          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'ওপেনিং স্টক (Opening Stock):' : 'Opening Stock:'}</span>
            <strong className="ss-num">{formatBDT(s?.opening_stock ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'মোট ক্রয় (ট্যাক্স ছাড়া):' : 'Total Purchase (Ex. Tax):'}</span>
            <strong className="ss-num">{formatBDT(s?.total_purchase ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'মোট স্টক অ্যাডজাস্টমেন্ট:' : 'Total Stock Adjustment:'}</span>
            <strong className="ss-num">{formatBDT(s?.total_stock_adjustment ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">{isBn ? 'মোট খরচ:' : 'Total Expense:'}</span>
            <strong className="ss-num">{formatBDT(s?.total_expense ?? 0)}</strong>
          </div>
          <div className="flex justify-between py-2 border-b border-slate-500/10">
            <span className="opacity-75">
              {isBn ? 'বিক্রয় ডিসকাউন্ট / ক্রয় ডিসকাউন্ট:' : 'Sell Discount / Purchase Discount:'}
            </span>
            <strong className="ss-num">
              {formatBDT(s?.total_sell_discount ?? 0)} / {formatBDT(s?.total_purchase_discount ?? 0)}
            </strong>
          </div>
          <div className="flex justify-between pt-2">
            <span className="opacity-75">{isBn ? 'মোট বিক্রয় ফেরত:' : 'Total Sell Return:'}</span>
            <strong className="ss-num text-rose-600">{formatBDT(s?.total_sell_return ?? 0)}</strong>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 p-4 sm:p-5 shadow-2xs space-y-1 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-2.5 mb-1 border-b border-slate-500/15">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/12 text-emerald-600 flex items-center justify-center">
                <ArrowUpRight className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-bold">{isBn ? 'ক্লোজিং স্টক ও আয় সমূহ' : 'Closing Stock, Sales & Recoveries'}</h2>
            </div>

            <div className="flex justify-between py-2 border-b border-slate-500/10">
              <span className="opacity-75">{isBn ? 'ক্লোজিং স্টক (Closing Stock):' : 'Closing Stock:'}</span>
              <strong className="ss-num">{formatBDT(s?.closing_stock ?? 0)}</strong>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-500/10">
              <span className="opacity-75">{isBn ? 'মোট বিক্রয় (ট্যাক্স ছাড়া):' : 'Total Sell (Ex. Tax):'}</span>
              <strong className="ss-num">{formatBDT(s?.total_sell ?? 0)}</strong>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-500/10">
              <span className="opacity-75">{isBn ? 'মোট বিক্রয় ডেলিভারি চার্জ:' : 'Total Sell Shipping:'}</span>
              <strong className="ss-num">{formatBDT(s?.total_sell_shipping ?? 0)}</strong>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-500/10">
              <span className="opacity-75">{isBn ? 'মোট স্টক ফেরত পাওয়া টাকা:' : 'Total Recovered Amount:'}</span>
              <strong className="ss-num">{formatBDT(s?.total_recovered ?? 0)}</strong>
            </div>
            <div className="flex justify-between py-2">
              <span className="opacity-75">{isBn ? 'মোট ক্রয় ফেরত:' : 'Total Purchase Return:'}</span>
              <strong className="ss-num text-emerald-600">{formatBDT(s?.total_purchase_return ?? 0)}</strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 mt-2 border-t border-slate-500/15">
            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-emerald-700">
                {isBn ? 'মোট লাভ (Gross Profit)' : 'Gross Profit'}
              </div>
              <div className="text-base font-extrabold text-emerald-700 ss-num mt-0.5">
                {formatBDT(s?.gross_profit ?? 0)}
              </div>
            </div>
            <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3">
              <div className="text-[11px] font-semibold text-indigo-700">
                {isBn ? 'নেট লাভ (Net Profit)' : 'Net Profit'}
              </div>
              <div className="text-base font-extrabold text-indigo-700 ss-num mt-0.5">
                {formatBDT(s?.net_profit ?? 0)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

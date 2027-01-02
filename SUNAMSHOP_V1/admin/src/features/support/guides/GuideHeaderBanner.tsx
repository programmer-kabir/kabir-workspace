import { BookOpen, Printer, Search, ShieldCheck, Smartphone, X } from 'lucide-react';
import type { GuideKey } from './guideMarkdownParser';

interface GuideHeaderBannerProps {
  activeGuide: GuideKey;
  onSelectGuide: (guide: GuideKey) => void;
  search: string;
  onSearchChange: (val: string) => void;
  qLower: string;
  matchCount: number;
}

export function GuideHeaderBanner({
  activeGuide,
  onSelectGuide,
  search,
  onSearchChange,
  qLower,
  matchCount,
}: GuideHeaderBannerProps) {
  return (
    <div className="no-print bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-slate-900">
              সহজ ইউজার গাইড (User Guides)
            </h1>
            <p className="text-xs text-slate-500">
              অ্যাডমিন ও ইউজার পোর্টাল চালানোর সম্পূর্ণ সহজ বাংলা নির্দেশিকা — যেকোনো সময় এখান থেকেই পড়ুন ও প্রিন্ট করুন।
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 text-xs font-bold shadow-xs transition-colors shrink-0"
        >
          <Printer className="w-4 h-4" />
          <span>প্রিন্ট / PDF</span>
        </button>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 lg:max-w-xl w-full">
          <button
            type="button"
            onClick={() => onSelectGuide('admin')}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
              activeGuide === 'admin'
                ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-500/15 shadow-xs'
                : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                activeGuide === 'admin'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white text-slate-500 border border-slate-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-sm font-bold truncate ${
                  activeGuide === 'admin' ? 'text-indigo-900' : 'text-slate-800'
                }`}
              >
                অ্যাডমিন পোর্টাল গাইড
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                দোকান, স্টক, বিক্রয়, ইনভেস্টর ও সেটিংস
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onSelectGuide('user')}
            className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left transition-all ${
              activeGuide === 'user'
                ? 'border-emerald-500 bg-emerald-50/70 ring-2 ring-emerald-500/15 shadow-xs'
                : 'border-slate-200 bg-slate-50/60 hover:bg-white hover:border-slate-300'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                activeGuide === 'user'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white text-slate-500 border border-slate-200'
              }`}
            >
              <Smartphone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div
                className={`text-sm font-bold truncate ${
                  activeGuide === 'user' ? 'text-emerald-900' : 'text-slate-800'
                }`}
              >
                ইউজার পোর্টাল গাইড
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                কাস্টমার ও ইনভেস্টরদের ব্যবহার বিধি
              </div>
            </div>
          </button>
        </div>

        <div className="relative flex-1 lg:max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="গাইডের ভেতরে খুঁজুন (যেমন: POS, ইনভেস্টর)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/80 pl-9 pr-8 py-2 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-2 p-0.5 rounded-md text-slate-400 hover:bg-slate-200 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {qLower && (
        <div className="text-xs font-medium text-indigo-700 bg-indigo-50 border border-indigo-100 rounded-xl px-3 py-2">
          &ldquo;{search}&rdquo; লিখে <strong>{matchCount}টি</strong> প্রাসঙ্গিক অংশ পাওয়া গেছে।
        </div>
      )}
    </div>
  );
}

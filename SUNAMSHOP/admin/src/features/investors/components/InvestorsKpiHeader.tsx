import {
  Award,
  Clock,
  Landmark,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  Users,
} from 'lucide-react';
import { Can } from '../../../lib/permissions';
import { formatBDT } from '../../../lib/formatters';
import type { SummaryData } from '../types';

interface InvestorsKpiHeaderProps {
  isBn: boolean;
  summary?: SummaryData;
  onOpenSettings: () => void;
  onOpenAdd: (mode: 'lead' | 'approved') => void;
}

export function InvestorsKpiHeader({
  isBn,
  summary,
  onOpenSettings,
  onOpenAdd,
}: InvestorsKpiHeaderProps) {
  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold text-slate-900">
                {isBn
                  ? 'ইনভেস্টর ও ১০০ পরিবার শেয়ার (Investors)'
                  : 'Investors & 100-Family Shares'}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  summary?.registration_status === 'closed'
                    ? 'bg-rose-500/12 text-rose-700'
                    : 'bg-emerald-500/12 text-emerald-700'
                }`}
              >
                {summary?.registration_status === 'closed'
                  ? isBn
                    ? 'পাবলিক আবেদন বন্ধ'
                    : 'Registration Closed'
                  : isBn
                    ? 'পাবলিক আবেদন চালু'
                    : 'Registration Open'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {isBn
                ? '১ জন = ১টি শেয়ার (৳২০,০০০) • সর্বোচ্চ ১০০ ফ্যামিলি কনফার্ম ও অতিরিক্ত আগ্রহী ওয়েটলিস্ট ব্যবস্থাপনা'
                : '1 Person = 1 Share • Manage 100 confirmed family slots, KYC documents & interested waitlist'}
            </p>
          </div>
        </div>

        <Can permission="investor.manage">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-500/20 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-500/8 transition cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {isBn ? 'শেয়ার সেটিংস' : 'Share Settings'}
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd('lead')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 text-xs font-semibold text-sky-700 hover:bg-sky-500/20 transition cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {isBn ? 'ওয়েটলিস্টে রাখুন' : 'Add Waitlist Lead'}
            </button>
            <button
              type="button"
              onClick={() => onOpenAdd('approved')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-95 transition cursor-pointer"
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
            >
              <Plus className="w-4 h-4" />
              {isBn ? 'সরাসরি শেয়ার কনফার্ম করুন' : 'Add Confirmed Share'}
            </button>
          </div>
        </Can>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'কনফার্মড শেয়ার (১০০-তে)' : 'Confirmed Shares'}
            </div>
            <div className="text-xl font-bold text-emerald-600 mt-0.5">
              {summary?.approved_slots ?? 0} / {summary?.total_slots ?? 100}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatBDT(summary?.confirmed_amount ?? 0)}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
            <Award className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'খালি স্লট বাকি' : 'Available Slots'}
            </div>
            <div className="text-xl font-bold text-slate-900 mt-0.5">
              {summary?.available_slots ?? 100}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {isBn
                ? `প্রতি শেয়ার ${formatBDT(summary?.per_slot_amount ?? 20000)}`
                : `Per share ${formatBDT(summary?.per_slot_amount ?? 20000)}`}
            </div>
          </div>
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
              color: 'var(--ss-accent)',
            }}
          >
            <ShieldCheck className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'যাচাই অপেক্ষমাণ (Pending)' : 'Pending Verification'}
            </div>
            <div className="text-xl font-bold text-amber-600 mt-0.5">
              {summary?.active_pending_slots ?? 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {formatBDT(summary?.reserved_amount ?? 0)}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-500/12 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-500/15 px-4 py-3.5 shadow-2xs flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-slate-500">
              {isBn ? 'ওয়েটলিস্ট / আগ্রহী পরিবার' : 'Waitlist / Interested'}
            </div>
            <div className="text-xl font-bold text-sky-600 mt-0.5">
              {summary?.lead_count ?? 0}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {isBn ? 'অতিরিক্ত অনুরোধ সংরক্ষিত' : 'Queued outside 100 cap'}
            </div>
          </div>
          <div className="w-9 h-9 rounded-xl bg-sky-500/10 text-sky-600 flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
        </div>
      </div>
    </>
  );
}

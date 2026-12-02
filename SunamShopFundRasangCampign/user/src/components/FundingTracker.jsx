import { RefreshCw, Lock } from 'lucide-react';
import { formatBdt, toBnDigits } from '../utils/formatters';

export default function FundingTracker({ summary, loading, onRefresh }) {
  const targetAmount = summary?.target_amount ?? 2000000;
  const totalSlots = summary?.total_slots ?? 100;
  const approvedSlots = summary?.approved_slots ?? 0;
  const activePending = summary?.active_pending_slots ?? 0;
  const availableSlots = summary?.available_slots ?? totalSlots;
  const confirmedAmount = summary?.confirmed_amount ?? 0;
  const reservedAmount = summary?.reserved_amount ?? 0;
  const isOpen = summary?.is_booking_open ?? true;

  const bookedSlots = approvedSlots + activePending;
  const confirmedPct = Math.min(100, Math.round((approvedSlots / totalSlots) * 100));
  const reservedPct = Math.min(100 - confirmedPct, Math.round((activePending / totalSlots) * 100));

  // Build 100-family visual matrix slots (purely count-based, privacy safe)
  const slots = Array.from({ length: totalSlots }, (_, idx) => {
    const num = idx + 1;
    if (num <= approvedSlots) return { num, state: 'approved' };
    if (num <= approvedSlots + activePending) return { num, state: 'pending' };
    return { num, state: 'available' };
  });

  return (
    <section id="tracker" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="rounded-3xl border border-[#DFDBD0] bg-white p-6 shadow-sm sm:p-9">
        {/* Header Row */}
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#ECE9E0] pb-6">
          <div>
            <p className="text-xs font-semibold text-emerald-800">
              রিয়েল-টাইম ফান্ডিং লেজার ও স্লট ম্যাট্রিক্স
            </p>
            <h2 className="mt-1 font-serif text-2xl font-bold text-[#0B1915] sm:text-3xl">
              মোট লক্ষ্যমাত্রা {formatBdt(targetAmount)}
            </h2>
            <p className="mt-1 text-sm text-[#4B5E58]">
              ১০০টি নির্বাচিত পরিবার × {formatBdt(summary?.per_slot_amount ?? 20000)} — এক এনআইডিতে কেবল একটি স্লট
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#D4CFC3] bg-[#F7F6F2] px-4 py-2 text-xs font-semibold text-[#0B1915] hover:bg-[#ECE9E0] disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            লাইভ আপডেট
          </button>
        </div>

        {/* Two-Column Content: Left Ledger + Bar, Right 100-Slot Grid */}
        <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Financial Figures & Progress */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div>
              <div className="flex items-baseline justify-between text-sm mb-2.5">
                <span className="font-semibold text-[#354842]">
                  অংশগ্রহণ সম্পন্ন:{' '}
                  <strong className="font-mono text-base text-[#0B1915]">
                    {toBnDigits(bookedSlots)} / {toBnDigits(totalSlots)}
                  </strong>{' '}
                  পরিবার
                </span>
                <span
                  className={`font-semibold ${
                    availableSlots > 0 ? 'text-emerald-700' : 'text-rose-600'
                  }`}
                >
                  {availableSlots > 0
                    ? `${toBnDigits(availableSlots)} টি স্লট খালি`
                    : 'সকল স্লট পূর্ণ'}
                </span>
              </div>

              <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#ECE9E0] flex">
                <div
                  className="h-full bg-emerald-700 transition-all duration-500"
                  style={{ width: `${confirmedPct}%` }}
                />
                <div
                  className="h-full bg-amber-400 transition-all duration-500"
                  style={{ width: `${reservedPct}%` }}
                />
              </div>

              <div className="mt-3 flex flex-wrap gap-5 text-xs text-[#4B5E58]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-700" />
                  কনফার্মড ({toBnDigits(approvedSlots)})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-400" />
                  ২৪ ঘণ্টা লকড ({toBnDigits(activePending)})
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[#C6C1B5] bg-[#F7F6F2]" />
                  খালি ({toBnDigits(availableSlots)})
                </span>
              </div>
            </div>

            {/* Clean Ledger Rows instead of generic SaaS card boxes */}
            <dl className="divide-y divide-[#ECE9E0] rounded-2xl border border-[#ECE9E0] bg-[#FAF9F6] px-5">
              <div className="flex items-center justify-between py-3.5">
                <dt className="text-xs font-medium text-[#4B5E58]">
                  সংগৃহীত ও ভেরিফায়েড ফান্ড (Confirmed)
                </dt>
                <dd className="font-mono text-lg font-bold text-emerald-800">
                  {formatBdt(confirmedAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3.5">
                <dt className="text-xs font-medium text-[#4B5E58]">
                  যাচাইয়ের অপেক্ষায় সংরক্ষিত (Active Pending)
                </dt>
                <dd className="font-mono text-lg font-bold text-amber-700">
                  {formatBdt(reservedAmount)}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3.5">
                <dt className="text-xs font-medium text-[#4B5E58]">
                  বর্তমান রেজিস্ট্রেশন অবস্থা
                </dt>
                <dd>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${
                      isOpen
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-rose-100 text-rose-900'
                    }`}
                  >
                    {isOpen ? 'আবেদন গ্রহণ চলছে' : 'বুকিং বন্ধ / পূর্ণ'}
                  </span>
                </dd>
              </div>
            </dl>

            {!isOpen && (
              <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
                <Lock className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>
                  {summary?.registration_status === 'closed'
                    ? 'অ্যাডমিন কর্তৃক রেজিস্ট্রেশন সাময়িকভাবে বন্ধ রাখা হয়েছে।'
                    : 'সকল ১০০টি স্লট বুকড হয়ে গেছে। কোনো আবেদন ২৪ ঘণ্টায় ভেরিফাই না হলে বা বাতিল হলে স্লট পুনরায় উন্মুক্ত হবে।'}
                </span>
              </div>
            )}
          </div>

          {/* Right: 100-Family Visual Slot Matrix */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-[#ECE9E0] bg-[#FAF9F6] p-4 sm:p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs font-bold text-[#0B1915]">
                  ১০০ ফাউন্ডার স্লট বোর্ড (SSM-001 থেকে SSM-100)
                </p>
                <span className="font-mono text-[11px] font-semibold text-[#4B5E58]">
                  10 × 10 গ্রিড
                </span>
              </div>

              <div className="grid grid-cols-10 gap-1.5">
                {slots.map((s) => {
                  const cls =
                    s.state === 'approved'
                      ? 'bg-emerald-700 text-white border-emerald-800'
                      : s.state === 'pending'
                      ? 'bg-amber-300 text-amber-950 border-amber-400'
                      : 'bg-white text-[#6C7C76] border-[#DFDBD0] hover:border-emerald-600';
                  return (
                    <div
                      key={s.num}
                      title={`Slot #${s.num} (${s.state})`}
                      className={`flex h-7 items-center justify-center rounded-md border font-mono text-[10px] font-semibold transition-colors ${cls}`}
                    >
                      {String(s.num).padStart(2, '0')}
                    </div>
                  );
                })}
              </div>

              <p className="mt-3 text-[11px] text-[#4B5E58]">
                প্রতিটি ঘর একটি পরিবারের বিনিয়োগ স্লট নির্দেশ করে। অ্যাডমিন অ্যাপ্রুভালের পর স্থায়ী সিরিয়াল আইডি বরাদ্দ হয়।
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

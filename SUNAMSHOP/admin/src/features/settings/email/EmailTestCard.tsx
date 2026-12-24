import { Send } from 'lucide-react';

interface EmailTestCardProps {
  testEmail: string;
  setTestEmail: (val: string) => void;
  isPending: boolean;
  onSendTest: () => void;
}

export function EmailTestCard({
  testEmail,
  setTestEmail,
  isPending,
  onSendTest,
}: EmailTestCardProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 space-y-4 text-xs">
      <div>
        <h2 className="text-sm font-bold text-slate-900">Send Test Email</h2>
        <p className="mt-0.5 text-slate-500">
          সেটিংস ঠিকমতো কাজ করছে কিনা সাথে সাথে যাচাই করুন।
        </p>
      </div>

      <div>
        <label className="mb-1 block font-semibold text-slate-700">Recipient Email</label>
        <input
          type="email"
          value={testEmail}
          onChange={(e) => setTestEmail(e.target.value)}
          placeholder="example@gmail.com"
          className="w-full rounded-xl border border-slate-200 px-3 py-2"
        />
      </div>

      <button
        type="button"
        disabled={isPending || !testEmail}
        onClick={onSendTest}
        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        <Send className="h-4 w-4" />
        {isPending ? 'Sending...' : 'Send Test Email'}
      </button>

      <div className="rounded-xl bg-slate-50 p-3 text-[11px] text-slate-600 space-y-1">
        <div className="font-bold text-slate-800">অটো ইমেইল ট্রিগারসমূহ:</div>
        <ul className="list-disc pl-4 space-y-0.5">
          <li>Waitlist / Lead যোগ করলে (ইমেইল থাকলে)</li>
          <li>স্লট ও পেমেন্ট কনফার্ম (`Approved`) করলে</li>
          <li>স্লট রিভার্ট (`Revert to Waitlist`) করলে</li>
          <li>নতুন কাস্টমার অ্যাকাউন্ট তৈরি হলে</li>
          <li>ফাইনাল সেল ও অনলাইন অর্ডার অ্যাপ্রুভ / পেমেন্টে</li>
        </ul>
      </div>
    </div>
  );
}

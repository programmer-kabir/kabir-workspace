import { Receipt } from 'lucide-react';

export function PaymentHistoryPage() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-3">
      <div className="flex items-center gap-2">
        <Receipt className="w-5 h-5 text-sky-700" />
        <h1 className="text-lg font-bold text-slate-800">
          Payment History (Software Bill History)
        </h1>
      </div>
      <p className="text-xs text-slate-500">Your Payment History</p>
      <div className="p-6 rounded-lg bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
        No payment history found.
      </div>
    </div>
  );
}

import { CreditCard } from 'lucide-react';

export function SubscriptionPage() {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-3">
      <div className="flex items-center gap-2">
        <CreditCard className="w-5 h-5 text-blue-600" />
        <h1 className="text-lg font-bold text-slate-800">Package Subscription</h1>
      </div>
      <p className="text-xs text-slate-500">Superadmin | Package Subscription</p>
      <div className="p-6 rounded-lg bg-slate-50 border border-slate-200 text-center text-xs text-slate-500">
        কোনো সক্রিয় সাবস্ক্রিপশন প্যাকেজ তথ্য পাওয়া যায়নি।
      </div>
    </div>
  );
}

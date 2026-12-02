import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CreditCard, Landmark, Store, Users, X } from 'lucide-react';

export default function QuickEntrySheet({ open, onClose, onNavigate, onOpenTxModal }) {
  if (!open) return null;

  const actions = [
    {
      title: 'খরচ (Expense)',
      desc: 'নগদ, বিকাশ বা কার্ড খরচ',
      icon: ArrowUpRight,
      color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/15',
      txMode: 'expense',
    },
    {
      title: 'আয় (Income)',
      desc: 'বেতন, ব্যবসা বা USD আয়',
      icon: ArrowDownLeft,
      color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/15',
      txMode: 'income',
    },
    {
      title: 'ওয়ালেট ট্রান্সফার',
      desc: 'ক্যাশ ↔ বিকাশ / ব্যাংক (ফি-সহ)',
      icon: ArrowLeftRight,
      color: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-500/15',
      txMode: 'transfer',
    },
    {
      title: 'স্প্লিট / শেয়ার বিল',
      desc: 'বন্ধুদের খরচ ভাগ ও অটো পাওনা',
      icon: Users,
      color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-500/15',
      txMode: 'split',
    },
    {
      title: 'কার্ড বিল পরিশোধ',
      desc: 'ক্রেডিট কার্ডের বকেয়া পরিশোধ',
      icon: CreditCard,
      color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-500/15',
      txMode: 'card_bill_pay',
    },
    {
      title: 'লোন ও দোকান বাকি',
      desc: 'ধার দেওয়া/আনা ও দোকানে বাকি',
      icon: Store,
      color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/15',
      tab: 'loans',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 p-5 pb-7 shadow-elevated space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold">নতুন এন্ট্রি</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">আপনি কী যোগ করতে চান তা বেছে নিন</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {actions.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={() => {
                  onClose();
                  if (item.txMode) {
                    onOpenTxModal(item.txMode);
                  } else if (item.tab) {
                    onNavigate(item.tab);
                  }
                }}
                className="text-left rounded-2xl bg-slate-50 dark:bg-[#0B0F14] hover:bg-slate-100 dark:hover:bg-slate-800/80 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5 transition active:scale-[0.98]"
              >
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${item.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold">{item.title}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">{item.desc}</div>
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onNavigate('vaults');
          }}
          className="w-full h-11 rounded-xl bg-slate-100 dark:bg-[#0B0F14] hover:bg-slate-200/70 dark:hover:bg-slate-800 border border-slate-200/80 dark:border-slate-800 text-xs font-semibold flex items-center justify-center gap-2 text-slate-600 dark:text-slate-300 transition"
        >
          <Landmark className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          EMI কিস্তি, বিল, সঞ্চয় ও জামানত ভল্ট
        </button>
      </div>
    </div>
  );
}

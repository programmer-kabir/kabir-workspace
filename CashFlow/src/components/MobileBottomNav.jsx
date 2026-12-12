import React from 'react';
import { useCashFlow } from '../context/CashFlowContext';
import {
  LayoutDashboard,
  Wallet,
  Plus,
  Receipt,
  LayoutGrid
} from 'lucide-react';

const MobileBottomNav = ({ onOpenQuickEntry, onOpenMenu }) => {
  const { activeTab, setActiveTab } = useCashFlow();

  const handleNav = (tab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isMoreActive = ![
    'dashboard',
    'wallets',
    'transactions'
  ].includes(activeTab);

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/90 dark:bg-[#090e1a]/92 backdrop-blur-2xl border-t border-slate-200/80 dark:border-white/[0.08] shadow-[0_-8px_30px_rgba(0,0,0,0.12)] pb-safe"
    >
      <div className="grid grid-cols-5 items-center h-16 px-2 max-w-lg mx-auto relative">
        {/* Home / Dashboard */}
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all cursor-pointer ${
            activeTab === 'dashboard'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div className={`p-1.5 rounded-xl transition-all ${activeTab === 'dashboard' ? 'bg-emerald-500/15' : ''}`}>
            <LayoutDashboard className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold tracking-tight">হোম</span>
        </button>

        {/* Wallets & Banks */}
        <button
          type="button"
          onClick={() => handleNav('wallets')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all cursor-pointer ${
            activeTab === 'wallets'
              ? 'text-sky-600 dark:text-sky-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div className={`p-1.5 rounded-xl transition-all ${activeTab === 'wallets' ? 'bg-sky-500/15' : ''}`}>
            <Wallet className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold tracking-tight">ওয়ালেট</span>
        </button>

        {/* Center Floating Quick Entry Action */}
        <div className="flex flex-col items-center justify-center -mt-6">
          <button
            type="button"
            onClick={() => onOpenQuickEntry('cash_out')}
            aria-label="Quick Entry"
            className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-emerald-600 via-emerald-500 to-teal-400 text-white shadow-xl shadow-emerald-600/35 ring-4 ring-white dark:ring-[#090e1a] flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
          >
            <Plus className="w-7 h-7 stroke-[2.8]" />
          </button>
          <span className="text-[9px] font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5">
            এন্ট্রি
          </span>
        </div>

        {/* All Transactions */}
        <button
          type="button"
          onClick={() => handleNav('transactions')}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all cursor-pointer ${
            activeTab === 'transactions'
              ? 'text-emerald-600 dark:text-emerald-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div className={`p-1.5 rounded-xl transition-all ${activeTab === 'transactions' ? 'bg-emerald-500/15' : ''}`}>
            <Receipt className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold tracking-tight">হিস্ট্রি</span>
        </button>

        {/* More / Drawer Menu */}
        <button
          type="button"
          onClick={onOpenMenu}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-2xl transition-all cursor-pointer ${
            isMoreActive
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <div className={`p-1.5 rounded-xl transition-all ${isMoreActive ? 'bg-indigo-500/15' : ''}`}>
            <LayoutGrid className="w-5 h-5" />
          </div>
          <span className="text-[10px] font-bold tracking-tight">মেনু</span>
        </button>
      </div>
    </nav>
  );
};

export default MobileBottomNav;

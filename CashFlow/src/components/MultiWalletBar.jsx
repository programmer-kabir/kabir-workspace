import React, { useState } from 'react';
import { useCashFlow } from '../context/CashFlowContext';
import { ArrowRightLeft, Wallet, SlidersHorizontal, Plus } from 'lucide-react';
import AnimatedNumber from './AnimatedNumber';
import WalletIcon from './WalletIcon';
import TransferWalletModal from './modals/TransferWalletModal';
import WalletModal from './modals/WalletModal';

const MultiWalletBar = () => {
  const { wallets, stats, setActiveTab, setFocusedWalletId } = useCashFlow();
  const [transferOpen, setTransferOpen] = useState(false);
  const [walletModalOpen, setWalletModalOpen] = useState(false);

  const handleOpenWalletHistory = (walletId) => {
    setFocusedWalletId(walletId);
    setActiveTab('wallets');
  };

  return (
    <>
      <div className="card-3d bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] rounded-3xl p-5 sm:p-6 shadow-sm dark:shadow-xl transition-all">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Wallet className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white tracking-tight">
                মাল্টি-ওয়ালেট ও ব্যাংক ব্যালেন্স
              </h3>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                যেকোনো কার্ডে ক্লিক করে সেই ব্যাংক/ওয়ালেটের বিস্তারিত হিস্ট্রি দেখুন
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-2">
            <button
              onClick={() => setWalletModalOpen(true)}
              className="flex items-center justify-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[11px] sm:text-xs font-bold transition-all cursor-pointer hover:-translate-y-0.5"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">নতুন ওয়ালেট</span>
            </button>

            <button
              onClick={() => handleOpenWalletHistory('all')}
              className="flex items-center justify-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.05] hover:bg-indigo-500/10 hover:text-indigo-600 dark:hover:text-indigo-300 border border-slate-200/80 dark:border-white/[0.08] text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 transition-all cursor-pointer hover:-translate-y-0.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ম্যানেজ</span>
            </button>

            <button
              onClick={() => setTransferOpen(true)}
              className="flex items-center justify-center gap-1 px-2.5 sm:px-4 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.05] hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400 border border-slate-200/80 dark:border-white/[0.08] text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 transition-all cursor-pointer shadow-2xs hover:-translate-y-0.5"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">ট্রান্সফার</span>
            </button>
          </div>
        </div>

        {/* Dynamic Wallet Cards Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {wallets.map((w) => {
            const balance = stats?.walletBalances?.[w.id] ?? 0;
            const accent = w.color || '#10b981';

            return (
              <div
                key={w.id}
                onClick={() => handleOpenWalletHistory(w.id)}
                className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.16] transition-all duration-300 card-interactive group cursor-pointer"
                style={{ boxShadow: `0 6px 20px -12px ${accent}55` }}
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="min-w-0">
                    <span className="text-[11px] sm:text-xs font-bold text-slate-700 dark:text-slate-200 block truncate">
                      {w.name}
                    </span>
                    {w.accountNumber && (
                      <span className="text-[10px] font-mono text-slate-400 block truncate">
                        {w.accountNumber}
                      </span>
                    )}
                  </div>
                  <div
                    className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shadow-2xs group-hover:scale-110 transition-transform shrink-0"
                    style={{ backgroundColor: `${accent}18`, color: accent }}
                  >
                    <WalletIcon iconName={w.icon} className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                  </div>
                </div>

                <div className="mt-1">
                  <div className="flex items-baseline gap-0.5">
                    <span className="font-mono text-xs sm:text-sm font-bold text-slate-400">৳</span>
                    <span className="font-mono text-base sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                      <AnimatedNumber value={balance} />
                    </span>
                  </div>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: accent }}>
                      {w.badge}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full opacity-70 group-hover:opacity-100 group-hover:animate-ping"
                      style={{ backgroundColor: accent }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <TransferWalletModal
        isOpen={transferOpen}
        onClose={() => setTransferOpen(false)}
      />

      <WalletModal
        isOpen={walletModalOpen}
        onClose={() => setWalletModalOpen(false)}
      />
    </>
  );
};

export default MultiWalletBar;

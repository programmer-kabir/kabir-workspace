import React, { useState, useMemo } from 'react';
import { useCashFlow } from '../context/CashFlowContext';
import {
  Wallet,
  Plus,
  ArrowRightLeft,
  ArrowDownLeft,
  ArrowUpRight,
  Pencil,
  Trash2,
  History,
  Building2,
  Banknote,
  Smartphone,
  ArrowRight,
  Search
} from 'lucide-react';
import AnimatedNumber from '../components/AnimatedNumber';
import WalletIcon from '../components/WalletIcon';
import StylishSelect from '../components/StylishSelect';
import WalletModal from '../components/modals/WalletModal';
import TransferWalletModal from '../components/modals/TransferWalletModal';

const TYPE_LABEL = {
  cash: 'হাত ক্যাশ',
  mfs: 'মোবাইল ব্যাংকিং',
  bank: 'ব্যাংক একাউন্ট',
  savings: 'সেভিংস / কার্ড'
};

const WalletManagerPage = () => {
  const {
    wallets,
    stats,
    transactions,
    deleteWallet,
    focusedWalletId,
    setFocusedWalletId
  } = useCashFlow();

  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [editingWallet, setEditingWallet] = useState(null);
  const [transferConfig, setTransferConfig] = useState(null); // { from, to }
  const [movementFilter, setMovementFilter] = useState('all'); // 'all' | 'transfer' | 'cash_in' | 'cash_out'
  const [searchTerm, setSearchTerm] = useState('');

  const selectedWalletId = focusedWalletId || 'all';

  // Aggregate balances by type (Cash, MFS, Bank/Savings)
  const summaryByType = useMemo(() => {
    let handCash = 0;
    let mfsTotal = 0;
    let bankTotal = 0;

    wallets.forEach((w) => {
      const bal = Number(stats?.walletBalances?.[w.id]) || 0;
      if (w.type === 'cash') handCash += bal;
      else if (w.type === 'mfs') mfsTotal += bal;
      else bankTotal += bal;
    });

    return { handCash, mfsTotal, bankTotal };
  }, [wallets, stats?.walletBalances]);

  const walletLookup = useMemo(() => {
    const map = {};
    wallets.forEach((w) => {
      map[w.id] = w;
    });
    return map;
  }, [wallets]);

  // Filter wallet ledger (transactions + transfers)
  const filteredMovements = useMemo(() => {
    return transactions.filter((tx) => {
      const isTransfer = tx.subType === 'wallet_transfer';

      if (selectedWalletId !== 'all') {
        if (isTransfer) {
          if (tx.fromWallet !== selectedWalletId && tx.toWallet !== selectedWalletId) return false;
        } else {
          if ((tx.wallet || 'cash') !== selectedWalletId) return false;
        }
      }

      if (movementFilter === 'transfer' && !isTransfer) return false;
      if (movementFilter === 'cash_in' && (isTransfer || tx.type !== 'cash_in')) return false;
      if (movementFilter === 'cash_out' && (isTransfer || tx.type !== 'cash_out')) return false;

      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const fromName = (tx.fromWalletName || walletLookup[tx.fromWallet]?.name || tx.fromWallet || '').toLowerCase();
        const toName = (tx.toWalletName || walletLookup[tx.toWallet]?.name || tx.toWallet || '').toLowerCase();
        const wName = (walletLookup[tx.wallet || 'cash']?.name || tx.wallet || '').toLowerCase();
        const hay = `${tx.category || ''} ${tx.note || ''} ${tx.personName || ''} ${tx.amount || ''} ${fromName} ${toName} ${wName}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }

      return true;
    });
  }, [transactions, selectedWalletId, movementFilter, searchTerm, walletLookup]);

  const firstBank = wallets.find((w) => w.type === 'bank') || wallets[1] || wallets[0];

  const handleOpenBankWithdraw = () => {
    setTransferConfig({
      from: firstBank?.id || 'bank',
      to: 'cash'
    });
  };

  const handleDeleteWallet = (w) => {
    if (w.id === 'cash') return;
    if (window.confirm(`"${w.name}" ওয়ালেটটি মুছে ফেলতে চান? (পুরোনো ট্রানজ্যাকশন হিস্ট্রি থাকবে)`)) {
      deleteWallet(w.id);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-600/25 shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold font-heading text-slate-900 dark:text-white tracking-tight">
              Wallet & Bank Manager
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              কোন ব্যাংকে বা ওয়ালেটে কত টাকা আছে, কখন কোথা থেকে টাকা এলো ও গেলো—সব একসাথে নিয়ন্ত্রণ করুন
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleOpenBankWithdraw}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 border border-sky-500/30 text-xs sm:text-sm font-bold transition-all cursor-pointer hover:-translate-y-0.5"
          >
            <Banknote className="w-4 h-4" />
            <span>ব্যাংক ➔ হাত ক্যাশ</span>
          </button>

          <button
            onClick={() => setTransferConfig({ from: 'cash', to: firstBank?.id || 'bkash' })}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-white dark:bg-white/[0.05] hover:bg-slate-50 dark:hover:bg-white/[0.09] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/[0.08] text-xs sm:text-sm font-bold transition-all cursor-pointer hover:-translate-y-0.5 shadow-2xs"
          >
            <ArrowRightLeft className="w-4 h-4 text-emerald-500" />
            <span>ওয়ালেট ট্রান্সফার</span>
          </button>

          <button
            onClick={() => {
              setEditingWallet(null);
              setWalletModalOpen(true);
            }}
            className="btn-shimmer flex items-center gap-1.5 px-4.5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 transition-all cursor-pointer hover:-translate-y-0.5"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>নতুন ব্যাংক / ওয়ালেট</span>
          </button>
        </div>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-emerald-500/10 via-white to-white dark:from-emerald-500/10 dark:via-[#0d1424] dark:to-[#0d1424] border border-emerald-200/80 dark:border-emerald-500/25 shadow-xs card-interactive">
          <p className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5" /> মোট ব্যালেন্স (সব মিলিয়ে)
          </p>
          <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white mt-1.5 tracking-tight">
            <AnimatedNumber value={stats.netCashInHand} prefix="৳" />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">{wallets.length} টি সক্রিয় একাউন্ট</p>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] shadow-xs card-interactive">
          <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
            <Banknote className="w-3.5 h-3.5" /> হাত ক্যাশ (Hand Cash)
          </p>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1.5 tracking-tight">
            <AnimatedNumber value={summaryByType.handCash} prefix="৳" />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">নগদ টাকা পকেটে/ড্রয়ারে</p>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] shadow-xs card-interactive">
          <p className="text-[11px] font-bold text-pink-600 dark:text-pink-400 uppercase tracking-wider flex items-center gap-1.5">
            <Smartphone className="w-3.5 h-3.5" /> মোবাইল ব্যাংকিং
          </p>
          <div className="text-2xl sm:text-3xl font-black text-pink-600 dark:text-pink-400 mt-1.5 tracking-tight">
            <AnimatedNumber value={summaryByType.mfsTotal} prefix="৳" />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">bKash, Nagad, Rocket ইত্যাদি</p>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] shadow-xs card-interactive">
          <p className="text-[11px] font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" /> ব্যাংক ও সেভিংস
          </p>
          <div className="text-2xl sm:text-3xl font-black text-sky-600 dark:text-sky-400 mt-1.5 tracking-tight">
            <AnimatedNumber value={summaryByType.bankTotal} prefix="৳" />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">সকল ব্যাংক একাউন্টের মোট</p>
        </div>
      </div>

      {/* All Wallets & Bank Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {wallets.map((w) => {
          const bal = Number(stats?.walletBalances?.[w.id]) || 0;
          const wStat = stats?.walletStats?.[w.id] || {
            initial: 0,
            totalIn: 0,
            totalOut: 0,
            transferIn: 0,
            transferOut: 0,
            txCount: 0
          };
          const combinedIn = wStat.totalIn + wStat.transferIn;
          const combinedOut = wStat.totalOut + wStat.transferOut;
          const isFocused = selectedWalletId === w.id;

          return (
            <div
              key={w.id}
              className={`p-5 rounded-3xl bg-white dark:bg-[#0d1424] border transition-all duration-200 shadow-sm dark:shadow-xl flex flex-col justify-between space-y-4 ${
                isFocused
                  ? 'border-emerald-500 ring-2 ring-emerald-500/20'
                  : 'border-slate-200/80 dark:border-white/[0.07] hover:border-slate-300 dark:hover:border-white/[0.14]'
              }`}
            >
              <div>
                {/* Card Top */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs"
                      style={{ backgroundColor: `${w.color}20`, color: w.color }}
                    >
                      <WalletIcon iconName={w.icon} className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-base text-slate-900 dark:text-white">{w.name}</h3>
                        <span
                          className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                          style={{ backgroundColor: `${w.color}18`, color: w.color }}
                        >
                          {w.badge || TYPE_LABEL[w.type]}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {TYPE_LABEL[w.type] || 'ওয়ালেট'}
                        {w.accountNumber ? ` • ${w.accountNumber}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => {
                        setEditingWallet(w);
                        setWalletModalOpen(true);
                      }}
                      title="নাম বা ব্যালেন্স পরিবর্তন করুন"
                      className="p-1.5 rounded-xl text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    {w.id !== 'cash' && (
                      <button
                        onClick={() => handleDeleteWallet(w)}
                        title="ওয়ালেট মুছুন"
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Balance */}
                <div className="mt-4 p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.05]">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
                      বর্তমান ব্যালেন্স
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      শুরু: ৳{wStat.initial.toLocaleString()}
                    </span>
                  </div>
                  <div className={`text-2xl font-black font-mono mt-1 ${
                    bal >= 0 ? 'text-slate-900 dark:text-white' : 'text-rose-500'
                  }`}>
                    <AnimatedNumber value={bal} prefix="৳" />
                  </div>

                  {/* Inflow / Outflow Breakdown */}
                  <div className="grid grid-cols-2 gap-2 mt-3 pt-2.5 border-t border-slate-200/60 dark:border-white/[0.05] text-xs">
                    <div>
                      <span className="text-[10px] text-slate-400 block">মোট এসেছে (+ In)</span>
                      <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                        +৳{combinedIn.toLocaleString()}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">মোট গেছে (- Out)</span>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                        -৳{combinedOut.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Card Action Buttons */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => setFocusedWalletId(isFocused ? 'all' : w.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                    isFocused
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-white/[0.05] hover:bg-slate-200/80 dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>{isFocused ? 'সব দেখুন' : 'হিস্ট্রি'}</span>
                </button>

                <button
                  onClick={() =>
                    setTransferConfig({
                      from: w.id,
                      to: w.id === 'cash' ? (firstBank?.id || 'bkash') : 'cash'
                    })
                  }
                  className="py-2 px-2 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                >
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  <span>{w.type === 'bank' ? 'তুলুন/পাঠান' : 'ট্রান্সফার'}</span>
                </button>

                <button
                  onClick={() => {
                    setEditingWallet(w);
                    setWalletModalOpen(true);
                  }}
                  className="py-2 px-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>ব্যালেন্স</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Wallet Movement & Transfer History Ledger */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] shadow-sm dark:shadow-xl space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <History className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-base sm:text-lg text-slate-900 dark:text-white">
                কোন ব্যাংক/ওয়ালেটে কখন কী লেনদেন হয়েছে (Wallet History)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ব্যাংক থেকে হাত ক্যাশে তোলা, জমা দেওয়া ও প্রতিটা ওয়ালেটের বিস্তারিত হিসাব
              </p>
            </div>
          </div>

          <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 self-start md:self-auto">
            {filteredMovements.length} টি এন্ট্রি
          </span>
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4">
            <StylishSelect
              compact
              accentColor="emerald"
              value={selectedWalletId}
              onChange={(val) => setFocusedWalletId(val)}
              options={[
                { value: 'all', label: 'সব ব্যাংক ও ওয়ালেট (All)', icon: 'Wallet', color: '#10b981' },
                ...wallets.map((w) => ({
                  value: w.id,
                  label: w.name,
                  sublabel: `ব্যালেন্স: ৳${(Number(stats?.walletBalances?.[w.id]) || 0).toLocaleString()}`,
                  icon: w.icon,
                  color: w.color
                }))
              ]}
            />
          </div>

          <div className="md:col-span-4 relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
            <input
              type="text"
              placeholder="ব্যাংক, নোট বা টাকার পরিমাণ খুঁজুন..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] overflow-x-auto">
            {[
              { id: 'all', label: 'সব' },
              { id: 'transfer', label: 'ট্রান্সফার' },
              { id: 'cash_in', label: '+ আয়' },
              { id: 'cash_out', label: '- খরচ' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setMovementFilter(tab.id)}
                className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                  movementFilter === tab.id
                    ? 'bg-white dark:bg-white/10 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* History List */}
        {filteredMovements.length === 0 ? (
          <div className="p-10 text-center border-2 border-dashed border-slate-200 dark:border-white/[0.07] rounded-2xl">
            <Wallet className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-60" />
            <p className="text-sm font-bold text-slate-700 dark:text-slate-300">কোনো লেনদেন পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400 mt-0.5">
              নতুন আয়/খরচ এন্ট্রি দিন অথবা ব্যাংক থেকে হাত ক্যাশে টাকা ট্রান্সফার করুন।
            </p>
          </div>
        ) : (
          <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
            {filteredMovements.map((tx) => {
              const isTransfer = tx.subType === 'wallet_transfer';
              const isIn = tx.type === 'cash_in';
              const dateObj = new Date(tx.date || tx.createdAt || Date.now());
              const dateStr = dateObj.toLocaleDateString('bn-BD', {
                day: 'numeric',
                month: 'short',
                year: 'numeric'
              });
              const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

              const fromW = walletLookup[tx.fromWallet];
              const toW = walletLookup[tx.toWallet];
              const txW = walletLookup[tx.wallet || 'cash'];

              const isIncomingTransferForSelected =
                isTransfer && selectedWalletId !== 'all' && tx.toWallet === selectedWalletId;
              const isOutgoingTransferForSelected =
                isTransfer && selectedWalletId !== 'all' && tx.fromWallet === selectedWalletId;

              return (
                <div
                  key={tx.id}
                  className="p-3.5 sm:p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-start sm:items-center gap-3">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        isTransfer
                          ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                          : isIn
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {isTransfer ? (
                        <ArrowRightLeft className="w-5 h-5" />
                      ) : isIn ? (
                        <ArrowDownLeft className="w-5 h-5" />
                      ) : (
                        <ArrowUpRight className="w-5 h-5" />
                      )}
                    </div>

                    <div>
                      {isTransfer ? (
                        <div className="flex items-center gap-1.5 flex-wrap text-xs sm:text-sm font-bold">
                          <span
                            className="px-2 py-0.5 rounded-lg"
                            style={{
                              backgroundColor: `${fromW?.color || '#0284c7'}18`,
                              color: fromW?.color || '#0284c7'
                            }}
                          >
                            {fromW?.name || tx.fromWalletName || tx.fromWallet}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                          <span
                            className="px-2 py-0.5 rounded-lg"
                            style={{
                              backgroundColor: `${toW?.color || '#10b981'}18`,
                              color: toW?.color || '#10b981'
                            }}
                          >
                            {toW?.name || tx.toWalletName || tx.toWallet}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-slate-900 dark:text-white">
                            {tx.category || (isIn ? 'Cash In' : 'Cash Out')}
                          </span>
                          <span
                            className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                            style={{
                              backgroundColor: `${txW?.color || '#10b981'}18`,
                              color: txW?.color || '#10b981'
                            }}
                          >
                            {txW?.badge || txW?.name || (tx.wallet || 'CASH').toUpperCase()}
                          </span>
                        </div>
                      )}

                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {dateStr} • {timeStr}
                        {tx.personName ? ` • ${tx.personName}` : ''}
                        {tx.note ? ` — ${tx.note}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    {isTransfer ? (
                      <>
                        <span
                          className={`font-mono font-extrabold text-sm sm:text-base ${
                            isIncomingTransferForSelected
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : isOutgoingTransferForSelected
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-sky-600 dark:text-sky-400'
                          }`}
                        >
                          {isIncomingTransferForSelected ? '+' : isOutgoingTransferForSelected ? '-' : ''}৳
                          {Number(tx.amount).toLocaleString()}
                        </span>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-sky-500">
                          {isIncomingTransferForSelected
                            ? 'জমা হয়েছে'
                            : isOutgoingTransferForSelected
                            ? 'স্থানান্তরিত'
                            : 'Transfer'}
                        </p>
                      </>
                    ) : (
                      <>
                        <span
                          className={`font-mono font-extrabold text-sm sm:text-base ${
                            isIn ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {isIn ? '+' : '-'}৳{Number(tx.amount).toLocaleString()}
                        </span>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          {isIn ? 'Cash In' : 'Cash Out'}
                        </p>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Wallet Modal */}
      <WalletModal
        isOpen={walletModalOpen}
        onClose={() => {
          setWalletModalOpen(false);
          setEditingWallet(null);
        }}
        editingWallet={editingWallet}
      />

      {/* Transfer Wallet Modal */}
      <TransferWalletModal
        isOpen={!!transferConfig}
        onClose={() => setTransferConfig(null)}
        defaultFromWallet={transferConfig?.from}
        defaultToWallet={transferConfig?.to}
      />
    </div>
  );
};

export default WalletManagerPage;

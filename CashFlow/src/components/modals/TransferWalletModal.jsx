import React, { useState, useEffect } from 'react';
import { useCashFlow } from '../../context/CashFlowContext';
import { X, ArrowRightLeft, Check, Calendar } from 'lucide-react';
import StylishSelect from '../StylishSelect';
import MathAmountInput from '../MathAmountInput';

const TransferWalletModal = ({
  isOpen,
  onClose,
  defaultFromWallet,
  defaultToWallet
}) => {
  const { transferWallet, stats, wallets } = useCashFlow();

  const fallbackBank = wallets.find((w) => w.type === 'bank')?.id || wallets[1]?.id || 'cash';
  const fallbackMfs = wallets.find((w) => w.type === 'mfs')?.id || fallbackBank;

  const [fromWallet, setFromWallet] = useState(defaultFromWallet || 'cash');
  const [toWallet, setToWallet] = useState(defaultToWallet || fallbackBank);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const nextFrom = defaultFromWallet || 'cash';
      let nextTo = defaultToWallet || (nextFrom === 'cash' ? fallbackBank : 'cash');
      if (nextTo === nextFrom && wallets.length > 1) {
        nextTo = wallets.find((w) => w.id !== nextFrom)?.id || nextFrom;
      }
      setFromWallet(nextFrom);
      setToWallet(nextTo);
      setDate(new Date().toISOString().split('T')[0]);
    }
  }, [isOpen, defaultFromWallet, defaultToWallet, fallbackBank, wallets]);

  if (!isOpen) return null;

  const applyPreset = (fromId, toId, presetNote) => {
    setFromWallet(fromId);
    setToWallet(toId);
    setNote(presetNote);
  };

  const handleSwapWallets = () => {
    setFromWallet(toWallet);
    setToWallet(fromWallet);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const numAmt = Number(amount);
    if (!numAmt || numAmt <= 0) return;

    if (fromWallet === toWallet) {
      alert('অনুগ্রহ করে দুটি ভিন্ন ওয়ালেট নির্বাচন করুন।');
      return;
    }

    const fromObj = wallets.find((w) => w.id === fromWallet);
    const toObj = wallets.find((w) => w.id === toWallet);
    const fromLabel = fromObj?.badge || fromObj?.name || fromWallet;
    const toLabel = toObj?.badge || toObj?.name || toWallet;

    const available = stats?.walletBalances?.[fromWallet] || 0;
    if (numAmt > available) {
      if (
        !window.confirm(
          `${fromObj?.name || fromLabel}-এ বর্তমান ব্যালেন্স ৳${available.toLocaleString()}। আপনি কি তবুও ট্রান্সফার সম্পন্ন করতে চান?`
        )
      ) {
        return;
      }
    }

    setIsSubmitting(true);
    try {
      await transferWallet({
        fromWallet,
        toWallet,
        amount: numAmt,
        note: note.trim() || `${fromLabel} থেকে ${toLabel} ট্রান্সফার`,
        date: new Date(date).toISOString()
      });
      onClose();
      setAmount('');
      setNote('');
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn">
      <div
        className="w-full max-w-xl bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-white/[0.09] rounded-t-3xl sm:rounded-3xl p-5 sm:p-8 shadow-2xl relative overflow-y-auto max-h-[92dvh] pb-safe card-3d animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top ambient lights */}
        <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
          <div className="absolute -top-16 -right-16 w-36 h-36 bg-emerald-500/10 rounded-full blur-2xl" />
          <div className="absolute -top-16 -left-16 w-36 h-36 bg-pink-500/10 rounded-full blur-2xl" />
        </div>

        {/* Modal Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-white/[0.06] relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-md shadow-emerald-500/20">
              <ArrowRightLeft className="w-5 h-5 stroke-[2.5]" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-lg text-slate-900 dark:text-white">
                ওয়ালেট ও ব্যাংক ট্রান্সফার
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                ব্যাংক থেকে টাকা তোলা, জমা বা এক ওয়ালেট থেকে অন্য ওয়ালেটে নেওয়া
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Quick 1-Click Transfer Presets */}
        <div className="mt-4 flex flex-wrap gap-1.5 relative z-10">
          <button
            type="button"
            onClick={() => applyPreset(fallbackBank, 'cash', 'ব্যাংক থেকে নগদ উত্তোলন')}
            className="px-2.5 py-1 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 border border-sky-500/20 text-[11px] font-bold transition-all cursor-pointer"
          >
            ব্যাংক ➔ হাত ক্যাশ
          </button>
          <button
            type="button"
            onClick={() => applyPreset('cash', fallbackBank, 'হাত ক্যাশ থেকে ব্যাংকে জমা')}
            className="px-2.5 py-1 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 text-[11px] font-bold transition-all cursor-pointer"
          >
            হাত ক্যাশ ➔ ব্যাংক
          </button>
          {fallbackMfs !== fallbackBank && (
            <button
              type="button"
              onClick={() => applyPreset(fallbackMfs, 'cash', 'মোবাইল ব্যাংকিং থেকে ক্যাশ আউট')}
              className="px-2.5 py-1 rounded-xl bg-pink-500/10 hover:bg-pink-500/20 text-pink-700 dark:text-pink-300 border border-pink-500/20 text-[11px] font-bold transition-all cursor-pointer"
            >
              মোবাইল ➔ হাত ক্যাশ
            </button>
          )}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-4 relative z-10">
          {/* From -> To Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-end gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.05]">
            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  কোথা থেকে (From)
                </label>
                <span className="text-[10px] font-mono font-bold text-rose-600 dark:text-rose-400">
                  ৳{(stats?.walletBalances?.[fromWallet] || 0).toLocaleString()}
                </span>
              </div>
              <StylishSelect
                accentColor="rose"
                value={fromWallet}
                onChange={(val) => {
                  setFromWallet(val);
                  if (val === toWallet && wallets.length > 1) {
                    const alt = wallets.find((w) => w.id !== val);
                    if (alt) setToWallet(alt.id);
                  }
                }}
                options={wallets.map((w) => ({
                  value: w.id,
                  label: w.name,
                  sublabel: `ব্যালেন্স: ৳${(stats?.walletBalances?.[w.id] || 0).toLocaleString()}`,
                  icon: w.icon,
                  color: w.color
                }))}
              />
            </div>

            <button
              type="button"
              onClick={handleSwapWallets}
              title="অদলবদল করুন (Swap)"
              className="mx-auto sm:mb-1 w-9 h-9 rounded-xl bg-white dark:bg-white/[0.06] hover:bg-emerald-500/15 border border-slate-200 dark:border-white/[0.1] text-slate-500 hover:text-emerald-600 dark:text-slate-300 dark:hover:text-emerald-400 flex items-center justify-center transition-all cursor-pointer shrink-0 shadow-2xs active:scale-95"
            >
              <ArrowRightLeft className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                  কোথায় জমা (To)
                </label>
                <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400">
                  ৳{(stats?.walletBalances?.[toWallet] || 0).toLocaleString()}
                </span>
              </div>
              <StylishSelect
                accentColor="emerald"
                value={toWallet}
                onChange={(val) => setToWallet(val)}
                options={wallets.map((w) => ({
                  value: w.id,
                  label: w.name,
                  sublabel: `ব্যালেন্স: ৳${(stats?.walletBalances?.[w.id] || 0).toLocaleString()}`,
                  icon: w.icon,
                  color: w.color,
                  disabled: w.id === fromWallet
                }))}
              />
            </div>
          </div>

          {/* Amount input */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
              ট্রান্সফারের পরিমাণ (টাকা) *
            </label>
            <MathAmountInput
              value={amount}
              onChange={(val) => setAmount(val)}
              placeholder="0"
              autoFocus
              required
              accentColor="emerald"
            />
          </div>

          {/* Date & Note */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                তারিখ (Date)
              </label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                সংক্ষিপ্ত নোট (ঐচ্ছিক)
              </label>
              <input
                type="text"
                placeholder="যেমন: ব্যাংক থেকে টাকা উত্তোলন"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-white dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Submit button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || !amount}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-sm shadow-lg shadow-emerald-600/25 hover:shadow-emerald-600/35 transition-all hover:-translate-y-0.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 btn-shimmer btn-3d"
            >
              <Check className="w-4 h-4 stroke-[3]" />
              <span>ট্রান্সফার সম্পন্ন করুন</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default TransferWalletModal;

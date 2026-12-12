import React, { useState, useEffect } from 'react';
import { useCashFlow } from '../../context/CashFlowContext';
import { X, Wallet, Check, Building2, Smartphone, Banknote, PiggyBank } from 'lucide-react';
import MathAmountInput from '../MathAmountInput';
import WalletIcon, { WALLET_ICON_OPTIONS } from '../WalletIcon';

const WALLET_TYPES = [
  { id: 'bank', label: 'ব্যাংক একাউন্ট', icon: 'Building2', defaultColor: '#0284c7' },
  { id: 'mfs', label: 'মোবাইল ব্যাংকিং', icon: 'Smartphone', defaultColor: '#e2136e' },
  { id: 'cash', label: 'হাত ক্যাশ', icon: 'Banknote', defaultColor: '#10b981' },
  { id: 'savings', label: 'সেভিংস / কার্ড', icon: 'PiggyBank', defaultColor: '#6366f1' }
];

const COLOR_PRESETS = [
  '#10b981', '#0284c7', '#e2136e', '#f97316', '#6366f1', '#8b5cf6', '#059669', '#dc2626'
];

const WalletModal = ({ isOpen, onClose, editingWallet = null }) => {
  const { addWallet, updateWallet, stats } = useCashFlow();

  const isEditing = !!editingWallet;
  const currentLiveBalance = isEditing ? (Number(stats?.walletBalances?.[editingWallet.id]) || 0) : 0;

  const [name, setName] = useState('');
  const [badge, setBadge] = useState('');
  const [type, setType] = useState('bank');
  const [icon, setIcon] = useState('Building2');
  const [color, setColor] = useState('#0284c7');
  const [accountNumber, setAccountNumber] = useState('');
  const [balanceInput, setBalanceInput] = useState('');

  useEffect(() => {
    if (isOpen) {
      if (editingWallet) {
        setName(editingWallet.name || '');
        setBadge(editingWallet.badge || '');
        setType(editingWallet.type || 'bank');
        setIcon(editingWallet.icon || 'Building2');
        setColor(editingWallet.color || '#0284c7');
        setAccountNumber(editingWallet.accountNumber || '');
        setBalanceInput((Number(stats?.walletBalances?.[editingWallet.id]) || 0).toString());
      } else {
        setName('');
        setBadge('');
        setType('bank');
        setIcon('Building2');
        setColor('#0284c7');
        setAccountNumber('');
        setBalanceInput('0');
      }
    }
  }, [isOpen, editingWallet, stats?.walletBalances]);

  if (!isOpen) return null;

  const handleTypeSelect = (t) => {
    setType(t.id);
    if (!isEditing) {
      setIcon(t.icon);
      setColor(t.defaultColor);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;

    const numBalance = Number(balanceInput) || 0;

    if (isEditing) {
      updateWallet(editingWallet.id, {
        name,
        badge: badge || name,
        type,
        icon,
        color,
        accountNumber,
        targetCurrentBalance: numBalance
      });
    } else {
      addWallet({
        name,
        badge: badge || name,
        type,
        icon,
        color,
        accountNumber,
        initialAmount: numBalance
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/65 backdrop-blur-xs animate-fadeIn">
      <div
        className="w-full max-w-lg bg-white dark:bg-[#0d1424] border border-slate-200/90 dark:border-white/[0.09] rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 shadow-2xl relative overflow-y-auto max-h-[92dvh] pb-safe card-3d animate-sheet-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-2xl flex items-center justify-center shadow-md"
              style={{ backgroundColor: `${color}20`, color }}
            >
              <WalletIcon iconName={icon} className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-heading font-extrabold text-lg text-slate-900 dark:text-white">
                {isEditing ? `${editingWallet.name} আপডেট করুন` : 'নতুন ব্যাংক / ওয়ালেট যোগ করুন'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEditing
                  ? 'ওয়ালেটের নাম, ধরন বা বর্তমান ব্যালেন্স পরিবর্তন করুন'
                  : 'যেকোনো ব্যাংক (যেমন: Islami Bank, DBBL), কার্ড বা মোবাইল ওয়ালেট যুক্ত করুন'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Type Selector */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5 uppercase tracking-wider">
              একাউন্টের ধরন (Type)
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {WALLET_TYPES.map((t) => {
                const active = type === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleTypeSelect(t)}
                    className={`p-2 rounded-xl border text-[11px] font-bold transition-all cursor-pointer flex flex-col items-center gap-1 ${
                      active
                        ? 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 shadow-xs'
                        : 'bg-slate-50 dark:bg-white/[0.03] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <WalletIcon iconName={t.icon} className="w-4 h-4" />
                    <span className="truncate max-w-full">{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Name & Badge */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                ব্যাংক / ওয়ালেটের নাম *
              </label>
              <input
                type="text"
                required
                placeholder="যেমন: Islami Bank, DBBL, Rocket"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] rounded-xl text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                সংক্ষিপ্ত নাম / ব্যাজ (Badge)
              </label>
              <input
                type="text"
                placeholder="যেমন: ইসলামী ব্যাংক, ডিবিবিএল"
                value={badge}
                onChange={(e) => setBadge(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] rounded-xl text-sm text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Optional Account Number */}
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
              একাউন্ট / মোবাইল নম্বর (ঐচ্ছিক)
            </label>
            <input
              type="text"
              placeholder="যেমন: **** 4521 বা 017xxxxxxxx"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
            />
          </div>

          {/* Current / Initial Balance */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                {isEditing ? 'বর্তমান একাউন্ট ব্যালেন্স (৳)' : 'শুরুর ব্যালেন্স (Opening Balance ৳)'}
              </label>
              {isEditing && (
                <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                  আগের ব্যালেন্স: ৳{currentLiveBalance.toLocaleString()}
                </span>
              )}
            </div>
            <MathAmountInput
              value={balanceInput}
              onChange={(val) => setBalanceInput(val)}
              placeholder="0"
              required={false}
              accentColor="emerald"
            />
            {isEditing && (
              <p className="text-[11px] text-slate-400 mt-1">
                এখানে আপনার ব্যাংকে বা পকেটে এখন যত টাকা আছে তা সরাসরি সেট করলে সিস্টেম স্বয়ংক্রিয়ভাবে ব্যালেন্স সমন্বয় করে নেবে।
              </p>
            )}
          </div>

          {/* Icon & Color */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                আইকন
              </label>
              <div className="flex flex-wrap gap-1.5">
                {WALLET_ICON_OPTIONS.map((opt) => {
                  const IconComp = opt.component;
                  const active = icon === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setIcon(opt.id)}
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center transition-all cursor-pointer ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 scale-105'
                          : 'border-slate-200 dark:border-white/[0.08] bg-slate-50 dark:bg-white/[0.03] text-slate-500'
                      }`}
                      title={opt.label}
                    >
                      <IconComp className="w-4 h-4" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1.5">
                থিম কালার
              </label>
              <div className="flex flex-wrap gap-2 pt-1">
                {COLOR_PRESETS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                      color === c ? 'scale-125 ring-2 ring-offset-2 ring-emerald-500' : ''
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/[0.06] text-xs sm:text-sm font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!name.trim()}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white font-bold text-xs sm:text-sm shadow-lg shadow-emerald-600/25 transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 btn-shimmer btn-3d"
            >
              <Check className="w-4 h-4 stroke-[2.8]" />
              <span>{isEditing ? 'আপডেট সেভ করুন' : 'ওয়ালেট যোগ করুন'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default WalletModal;

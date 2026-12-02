import { useState } from 'react';
import { Check, KeyRound, LogOut, Plus, Shield, Tag, Trash2, User, Wallet } from 'lucide-react';
import { apiRequest } from '../api/client';
import AmountText from '../components/common/AmountText';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

export default function SettingsPage() {
  const {
    user,
    setUser,
    wallets,
    categories,
    logout,
    logoutAll,
    refreshWallets,
    refreshCategories,
    setNeedsOnboarding,
  } = useAuth();
  const { language, changeLanguage, t } = useLanguage();

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const [name, setName] = useState(user?.name || '');
  const [target, setTarget] = useState(String(user?.monthly_income_target || 0));
  const [pinInput, setPinInput] = useState('');
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');

  const [wName, setWName] = useState('');
  const [wType, setWType] = useState('mfs');
  const [wBalance, setWBalance] = useState('');
  const [wLimit, setWLimit] = useState('');
  const [wFee, setWFee] = useState('');
  const [wLast4, setWLast4] = useState('');

  const [cNameBn, setCNameBn] = useState('');
  const [cNameEn, setCNameEn] = useState('');
  const [cType, setCType] = useState('expense');
  const [cColor, setCColor] = useState('#059669');

  const notify = (successMsg, errorMsg = '') => {
    setMsg(successMsg);
    setErr(errorMsg);
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      const res = await apiRequest('/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          language,
          monthly_income_target: Number(target || 0),
        }),
      });
      setUser(res.data.user);
      changeLanguage(res.data.user.language);
      notify(res.message);
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handlePinSave = async (pinValue) => {
    notify('', '');
    try {
      const res = await apiRequest('/profile', {
        method: 'PUT',
        body: JSON.stringify({ pin: pinValue }),
      });
      setUser(res.data.user);
      setPinInput('');
      notify(pinValue ? 'PIN লক সক্রিয় করা হয়েছে' : 'PIN লক বন্ধ করা হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      const res = await apiRequest('/profile', {
        method: 'PUT',
        body: JSON.stringify({ current_password: currentPwd, new_password: newPwd }),
      });
      if (res.data.token) {
        localStorage.setItem('my_cash_token', res.data.token);
      }
      setCurrentPwd('');
      setNewPwd('');
      notify('পাসওয়ার্ড পরিবর্তন হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handleAddWallet = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      await apiRequest('/wallets', {
        method: 'POST',
        body: JSON.stringify({
          name: wName,
          wallet_type: wType,
          balance: Number(wBalance || 0),
          credit_limit: wType === 'credit_card' ? Number(wLimit || 0) : null,
          cashout_fee_percent: wType === 'mfs' ? Number(wFee || 0) : 0,
          account_last4: wLast4,
        }),
      });
      setWName('');
      setWBalance('');
      setWLimit('');
      setWFee('');
      setWLast4('');
      await refreshWallets();
      notify('নতুন ওয়ালেট যুক্ত হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handleArchiveWallet = async (id) => {
    notify('', '');
    try {
      await apiRequest(`/wallets/${id}`, { method: 'DELETE' });
      await refreshWallets();
      notify('ওয়ালেট আর্কাইভ হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    notify('', '');
    try {
      await apiRequest('/categories', {
        method: 'POST',
        body: JSON.stringify({
          name_bn: cNameBn,
          name_en: cNameEn || cNameBn,
          type: cType,
          color: cColor,
        }),
      });
      setCNameBn('');
      setCNameEn('');
      await refreshCategories();
      notify('নতুন ক্যাটাগরি যুক্ত হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  const handleDeleteCategory = async (id) => {
    notify('', '');
    try {
      await apiRequest(`/categories/${id}`, { method: 'DELETE' });
      await refreshCategories();
      notify('কাস্টম ক্যাটাগরি মুছে ফেলা হয়েছে');
    } catch (e2) {
      notify('', e2.message);
    }
  };

  return (
    <div className="space-y-5">
      {msg && (
        <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-4 py-3 text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{msg}</span>
        </div>
      )}
      {err && (
        <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-4 py-3 text-xs font-semibold text-rose-600 dark:text-rose-300">
          {err}
        </div>
      )}

      {/* 1. Profile & Language */}
      <section className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold flex items-center gap-2">
            <User className="w-4 h-4 text-[#064E3B] dark:text-emerald-400" />
            {t('profile')}
          </h2>
          <button
            type="button"
            onClick={() => setNeedsOnboarding(true)}
            className="text-xs text-[#064E3B] dark:text-emerald-400 font-semibold hover:underline"
          >
            শুরুর সেটআপ উইজার্ড
          </button>
        </div>

        <form onSubmit={handleProfileSave} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">নাম</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">মাসিক আয় লক্ষ্য (৳)</label>
            <input
              type="number"
              min="0"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm tabular-nums"
            />
          </div>
          <div className="flex items-end">
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-sm transition"
            >
              প্রোফাইল সেভ করুন
            </button>
          </div>
        </form>
      </section>

      {/* 2. Wallet Manager */}
      <section className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#064E3B] dark:text-emerald-400" />
          ওয়ালেট ম্যানেজার (Cash / MFS / Bank / Credit Card)
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {wallets.map((w) => (
            <div
              key={w.id}
              className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/80 dark:border-slate-800 p-3.5 flex items-center justify-between"
            >
              <div>
                <div className="text-sm font-bold">{w.name}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {w.wallet_type.toUpperCase()} • <AmountText value={w.balance} showDecimals />
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleArchiveWallet(w.id)}
                className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"
                title="আর্কাইভ"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddWallet} className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
          <input
            type="text"
            required
            value={wName}
            onChange={(e) => setWName(e.target.value)}
            placeholder="ওয়ালেট নাম (bKash / DBBL)"
            className="col-span-2 h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
          />
          <select
            value={wType}
            onChange={(e) => setWType(e.target.value)}
            className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
          >
            <option value="cash">Cash</option>
            <option value="mfs">MFS (bKash/Nagad)</option>
            <option value="bank">Bank</option>
            <option value="credit_card">Credit Card</option>
          </select>
          <input
            type="number"
            min="0"
            step="0.01"
            value={wBalance}
            onChange={(e) => setWBalance(e.target.value)}
            placeholder={wType === 'credit_card' ? 'বর্তমান বকেয়া' : 'ব্যালেন্স (৳)'}
            className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
          />
          {wType === 'credit_card' ? (
            <input
              type="number"
              min="1"
              required
              value={wLimit}
              onChange={(e) => setWLimit(e.target.value)}
              placeholder="কার্ড লিমিট"
              className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
            />
          ) : wType === 'mfs' ? (
            <input
              type="number"
              min="0"
              step="0.01"
              value={wFee}
              onChange={(e) => setWFee(e.target.value)}
              placeholder="ফি % (1.85)"
              className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
            />
          ) : (
            <input
              type="text"
              maxLength={10}
              value={wLast4}
              onChange={(e) => setWLast4(e.target.value)}
              placeholder="শেষ ৪ ডিজিট"
              className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
            />
          )}
          <button
            type="submit"
            className="h-11 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-xs flex items-center justify-center gap-1 transition"
          >
            <Plus className="w-4 h-4" />
            যোগ করুন
          </button>
        </form>
      </section>

      {/* 3. Category Manager */}
      <section className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Tag className="w-4 h-4 text-[#064E3B] dark:text-emerald-400" />
          {t('categories')}
        </h2>

        <form onSubmit={handleAddCategory} className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <input
            type="text"
            required
            value={cNameBn}
            onChange={(e) => setCNameBn(e.target.value)}
            placeholder="বাংলা নাম (যেমন: বাইকের তেল)"
            className="col-span-2 sm:col-span-2 h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
          />
          <input
            type="text"
            value={cNameEn}
            onChange={(e) => setCNameEn(e.target.value)}
            placeholder="English name"
            className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
          />
          <select
            value={cType}
            onChange={(e) => setCType(e.target.value)}
            className="h-11 px-3 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm"
          >
            <option value="expense">খরচ (Expense)</option>
            <option value="income">আয় (Income)</option>
          </select>
          <div className="flex gap-2">
            <input
              type="color"
              value={cColor}
              onChange={(e) => setCColor(e.target.value)}
              className="h-11 w-12 rounded-xl bg-transparent border border-slate-200 dark:border-slate-800 cursor-pointer"
            />
            <button
              type="submit"
              className="flex-1 h-11 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 text-white dark:text-slate-950 font-bold text-xs transition"
            >
              + যোগ
            </button>
          </div>
        </form>

        <div className="flex flex-wrap gap-2 pt-1">
          {categories.map((cat) => (
            <div
              key={cat.id}
              className="px-3 py-1.5 rounded-full text-xs font-medium bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 flex items-center gap-2"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: cat.color }} />
              <span>{language === 'en' ? cat.name_en : cat.name_bn}</span>
              <span className="text-[10px] text-slate-400">
                ({cat.type === 'income' ? 'আয়' : 'খরচ'})
              </span>
              {!cat.is_system && (
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  className="text-rose-500 hover:text-rose-400 font-bold"
                  title="মুছুন"
                >
                  ×
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 4. Security, PIN & Logout */}
      <section className="rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 p-5 shadow-soft space-y-4">
        <h2 className="text-base font-bold flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#064E3B] dark:text-emerald-400" />
          {t('security')}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/80 dark:border-slate-800 p-4 space-y-3">
            <div className="text-sm font-bold">
              অ্যাপ পিন লক ({user?.has_pin ? 'চালু আছে' : 'বন্ধ আছে'})
            </div>
            <div className="flex gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value.replace(/\D/g, ''))}
                placeholder="নতুন ৪-৬ ডিজিট PIN"
                className="flex-1 h-10 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-sm"
              />
              <button
                type="button"
                disabled={pinInput.length < 4}
                onClick={() => handlePinSave(pinInput)}
                className="px-4 h-10 rounded-xl bg-[#064E3B] dark:bg-emerald-500 disabled:opacity-40 text-white dark:text-slate-950 text-xs font-bold"
              >
                সেট
              </button>
              {user?.has_pin && (
                <button
                  type="button"
                  onClick={() => handlePinSave('')}
                  className="px-3 h-10 rounded-xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 text-xs font-bold"
                >
                  বন্ধ
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={handlePasswordChange}
            className="rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200/80 dark:border-slate-800 p-4 space-y-2.5"
          >
            <div className="text-sm font-bold flex items-center gap-1.5">
              <KeyRound className="w-4 h-4" />
              পাসওয়ার্ড পরিবর্তন
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="password"
                required
                value={currentPwd}
                onChange={(e) => setCurrentPwd(e.target.value)}
                placeholder="বর্তমান পাসওয়ার্ড"
                className="h-10 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPwd}
                onChange={(e) => setNewPwd(e.target.value)}
                placeholder="নতুন পাসওয়ার্ড"
                className="h-10 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full h-9 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white text-xs font-bold"
            >
              পাসওয়ার্ড আপডেট করুন
            </button>
          </form>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={logout}
            className="h-11 px-5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-sm font-bold flex items-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" />
            {t('logout')}
          </button>
          <button
            type="button"
            onClick={logoutAll}
            className="h-11 px-5 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/30 text-sm font-bold flex items-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" />
            {t('logoutAll')}
          </button>
        </div>
      </section>
    </div>
  );
}

import { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Moon, ShieldCheck, Sun, UserPlus, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';

export default function LoginRegisterPage() {
  const { login, register } = useAuth();
  const { language, changeLanguage } = useLanguage();
  const { dark, toggleTheme } = useTheme();

  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(identifier, password);
      } else {
        await register({
          name,
          identifier,
          password,
          pin: pin || null,
          language,
        });
      }
    } catch (err) {
      setError(err.message || 'অপারেশন ব্যর্থ হয়েছে');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B0F14] text-slate-900 dark:text-slate-100 flex flex-col lg:flex-row">
      {/* Left Brand Showcase (Desktop) */}
      <div className="hidden lg:flex lg:w-[46%] bg-gradient-to-br from-[#064E3B] via-[#065F46] to-[#047857] text-white p-12 flex-col justify-between relative overflow-hidden">
        <div className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-16 bottom-12 w-72 h-72 rounded-full bg-teal-300/10 blur-3xl pointer-events-none" />

        <div className="relative flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 flex items-center justify-center">
            <Wallet className="w-6 h-6 text-emerald-200" />
          </div>
          <div>
            <div className="text-xl font-bold tracking-tight">My Cash</div>
            <div className="text-xs text-emerald-100/80">ব্যক্তিগত অর্থ ও হিসাব ব্যবস্থাপনা</div>
          </div>
        </div>

        <div className="relative space-y-6 max-w-md">
          <h2 className="text-4xl font-bold leading-snug tracking-tight">
            জীবনের সব টাকার হিসাব, এক পরিচ্ছন্ন জায়গায়।
          </h2>
          <p className="text-sm text-emerald-100/85 leading-relaxed">
            হাতের নগদ, বিকাশ-নগদ, ব্যাংক, ক্রেডিট কার্ড, ধার-দেনা, দোকানের বাকি খাতা এবং সঞ্চয় — কোনো খাতা বা এক্সেল ছাড়াই নির্ভুলভাবে পরিচালনা করুন।
          </p>

          <div className="space-y-3 pt-2">
            {[
              'আয়-ব্যয়, ওয়ালেট ট্রান্সফার ও বন্ধুদের স্প্লিট বিল',
              'লোন দেওয়া-নেওয়া, আংশিক ক্লিয়ার ও দোকান বাকি খাতা',
              'DPS, জামানত, বাজেট ও ফুল মনিটরিং ড্যাশবোর্ড',
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 text-sm text-emerald-50">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="relative flex items-center gap-2 text-xs text-emerald-100/75">
          <ShieldCheck className="w-4 h-4 text-emerald-300" />
          <span>প্রতিটি ইউজারের জন্য আলাদা ও পিন-সুরক্ষিত ওয়ার্কস্পেস</span>
        </div>
      </div>

      {/* Right Auth Container */}
      <div className="flex-1 flex flex-col justify-between p-5 sm:p-10">
        <div className="flex items-center justify-between max-w-md w-full mx-auto">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="w-10 h-10 rounded-xl bg-[#064E3B] text-white flex items-center justify-center shadow-soft">
              <Wallet className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold leading-none">My Cash</h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">স্মার্ট হিসাব খাতা</p>
            </div>
          </div>

          <div className="hidden lg:block text-xs text-slate-500 dark:text-slate-400">
            নিরাপদ ব্যক্তিগত অ্যাকাউন্ট
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => changeLanguage(language === 'bn' ? 'en' : 'bn')}
              className="h-9 px-3 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 text-xs font-semibold shadow-soft"
            >
              {language === 'bn' ? 'বাংলা / EN' : 'EN / বাংলা'}
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 w-9 rounded-xl bg-white dark:bg-[#131A22] border border-slate-200 dark:border-slate-800 flex items-center justify-center shadow-soft"
              aria-label="থিম পরিবর্তন"
            >
              {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
            </button>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          <div className="bg-white dark:bg-[#131A22] rounded-3xl border border-slate-200/90 dark:border-slate-800 p-6 sm:p-8 shadow-elevated space-y-6">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">
                {mode === 'login' ? 'অ্যাকাউন্টে প্রবেশ করুন' : 'নতুন অ্যাকাউন্ট খুলুন'}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                {mode === 'login'
                  ? 'আপনার মোবাইল বা ইমেইল দিয়ে লগইন করুন'
                  : 'মাত্র ৩০ সেকেন্ডে আপনার ব্যক্তিগত হিসাব শুরু করুন'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-[#0B0F14] border border-slate-200/80 dark:border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`h-10 rounded-xl text-sm font-semibold transition ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#1C2530] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                }`}
              >
                লগইন
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`h-10 rounded-xl text-sm font-semibold transition ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#1C2530] text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800'
                }`}
              >
                নতুন অ্যাকাউন্ট
              </button>
            </div>

            {error && (
              <div className="rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 px-4 py-3 text-xs font-medium text-rose-600 dark:text-rose-300">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    আপনার পুরো নাম
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="যেমন: কবির আহমেদ"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  মোবাইল নম্বর অথবা ইমেইল
                </label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="017XXXXXXXX বা email@example.com"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                />
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    অ্যাপ লক পিন (ঐচ্ছিক — ৪ থেকে ৬ সংখ্যা)
                  </label>
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="\d{4,6}"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="যেমন: 1234"
                    className="w-full h-11 px-3.5 rounded-xl bg-slate-50 dark:bg-[#0B0F14] border border-slate-200 dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full h-12 rounded-xl bg-[#064E3B] hover:bg-[#047857] dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-bold text-sm flex items-center justify-center gap-2 shadow-soft transition disabled:opacity-50"
              >
                {mode === 'login' ? <Lock className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
                <span>{busy ? 'অপেক্ষা করুন...' : mode === 'login' ? 'লগইন করুন' : 'অ্যাকাউন্ট তৈরি করুন'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        <div className="text-center text-xs text-slate-400 max-w-md mx-auto">
          My Cash Personal Finance OS • Web & Mobile Ready
        </div>
      </div>
    </div>
  );
}

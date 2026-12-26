import { FormEvent, useState } from 'react';
import {
  ArrowRight,
  CreditCard,
  Eye,
  EyeOff,
  Globe,
  Landmark,
  Loader2,
  Lock,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
} from 'lucide-react';
import { getDevApiTarget, isDevMode, setDevApiTarget } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useLang } from '../lib/i18n';

export function LoginPage() {
  const { login } = useAuth();
  const { lang, toggleLang } = useLang();
  const bn = lang === 'bn';

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(loginId.trim(), password);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : bn
            ? 'লগইন করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।'
            : 'Login failed. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-between overflow-hidden bg-[#F4F6FB] px-4 pt-5 pb-5 sm:justify-center sm:p-6 lg:p-10">
      {/* Subtle Ambient Light Accents */}
      <div className="pointer-events-none fixed -left-24 -top-24 h-80 w-80 rounded-full bg-indigo-400/15 blur-3xl" />
      <div className="pointer-events-none fixed -bottom-24 -right-24 h-80 w-80 rounded-full bg-emerald-400/15 blur-3xl" />

      {/* Top Floating Language Switch */}
      <div className="relative z-10 mb-4 flex w-full max-w-5xl items-center justify-between lg:mb-6">
        <div className="flex items-center gap-2.5">
          <img src="/favicon.png" alt="SunamShop" className="h-10 w-auto shrink-0 object-contain" />
          <div>
            <div className="text-sm font-extrabold tracking-tight text-slate-900">
              {bn ? 'সুনামশপ' : 'SunamShop'}
            </div>
            <div className="text-[11px] font-medium text-slate-500">
              Customer & Investor Portal
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isDevMode && (
            <div className="inline-flex items-center rounded-xl border border-slate-200/90 bg-white p-0.5 text-[11px] font-bold shadow-2xs">
              <button
                type="button"
                onClick={() => setDevApiTarget('local')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  getDevApiTarget() === 'local'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Local
              </button>
              <button
                type="button"
                onClick={() => setDevApiTarget('live')}
                className={`rounded-lg px-2.5 py-1 transition ${
                  getDevApiTarget() === 'live'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Live
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <Globe className="h-3.5 w-3.5 text-indigo-600" />
            {bn ? 'English' : 'বাংলা'}
          </button>
        </div>
      </div>

      {/* Main Clean Split Card */}
      <div className="relative z-10 my-auto grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-xl shadow-slate-900/5 sm:my-0 lg:grid-cols-12">
        {/* Left Feature Showcase (Desktop) */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-slate-50 via-indigo-50/60 to-emerald-50/40 p-10 lg:col-span-6 lg:flex">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-indigo-700 shadow-2xs ring-1 ring-indigo-100">
              <Sparkles className="h-3.5 w-3.5 text-amber-500" />
              {bn ? 'কাস্টমার ও ইনভেস্টর পোর্টাল' : 'Customer & Investor Hub'}
            </span>

            <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-slate-900">
              {bn ? (
                <>
                  এক অ্যাকাউন্টেই আপনার{' '}
                  <span className="text-indigo-600">কেনাকাটা ও শেয়ারের</span> সব হিসাব
                </>
              ) : (
                <>
                  Manage your <span className="text-indigo-600">orders & share</span> in one place
                </>
              )}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {bn
                ? 'ইনভয়েস, বকেয়া, অনলাইন অর্ডার এবং ১০০-ফ্যামিলি শেয়ারের লাইভ আপডেট—সবকিছু সহজে দেখুন আপনার মোবাইল থেকেই।'
                : 'Track invoices, dues, online orders, and 100-family share details cleanly from your phone or desktop.'}
            </p>
          </div>

          {/* Sleek Mini Feature Preview Cards */}
          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-3.5 rounded-2xl border border-white bg-white/90 p-3.5 shadow-xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {bn ? 'অনলাইন অর্ডার ও ইনভয়েস' : 'Online Orders & Invoices'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {bn ? 'প্রতিটি পণ্যের দর, ছাড় ও প্রিন্ট রসিদ' : 'Itemized bills, discounts & printable receipts'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-white bg-white/90 p-3.5 shadow-xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {bn ? 'লাইভ বকেয়া ও পেমেন্ট লেজার' : 'Live Due & Payment Ledger'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {bn ? 'ক্যাশ, বিকাশ, নগদ ও ব্যাংকের সব হিসাব' : 'Cash, bKash, Nagad & bank history'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-white bg-white/90 p-3.5 shadow-xs">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <Landmark className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {bn ? 'ইনভেস্টর স্লট ও লভ্যাংশ ট্র্যাকিং' : 'Investor Slot & Dividend Tracking'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {bn ? 'আপনার শেয়ার, লভ্যাংশ ও শপার বোনাস লাইভ দেখুন' : 'Track your slot, dividends & shopper bonus live'}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 text-[11px] font-medium text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            {bn ? 'সুনামশপ • নিরাপদ ও যাচাইকৃত ডিজিটাল পোর্টাল' : 'SunamShop • Verified digital portal'}
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6 lg:p-12">
          <div className="mb-7">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700 lg:hidden">
              <Sparkles className="h-3 w-3" />
              {bn ? 'কাস্টমার ও ইনভেস্টর পোর্টাল' : 'Customer & Investor Hub'}
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
              {bn ? 'অ্যাকাউন্টে লগইন করুন' : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {bn
                ? 'আপনার মোবাইল নম্বর, ইউজারনেম বা ইমেইল দিয়ে প্রবেশ করুন'
                : 'Sign in with your mobile number, username, or email'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                {bn ? 'মোবাইল নম্বর / ইউজারনেম / ইমেইল' : 'Phone / Username / Email'}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  autoComplete="username"
                  value={loginId}
                  onChange={(e) => setLoginId(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-slate-700">
                {bn ? 'পাসওয়ার্ড' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-11 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-4 focus:ring-indigo-500/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  aria-label={showPass ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-sm font-bold text-white shadow-md shadow-indigo-600/20 transition hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {bn ? 'লগইন হচ্ছে...' : 'Signing in...'}
                </>
              ) : (
                <>
                  {bn ? 'লগইন করুন' : 'Sign In'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Friendly Helper Footer */}
          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 text-center text-[11px] leading-relaxed text-slate-500">
            {bn
              ? 'নতুন অ্যাকাউন্ট অথবা পাসওয়ার্ড রিসেটের জন্য অনুগ্রহ করে সুনামশপ অ্যাডমিনের সাথে যোগাযোগ করুন।'
              : 'Need an account or forgot your password? Please contact SunamShop admin.'}
          </div>

          {/* Mobile Feature Highlights (fills mobile screen cleanly) */}
          <div className="mt-4 grid grid-cols-3 gap-2 lg:hidden">
            <div className="rounded-2xl border border-indigo-100/80 bg-indigo-50/50 p-2.5 text-center">
              <ShoppingBag className="mx-auto h-4 w-4 text-indigo-600" />
              <div className="mt-1 text-[10px] font-bold leading-tight text-slate-800">
                {bn ? 'অনলাইন অর্ডার' : 'Online Orders'}
              </div>
            </div>
            <div className="rounded-2xl border border-rose-100/80 bg-rose-50/50 p-2.5 text-center">
              <CreditCard className="mx-auto h-4 w-4 text-rose-600" />
              <div className="mt-1 text-[10px] font-bold leading-tight text-slate-800">
                {bn ? 'বকেয়া ও লেজার' : 'Due Ledger'}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-100/80 bg-emerald-50/50 p-2.5 text-center">
              <Landmark className="mx-auto h-4 w-4 text-emerald-600" />
              <div className="mt-1 text-[10px] font-bold leading-tight text-slate-800">
                {bn ? 'শেয়ার মুনাফা' : 'Profit Share'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Bottom Copyright */}
      <div className="relative z-10 mt-5 text-[11px] font-medium text-slate-400">
        © {new Date().getFullYear()} SunamShop ERP
      </div>
    </div>
  );
}

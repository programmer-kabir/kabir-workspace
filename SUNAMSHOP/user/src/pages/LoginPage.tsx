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
  const { login, register } = useAuth();
  const { lang, toggleLang } = useLang();
  const bn = lang === 'bn';

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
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
      if (mode === 'register') {
        await register({ name: name.trim(), phone: loginId.trim(), password, address: address.trim() });
      } else {
        await login(loginId.trim(), password);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === 'register'
            ? bn
              ? 'রেজিস্ট্রেশন ব্যর্থ হয়েছে। তথ্য যাচাই করে আবার চেষ্টা করুন।'
              : 'Registration failed. Please check your details.'
            : bn
              ? 'লগইন করা যায়নি। তথ্য যাচাই করে আবার চেষ্টা করুন।'
              : 'Login failed. Please check your credentials.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="ss-canvas relative flex min-h-screen flex-col items-center justify-between overflow-hidden px-4 pt-5 pb-5 sm:justify-center sm:p-6 lg:p-10">
      {/* Subtle Ambient 3D Light Orbs */}
      <div className="ss-float-slow pointer-events-none fixed -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-400/20 blur-3xl" />
      <div className="ss-float-slow pointer-events-none fixed -bottom-24 -right-24 h-96 w-96 rounded-full bg-emerald-400/18 blur-3xl" />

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

      {/* Main Luxury 3D Split Card */}
      <div className="ss-card-3d relative z-10 my-auto grid w-full max-w-5xl overflow-hidden rounded-[32px] sm:my-0 lg:grid-cols-12">
        {/* Left Deep-Emerald 3D Showcase (Desktop) */}
        <div className="hidden flex-col justify-between bg-gradient-to-br from-[#0c4a26] via-[#0d351e] to-[#092114] p-10 text-white lg:col-span-6 lg:flex">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11px] font-bold text-indigo-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-amber-300" />
              {bn ? 'কাস্টমার ও ইনভেস্টর পোর্টাল' : 'Customer & Investor Hub'}
            </span>

            <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight text-white">
              {bn ? (
                <>
                  এক অ্যাকাউন্টেই আপনার{' '}
                  <span className="bg-gradient-to-r from-indigo-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                    কেনাকাটা ও শেয়ারের
                  </span>{' '}
                  সব হিসাব
                </>
              ) : (
                <>
                  Manage your{' '}
                  <span className="bg-gradient-to-r from-indigo-300 via-sky-300 to-emerald-300 bg-clip-text text-transparent">
                    orders & share
                  </span>{' '}
                  in one place
                </>
              )}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {bn
                ? 'ইনভয়েস, বকেয়া, অনলাইন অর্ডার এবং ১০০-ফ্যামিলি শেয়ারের লাইভ আপডেট—সবকিছু সহজে দেখুন আপনার মোবাইল থেকেই।'
                : 'Track invoices, dues, online orders, and 100-family share details cleanly from your phone or desktop.'}
            </p>
          </div>

          {/* Sleek 3D Glass Feature Cards */}
          <div className="mt-8 space-y-3">
            <div className="flex items-center gap-3.5 rounded-2xl border border-white/12 bg-white/8 p-3.5 backdrop-blur-md transition hover:bg-white/12">
              <div className="ss-icon-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 text-white">
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {bn ? 'অনলাইন অর্ডার ও ইনভয়েস' : 'Online Orders & Invoices'}
                </div>
                <div className="text-[11px] text-slate-300/85">
                  {bn ? 'প্রতিটি পণ্যের দর, ছাড় ও প্রিন্ট রসিদ' : 'Itemized bills, discounts & printable receipts'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-white/12 bg-white/8 p-3.5 backdrop-blur-md transition hover:bg-white/12">
              <div className="ss-icon-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white">
                <CreditCard className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {bn ? 'লাইভ বকেয়া ও পেমেন্ট লেজার' : 'Live Due & Payment Ledger'}
                </div>
                <div className="text-[11px] text-slate-300/85">
                  {bn ? 'ক্যাশ, বিকাশ, নগদ ও ব্যাংকের সব হিসাব' : 'Cash, bKash, Nagad & bank history'}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3.5 rounded-2xl border border-white/12 bg-white/8 p-3.5 backdrop-blur-md transition hover:bg-white/12">
              <div className="ss-icon-3d flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white">
                <Landmark className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs font-bold text-white">
                  {bn ? 'ইনভেস্টর স্লট ও লভ্যাংশ ট্র্যাকিং' : 'Investor Slot & Dividend Tracking'}
                </div>
                <div className="text-[11px] text-slate-300/85">
                  {bn ? 'আপনার শেয়ার, লভ্যাংশ ও শপার বোনাস লাইভ দেখুন' : 'Track your slot, dividends & shopper bonus live'}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 flex items-center gap-2 text-[11px] font-medium text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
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
              {mode === 'register'
                ? bn
                  ? 'নতুন কাস্টমার অ্যাকাউন্ট'
                  : 'Create customer account'
                : bn
                  ? 'অ্যাকাউন্টে লগইন করুন'
                  : 'Welcome back'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-500">
              {mode === 'register'
                ? bn
                  ? 'মোবাইল নম্বর দিয়ে কয়েক সেকেন্ডেই অ্যাকাউন্ট খুলে অর্ডার করুন'
                  : 'Sign up with your mobile number to start ordering online'
                : bn
                  ? 'আপনার মোবাইল নম্বর, ইউজারনেম বা ইমেইল দিয়ে প্রবেশ করুন'
                  : 'Sign in with your mobile number, username, or email'}
            </p>
            <div className="mt-4 grid grid-cols-2 rounded-2xl bg-slate-100 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-xl py-2 transition ${
                  mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {bn ? 'লগইন' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`rounded-xl py-2 transition ${
                  mode === 'register' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {bn ? 'নতুন অ্যাকাউন্ট' : 'Register'}
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="portal-reg-name" className="mb-1.5 block text-xs font-bold text-slate-700">
                  {bn ? 'আপনার পূর্ণ নাম *' : 'Full Name *'}
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    id="portal-reg-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={bn ? 'যেমন: তানভীর হাসান' : 'e.g. Tanvir Hasan'}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                  />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="portal-login-id" className="mb-1.5 block text-xs font-bold text-slate-700">
                {mode === 'register'
                  ? bn
                    ? 'মোবাইল নম্বর (01XXXXXXXXX) *'
                    : 'Mobile Number (01XXXXXXXXX) *'
                  : bn
                    ? 'মোবাইল নম্বর / ইউজারনেম / ইমেইল'
                    : 'Phone / Username / Email'}
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="portal-login-id"
                  name="login"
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
              <label htmlFor="portal-login-password" className="mb-1.5 block text-xs font-bold text-slate-700">
                {bn ? 'পাসওয়ার্ড' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="portal-login-password"
                  name="password"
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

            {mode === 'register' && (
              <div>
                <label htmlFor="portal-reg-address" className="mb-1.5 block text-xs font-bold text-slate-700">
                  {bn ? 'ডেলিভারি ঠিকানা (ঐচ্ছিক)' : 'Delivery Address (Optional)'}
                </label>
                <input
                  id="portal-reg-address"
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={bn ? 'যেমন: ওয়েজখালী, সুনামগঞ্জ' : 'e.g. Wajkhali, Sunamganj'}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50/70 py-3 px-4 text-sm font-medium text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:ring-4 focus:ring-emerald-500/10"
                />
              </div>
            )}

            {error && (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="ss-btn-3d mt-2 inline-flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-bold disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {mode === 'register'
                    ? bn
                      ? 'অ্যাকাউন্ট তৈরি হচ্ছে...'
                      : 'Creating account...'
                    : bn
                      ? 'লগইন হচ্ছে...'
                      : 'Signing in...'}
                </>
              ) : (
                <>
                  {mode === 'register'
                    ? bn
                      ? 'অ্যাকাউন্ট খুলুন ও প্রবেশ করুন'
                      : 'Create Account'
                    : bn
                      ? 'লগইন করুন'
                      : 'Sign In'}
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Friendly Helper Footer */}
          <div className="mt-6 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5 text-center text-[11px] leading-relaxed text-slate-500">
            {mode === 'register'
              ? bn
                ? 'অ্যাকাউন্ট খোলার সাথে সাথেই আপনি অনলাইনে অর্ডার ও Reward Credit সংগ্রহ করতে পারবেন।'
                : 'Your customer account lets you order online, track invoices & earn Reward Credits.'
              : bn
                ? 'পাসওয়ার্ড ভুলে গেলে বা কোনো সহায়তার জন্য সুনামশপ অ্যাডমিনের সাথে যোগাযোগ করুন।'
                : 'Forgot your password or need help? Please contact SunamShop admin.'}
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

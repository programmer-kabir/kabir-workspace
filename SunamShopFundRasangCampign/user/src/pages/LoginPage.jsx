import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LogIn,
  Lock,
  AlertCircle,
  Loader2,
  FileText,
  QrCode,
  Phone,
  Eye,
  EyeOff,
  CheckCircle2,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import MobileBottomNav from '../components/MobileBottomNav';
import { apiFetch } from '../utils/api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    apiFetch('/api/public/summary.php')
      .then((data) => setSummary(data.summary || null))
      .catch(() => {});
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (!/^01[3-9][0-9]{8}$/.test(phone.trim()) || !password) {
      setErrorMsg('সঠিক ১১ ডিজিটের মোবাইল নম্বর এবং পাসওয়ার্ড দিন।');
      return;
    }

    setLoading(true);
    try {
      await apiFetch('/api/investor/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), password }),
      });
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'লগইন করা যায়নি।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Navbar summary={summary} />

      <main className="relative flex-1 overflow-hidden px-4 py-10 sm:px-6 sm:py-14 flex items-center">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.45]"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(15, 23, 42, 0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.04) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(201,154,59,0.09),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(14,165,233,0.06),transparent_42%)]" />

        <div className="relative mx-auto w-full max-w-5xl">
          <div className="grid grid-cols-1 overflow-hidden rounded-[1.5rem] sm:rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.12)] lg:grid-cols-12">
            {/* Left on Desktop / Below on Mobile */}
            <div className="order-2 lg:order-1 flex flex-col justify-between border-t border-slate-200 bg-slate-50 p-6 text-slate-900 sm:p-10 lg:col-span-5 lg:border-t-0 lg:border-r">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1 text-[11px] font-semibold text-amber-900">
                  <ShieldCheck className="h-3.5 w-3.5 text-amber-700" />
                  <span>Sunamshop.com</span>
                </div>

                <h2 className="mt-5 font-serif text-2xl font-bold leading-snug text-slate-900 sm:text-3xl">
                  ইনভেস্টর ড্যাশবোর্ড পোর্টাল
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  আপনার স্লটের লাইভ অবস্থা দেখুন এবং অ্যাপ্রুভাল পাওয়ার পর সকল অফিশিয়াল ডকুমেন্ট ডাউনলোড করুন।
                </p>

                <div className="mt-7 space-y-3">
                  <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                      <FileText className="h-4 w-4" />
                    </div>
                    <span className="text-xs leading-relaxed text-slate-700">
                      ৩০০ টাকার স্ট্যাম্প ফরম্যাটে বাংলা ও ইংরেজি চুক্তিপত্র
                    </span>
                  </div>

                  <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                      <QrCode className="h-4 w-4" />
                    </div>
                    <span className="text-xs leading-relaxed text-slate-700">
                      ২% আজীবন ডিসকাউন্ট QR কার্ড ও সার্টিফিকেট
                    </span>
                  </div>

                  <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-800">
                      <CheckCircle2 className="h-4 w-4" />
                    </div>
                    <span className="text-xs leading-relaxed text-slate-700">
                      অ্যাডমিন কনফার্মেশনের পর সরাসরি নিরাপদ পোর্টাল অ্যাক্সেস
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-8 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
                Powered by <strong className="text-slate-900">Supplylink Bangladesh Ltd.</strong> • Sunamshop.com
              </div>
            </div>

            {/* Right White Login Form Panel (First on Mobile) */}
            <div className="order-1 lg:order-2 bg-white p-6 sm:p-10 lg:col-span-7 flex flex-col justify-center">
              <div className="mb-6">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700">
                  <Lock className="h-3 w-3" />
                  সুরক্ষিত ইনভেস্টর লগইন
                </span>
                <h1 className="mt-2.5 font-serif text-2xl font-bold text-slate-900 sm:text-3xl">
                  অ্যাকাউন্টে লগইন করুন
                </h1>
                <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                  আপনার নিবন্ধিত ১১ ডিজিটের মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে প্রবেশ করুন
                </p>
              </div>

              {errorMsg && (
                <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-phone" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    মোবাইল নম্বর (১১ ডিজিট)
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="017XXXXXXXX"
                      className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 py-2.5 font-mono text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-900 focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    পাসওয়ার্ড
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="আপনার পাসওয়ার্ড"
                      className="w-full min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-11 py-2.5 text-base sm:text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-900 focus:bg-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-800"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="mt-2 w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-slate-800 disabled:opacity-60"
                >
                  {loading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogIn className="h-4 w-4 text-brass-light" />
                  )}
                  {loading ? 'লগইন হচ্ছে...' : 'লগইন করুন'}
                </button>

                <div className="pt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 text-xs text-slate-500">
                  <span>এখনো নাম লেখাননি?</span>
                  <Link
                    to="/#interest-form"
                    className="font-semibold text-slate-900 hover:underline"
                  >
                    আগ্রহী ফর্ম পূরণ করুন →
                  </Link>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>

      <Footer withBottomNav />
      <MobileBottomNav mode="public" />
    </div>
  );
}

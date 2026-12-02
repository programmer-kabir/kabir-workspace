import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  LogIn,
  KeyRound,
  Lock,
  ArrowLeft,
  AlertCircle,
  Loader2,
  CheckCircle2,
  FileText,
  QrCode,
} from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function LoginPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState('login'); // 'login' | 'verify_pin' | 'set_password'
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [pin, setPin] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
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

  const handleVerifyPin = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!/^01[3-9][0-9]{8}$/.test(phone.trim()) || !/^\d{6}$/.test(pin.trim())) {
      setErrorMsg('১১ ডিজিটের মোবাইল নম্বর এবং অ্যাডমিনের দেওয়া ৬ ডিজিটের রিসেট পিন দিন।');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch('/api/investor/verify-pin.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone.trim(), pin: pin.trim() }),
      });
      setInfoMsg(res.message);
      setMode('set_password');
    } catch (err) {
      setErrorMsg(err.message || 'রিসেট পিন যাচাই করা যায়নি।');
    } finally {
      setLoading(false);
    }
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    if (newPassword.length < 8) {
      setErrorMsg('নতুন পাসওয়ার্ড কমপক্ষে ৮ ক্যারেক্টারের হতে হবে।');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMsg('নতুন পাসওয়ার্ড এবং কনফার্ম পাসওয়ার্ড মেলেনি।');
      return;
    }

    setLoading(true);
    try {
      await apiFetch('/api/investor/set-password.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err.message || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-4xl">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5E58] hover:text-emerald-800 mb-5"
        >
          <ArrowLeft className="h-4 w-4" />
          হোমপেজে ফিরে যান
        </Link>

        <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-[#DFDBD0] bg-white shadow-lg lg:grid-cols-12">
          {/* Left Obsidian Brand Panel */}
          <div className="lg:col-span-5 bg-obsidian p-7 text-white sm:p-9 flex flex-col justify-between">
            <div>
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-obsidian-soft border border-brass/40 text-brass-light">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h2 className="mt-5 font-serif text-2xl font-bold leading-snug">
                ইনভেস্টর ড্যাশবোর্ড পোর্টাল
              </h2>
              <p className="mt-2.5 text-xs leading-relaxed text-emerald-100/80">
                আপনার স্লটের লাইভ অবস্থা দেখুন এবং অ্যাপ্রুভাল পাওয়ার পর সকল অফিশিয়াল ডকুমেন্ট ডাউনলোড করুন।
              </p>

              <ul className="mt-6 space-y-3 text-xs text-emerald-100/90">
                <li className="flex items-center gap-2.5">
                  <FileText className="h-4 w-4 text-brass-light shrink-0" />
                  <span>৩০০ টাকার স্ট্যাম্প ফরম্যাটে বাংলা ও ইংরেজি চুক্তিপত্র</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <QrCode className="h-4 w-4 text-emerald-400 shrink-0" />
                  <span>৫% আজীবন ডিসকাউন্ট QR কার্ড ও সার্টিফিকেট</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <KeyRound className="h-4 w-4 text-brass-light shrink-0" />
                  <span>পাসওয়ার্ড ভুলে গেলে অ্যাডমিন রিসেট পিন রিকভারি</span>
                </li>
              </ul>
            </div>

            <p className="mt-8 border-t border-obsidian-border pt-4 text-[11px] text-emerald-200/60">
              সাপ্লাইলিংক বাংলাদেশ লিমিটেড • Sunamshop.com
            </p>
          </div>

          {/* Right Form Panel */}
          <div className="lg:col-span-7 p-7 sm:p-10">
            <h1 className="font-serif text-xl font-bold text-[#0B1915] mb-1">
              {mode === 'login'
                ? 'অ্যাকাউন্টে লগইন করুন'
                : mode === 'verify_pin'
                ? 'রিসেট পিন যাচাই করুন'
                : 'নতুন পাসওয়ার্ড সেট করুন'}
            </h1>
            <p className="text-xs text-[#4B5E58] mb-6">
              বুকিংয়ের সময় ব্যবহৃত মোবাইল নম্বর দিয়ে প্রবেশ করুন
            </p>

            {errorMsg && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {infoMsg && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{infoMsg}</span>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                    মোবাইল নম্বর (১১ ডিজিট)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm focus:bg-white focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                    পাসওয়ার্ড
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="আপনার পাসওয়ার্ড"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-obsidian px-4 py-3 text-sm font-semibold text-white hover:bg-obsidian-soft disabled:opacity-60 transition-colors"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4 text-brass-light" />}
                  {loading ? 'লগইন হচ্ছে...' : 'লগইন করুন'}
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setInfoMsg('');
                      setMode('verify_pin');
                    }}
                    className="text-xs font-semibold text-emerald-800 hover:underline"
                  >
                    পাসওয়ার্ড ভুলে গেছেন? অ্যাডমিন রিসেট পিন ব্যবহার করুন
                  </button>
                </div>
              </form>
            )}

            {mode === 'verify_pin' && (
              <form onSubmit={handleVerifyPin} className="space-y-4">
                <div className="rounded-xl bg-[#FAF9F6] border border-[#DFDBD0] p-3 text-xs text-[#4B5E58]">
                  অ্যাডমিন প্যানেল থেকে প্রাপ্ত ৬ ডিজিটের ওয়ান-টাইম রিসেট পিন দিয়ে পাসওয়ার্ড রিসেট করুন (৩০ মিনিট বৈধ)।
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                    মোবাইল নম্বর
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="017XXXXXXXX"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm focus:bg-white focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                    ৬ ডিজিটের রিসেট পিন
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="123456"
                    className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 font-mono text-sm tracking-widest focus:bg-white focus:border-emerald-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-obsidian px-4 py-3 text-sm font-semibold text-white hover:bg-obsidian-soft disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4 text-brass-light" />}
                  {loading ? 'যাচাই হচ্ছে...' : 'পিন যাচাই করুন'}
                </button>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setInfoMsg('');
                      setMode('login');
                    }}
                    className="text-xs font-semibold text-[#4B5E58] hover:underline"
                  >
                    পাসওয়ার্ড দিয়ে লগইনে ফিরে যান
                  </button>
                </div>
              </form>
            )}

            {mode === 'set_password' && (
              <form onSubmit={handleSetPassword} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                    নতুন পাসওয়ার্ড (কমপক্ষে ৮ অক্ষর)
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#354842] mb-1.5">
                    নতুন পাসওয়ার্ড নিশ্চিত করুন
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-[#D4CFC3] bg-[#FAF9F6] px-3.5 py-2.5 text-sm focus:bg-white focus:border-emerald-700"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
                  {loading ? 'সংরক্ষণ হচ্ছে...' : 'নতুন পাসওয়ার্ড সেট করুন'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

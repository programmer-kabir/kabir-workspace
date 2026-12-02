import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, LogIn, Loader2, AlertCircle, Mail, Lock, Eye, EyeOff, CheckCircle2 } from 'lucide-react';
import { apiFetch } from '../utils/api';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      await apiFetch('/api/admin/login.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      navigate('/');
    } catch (err) {
      setErrorMsg(err.message || 'লগইন ব্যর্থ হয়েছে।');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-10 text-slate-900">
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.45]"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(15, 23, 42, 0.035) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.035) 1px, transparent 1px)',
          backgroundSize: '44px 44px',
        }}
      />

      <div className="relative grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-[2rem] border border-slate-200/90 bg-white shadow-[0_24px_60px_-15px_rgba(15,23,42,0.10)] lg:grid-cols-12">
        {/* Left Minimal SaaS Overview Panel */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-slate-200/80 bg-slate-50/70 p-9">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-slate-900 text-amber-300 shadow-sm">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">Sunamshop.com</p>
                <p className="text-[11px] text-slate-500">Admin Workspace</p>
              </div>
            </div>

            <h2 className="mt-8 text-2xl font-bold leading-snug text-slate-900">
              সেন্ট্রাল CRM ও ইনভেস্টর ম্যানেজমেন্ট
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">
              লিড ট্র্যাকিং, কল-ব্যাক রিমাইন্ডার, NID OCR এবং লাইভ স্লট অনুমোদন—সবকিছু এক ড্যাশবোর্ডে।
            </p>

            <div className="mt-7 space-y-2.5 text-xs text-slate-700">
              {[
                'রিয়েল-টাইম ১০০ স্লট ও ফান্ড ট্র্যাকার',
                'Gemini AI-চালিত NID অটো-ফিল',
                'টিম পারফরম্যান্স ও কল-ব্যাক কিউ',
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-white px-3.5 py-2.5 shadow-sm"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  <span className="font-medium">{item}</span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-[11px] text-slate-500">
            Powered by <strong className="text-slate-900">Supplylink Bangladesh Ltd.</strong>
          </p>
        </div>

        {/* Right Clean Login Form */}
        <div className="p-7 sm:p-10 lg:col-span-7 flex flex-col justify-center">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-amber-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">Sunamshop.com</p>
              <p className="text-xs text-slate-500">Powered by Supplylink Bangladesh Ltd.</p>
            </div>
          </div>

          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-700">
              Super Admin &amp; Team Access
            </span>
            <h1 className="mt-3 text-2xl font-bold text-slate-900">অ্যাডমিন পোর্টালে সাইন ইন</h1>
            <p className="mt-1 text-xs text-slate-500">
              আপনার অনুমোদিত ইমেইল ও পাসওয়ার্ড দিয়ে ড্যাশবোর্ডে প্রবেশ করুন
            </p>
          </div>

          {errorMsg && (
            <div className="mt-5 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                অ্যাডমিন ইমেইল
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="sunamshop@gmail.com"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/80 pl-10 pr-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                পাসওয়ার্ড
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-slate-50/80 pl-10 pr-11 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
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
              className="mt-2 w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white shadow-sm transition-all hover:bg-slate-800 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4 text-amber-300" />}
              {loading ? 'যাচাই হচ্ছে...' : 'প্যানেলে প্রবেশ করুন'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Phone, Lock, ShieldCheck, Loader2 } from 'lucide-react';
import { useAdminAuth } from '../context/AdminAuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAdminAuth();
  const [phone, setPhone] = useState('01700000000');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await login(phone.trim(), password);
      if (!res.success) {
        setError(res.message);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-800">
        <div className="bg-emerald-700 p-8 text-white text-center">
          <div className="w-14 h-14 rounded-2xl bg-white/15 mx-auto flex items-center justify-center text-2xl font-black mb-3">
            স
          </div>
          <h1 className="text-2xl font-black tracking-tight">সুনাম শপ — Operations &amp; Rider</h1>
          <p className="text-xs text-emerald-100 mt-1">
            Sunamganj Sadar Admin Hub &amp; Delivery Staff Portal
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              মোবাইল নম্বর (অ্যাডমিন বা রাইডার)
            </label>
            <div className="relative">
              <Phone size={15} className="absolute left-3.5 top-3 text-gray-400" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="01700000000"
                className="w-full pl-10 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl outline-none focus:border-emerald-600 font-sans"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">পাসওয়ার্ড</label>
            <div className="relative">
              <Lock size={15} className="absolute left-3.5 top-3 text-gray-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full pl-10 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl outline-none focus:border-emerald-600 font-sans"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-md transition flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
            <span>পোর্টালে প্রবেশ করুন</span>
          </button>

          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600 space-y-1.5 font-sans">
            <div className="flex items-center justify-between gap-2">
              <span>Admin: <strong>01700000000</strong> / <strong>AdminPassword123#</strong></span>
              <button
                type="button"
                onClick={() => {
                  setPhone('01700000000');
                  setPassword('AdminPassword123#');
                }}
                className="text-emerald-700 font-bold hover:underline"
              >
                Fill Admin
              </button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Rider: <strong>01711112233</strong> / <strong>RiderPassword123#</strong></span>
              <button
                type="button"
                onClick={() => {
                  setPhone('01711112233');
                  setPassword('RiderPassword123#');
                }}
                className="text-blue-700 font-bold hover:underline"
              >
                Fill Rider
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

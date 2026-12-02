import React, { useState } from 'react';
import { X, Phone, Lock, User as UserIcon, Loader2, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, login, register } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const res =
        mode === 'login'
          ? await login(phone.trim(), password)
          : await register(fullName.trim(), phone.trim(), password);

      if (!res.success) {
        setError(res.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={closeAuthModal} />

      <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
        <div className="px-6 py-5 bg-store-dark text-white flex items-center justify-between">
          <div>
            <h3 className="font-bold text-lg">
              {mode === 'login' ? 'অ্যাকাউন্টে লগইন করুন' : 'নতুন অ্যাকাউন্ট তৈরি করুন'}
            </h3>
            <p className="text-xs text-emerald-300">সুনাম শপ — দ্রুত কেনাকাটা ও অর্ডার ট্র্যাকিং</p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-full hover:bg-white/10 text-gray-300 hover:text-white transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 border-b border-gray-100 bg-gray-50 text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
            }}
            className={`py-3.5 transition ${
              mode === 'login'
                ? 'bg-white text-store-primary border-b-2 border-store-primary'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            লগইন (Login)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-3.5 transition ${
              mode === 'register'
                ? 'bg-white text-store-primary border-b-2 border-store-primary'
                : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            রেজিস্ট্রেশন (Register)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          {mode === 'register' && (
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1.5">আপনার পুরো নাম</label>
              <div className="relative">
                <UserIcon size={15} className="absolute left-3.5 top-3 text-gray-400" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="যেমন: মোঃ রফিকুল ইসলাম"
                  className="w-full pl-10 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl focus:border-store-primary focus:ring-2 focus:ring-emerald-100 outline-none"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">মোবাইল নম্বর (১১ ডিজিট)</label>
            <div className="relative">
              <Phone size={15} className="absolute left-3.5 top-3 text-gray-400" />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full pl-10 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl focus:border-store-primary focus:ring-2 focus:ring-emerald-100 outline-none font-sans"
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
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড"
                className="w-full pl-10 pr-4 py-2.5 text-xs border border-gray-200 rounded-xl focus:border-store-primary focus:ring-2 focus:ring-emerald-100 outline-none font-sans"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3 bg-store-primary hover:bg-store-primaryHover disabled:opacity-60 text-white font-bold text-xs rounded-full shadow-md transition flex items-center justify-center gap-2"
          >
            {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : <ShieldCheck size={16} />}
            <span>{mode === 'login' ? 'লগইন করুন' : 'অ্যাকাউন্ট তৈরি করুন'}</span>
          </button>

          <p className="text-[11px] text-center text-gray-400">
            ডেমো লগইন ছাড়াই গেস্ট হিসেবে চেকআউট করতে পারেন।
          </p>
        </form>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  Globe,
  Lock,
  MonitorSmartphone,
  PackageCheck,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth } from '../../lib/auth-context';
import { ApiError, getDevApiTarget, isDevMode, setDevApiTarget } from '../../lib/api';

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { user, login, switchLanguage } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('admin@sunamshop');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/home" replace />;
  }

  const isBn = i18n.language === 'bn';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(username.trim(), password);
      navigate('/home', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach SunamShop PHP API (check XAMPP Apache & MySQL).');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{ backgroundColor: 'var(--ss-layout-bg)', color: 'var(--ss-text-primary)' }}
      className="min-h-screen flex items-center justify-center p-4 sm:p-6"
    >
      <div
        style={{ backgroundColor: 'var(--ss-card-bg)' }}
        className="w-full max-w-4xl rounded-2xl shadow-xl border border-slate-500/15 overflow-hidden grid grid-cols-1 lg:grid-cols-12"
      >
        {/* Left Brand Showcase (matches active sidebar theme with guaranteed contrast) */}
        <div
          style={{
            backgroundColor: 'var(--ss-sidebar-bg)',
            color: 'var(--ss-sidebar-text)',
          }}
          className="lg:col-span-5 p-7 sm:p-8 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-slate-500/15"
        >
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-xl bg-white/95 p-1 flex items-center justify-center shadow-sm ring-1 ring-black/10 shrink-0 overflow-hidden">
                <img src="/favicon.png" alt="SunamShop" className="h-full w-full object-contain" />
              </div>
              <div>
                <div className="text-base font-bold tracking-tight leading-tight">
                  সুনামশপ ERP
                </div>
                <div className="text-[11px] opacity-70 font-medium">
                  BS CODE: S066 · Branch: BL0001
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <h1 className="text-xl sm:text-2xl font-bold leading-snug tracking-tight">
                {isBn
                  ? 'দোকান ও ব্যবসার পূর্ণ নিয়ন্ত্রণ এখন এক জায়গায়'
                  : 'Complete Retail & Inventory Control in One Place'}
              </h1>
              <p className="text-xs opacity-75 leading-relaxed">
                {isBn
                  ? 'দ্রুত POS বিলিং, অটোমেটিক স্টক ও মেয়াদ সতর্কতা এবং নির্ভুল লাভ-লোকসান হিসাব।'
                  : 'Fast POS billing, FIFO inventory tracking, and real-time profit analytics.'}
              </p>
            </div>

            <div className="hidden lg:grid gap-2.5 pt-1">
              {[
                [
                  MonitorSmartphone,
                  isBn ? 'স্মার্ট POS টার্মিনাল' : 'Fast POS Billing',
                  isBn ? 'বারকোড স্ক্যান ও ৮০ মি.মি. রসিদ প্রিন্ট' : 'Barcode scan & instant thermal receipts',
                ],
                [
                  PackageCheck,
                  isBn ? 'লাইভ স্টক ও FIFO' : 'Real-Time FIFO Stock',
                  isBn ? 'লট, মেয়াদ ও কম স্টক সতর্কতা' : 'Lot expiry & low stock alerts',
                ],
                [
                  BarChart3,
                  isBn ? 'লাভ-লোকসান ও রিপোর্ট' : 'Financial Reports',
                  isBn ? 'দৈনিক বিক্রয়, বাকি ও ক্যাশ রেজিস্টার' : 'Daily sales, dues & cash register audit',
                ],
              ].map(([Icon, title, desc], idx) => {
                const FeatureIcon = Icon as React.ComponentType<{ className?: string }>;
                return (
                  <div
                    key={idx}
                    className="flex items-start gap-3 rounded-xl bg-slate-500/8 border border-slate-500/15 px-3.5 py-2.5"
                  >
                    <div
                      style={{
                        backgroundColor: 'var(--ss-sidebar-active-bg)',
                        color: 'var(--ss-sidebar-active-text)',
                      }}
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5"
                    >
                      <FeatureIcon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold">{title as string}</div>
                      <div className="text-[11px] opacity-70">{desc as string}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="hidden lg:flex items-center gap-2 text-[11px] opacity-70 pt-5 border-t border-slate-500/15 mt-6">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>SunamShop ERP · Role-Based Admin Security</span>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-7 p-6 sm:p-10 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-xl font-bold tracking-tight">{t('auth.login_title')}</h2>
              <p className="text-xs opacity-65 mt-0.5">{t('auth.login_subtitle')}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {isDevMode && (
                <div className="inline-flex items-center rounded-xl border border-slate-500/20 bg-slate-500/8 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setDevApiTarget('local')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      getDevApiTarget() === 'local'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    Local
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevApiTarget('live')}
                    className={`rounded-lg px-2.5 py-1 transition ${
                      getDevApiTarget() === 'live'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    Live
                  </button>
                </div>
              )}
              <button
                type="button"
                onClick={() => void switchLanguage(isBn ? 'en' : 'bn')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 hover:bg-slate-500/10 text-xs font-semibold transition-colors shrink-0"
              >
                <Globe className="w-3.5 h-3.5 opacity-70" />
                <span>{isBn ? 'English' : 'বাংলা'}</span>
              </button>
            </div>
          </div>

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-600 text-xs font-medium">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold opacity-80 mb-1.5"
              >
                {t('auth.username')}
              </label>
              <div className="relative">
                <User className="w-4 h-4 opacity-45 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  required
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-500/25 rounded-xl bg-slate-500/5 focus:bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                  placeholder="admin@sunamshop"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold opacity-80 mb-1.5"
              >
                {t('auth.password')}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 opacity-45 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full pl-10 pr-10 py-2.5 text-sm border border-slate-500/25 rounded-xl bg-slate-500/5 focus:bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition-all"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 p-0.5 rounded-md opacity-55 hover:opacity-100 transition-opacity"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              style={{ backgroundColor: 'var(--ss-accent)' }}
              className="w-full py-2.5 px-4 rounded-xl hover:brightness-110 disabled:opacity-60 text-white text-sm font-semibold shadow-sm transition-all inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{submitting ? t('auth.signing_in') : t('auth.sign_in')}</span>
              {!submitting && <ArrowRight className="w-4 h-4" />}
            </button>

            <div className="pt-2 flex items-center justify-between text-[11px] opacity-55">
              <span>মঙ্গলকাটা বাজার, সুনামগঞ্জ সদর</span>
              <span>SunamShop ERP v1.0</span>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import {
  FiRefreshCw, FiAlertTriangle, FiArrowLeft, FiCheckCircle,
  FiHome, FiList, FiMessageSquare, FiUser, FiLock
} from 'react-icons/fi';

const MODULE_NAMES = {
  '/': { name: 'Dashboard Overview', bn: 'ড্যাশবোর্ড ওভারভিউ', icon: '🏠' },
  '/payroll': { name: 'Work Wallet & Payroll', bn: 'পেরোল ও স্যালারি ওয়ালেট', icon: '💼' },
  '/simulator': { name: 'Smart Finance & Mango Simulator', bn: 'স্মার্ট ফিন্যান্স সিমুলেটর', icon: '🧮' },
  '/payroll/simulator': { name: 'Smart Finance & Mango Simulator', bn: 'স্মার্ট ফিন্যান্স সিমুলেটর', icon: '🧮' },
  '/tasks': { name: 'Task Management', bn: 'টাস্ক ম্যানেজমেন্ট', icon: '📋' },
  '/mango-tree': { name: 'Mango Break Tree', bn: 'ম্যাংগো ব্রেক ট্রি', icon: '🥭' },
  '/break-tree': { name: 'Mango Break Tree', bn: 'ম্যাংগো ব্রেক ট্রি', icon: '🥭' },
  '/breaks': { name: 'Breaks Log', bn: 'ব্রেকস লগ ও হিস্টোরি', icon: '☕' },
  '/attendance': { name: 'Attendance System', bn: 'হাজিরা ও শিফট সিস্টেম', icon: '⏰' },
  '/leave': { name: 'Leave Applications', bn: 'ছুটির আবেদন', icon: '📅' },
  '/community': { name: 'Community Wall', bn: 'কমিউনিটি ওয়াল', icon: '👥' },
  '/events': { name: 'Team Feasts & Tours', bn: 'টিম ফিস্ট ও ট্যুর', icon: '🎉' },
  '/messages': { name: 'Messages & Chat', bn: 'মেসেজ ও চ্যাট সিস্টেম', icon: '💬' },
  '/credits': { name: 'Credit Wallet', bn: 'ক্রেডিট ওয়ালেট', icon: '🪙' },
  '/career': { name: 'Career & Badges', bn: 'ক্যারিয়ার ও মেডেল', icon: '🏆' },
  '/achievements': { name: 'Career & Badges', bn: 'ক্যারিয়ার ও মেডেল', icon: '🏆' },
  '/productivity': { name: 'Focus & Planner', bn: 'ফোকাস ও প্ল্যানার', icon: '🎯' },
  '/planner': { name: 'Focus & Planner', bn: 'ফোকাস ও প্ল্যানার', icon: '🎯' },
  '/reports': { name: 'Performance Reports', bn: 'রিপোর্টস ও অ্যানালিটিক্স', icon: '📊' },
  '/content-studio': { name: 'Content Studio', bn: 'কনটেন্ট স্টুডিও', icon: '🎬' },
  '/feed': { name: 'Academy Feed', bn: 'একাডেমি ফিড', icon: '📖' },
  '/workstation': { name: 'My Workstation & Recordings', bn: 'আমার কাজের লগ ও ভিডিও', icon: '🖥️' },
  '/my-workstation': { name: 'My Workstation & Recordings', bn: 'আমার কাজের লগ ও ভিডিও', icon: '🖥️' },
  '/desktop-app': { name: 'Desktop App & Updates', bn: 'ডেস্কটপ অ্যাপ ও আপডেট', icon: '💻' },
  '/brand-kit': { name: 'Brand Kit', bn: 'ব্র্যান্ড কিট', icon: '✨' },
  '/profile': { name: 'Staff Profile', bn: 'প্রোফাইল', icon: '👤' },
  '/settings': { name: 'Settings', bn: 'সেটিংস', icon: '⚙️' },
};

const ModuleMaintenanceView = ({
  route,
  userMessage,
  updatedBy,
  onRecheck,
  onNavigate,
  restrictedRoutes = [],
}) => {
  const [rechecking, setRechecking] = useState(false);
  const normalizedRoute = (route || '').split('?')[0].toLowerCase();
  const info = MODULE_NAMES[normalizedRoute] || {
    name: 'Specific Module',
    bn: 'নির্দিষ্ট মডিউল',
    icon: '🔒',
  };
  const displayMsg =
    userMessage ||
    'আপনার অ্যাকাউন্টের জন্য এই মডিউলে সাময়িকভাবে ডাটা আপডেট বা অডিট চলছে। খুব শীঘ্রই এটি সচল করা হবে।';

  const handleRecheckClick = async () => {
    setRechecking(true);
    if (typeof onRecheck === 'function') {
      try {
        await onRecheck();
      } catch {
        // Suppress
      }
    }
    setTimeout(() => setRechecking(false), 600);
  };

  const normalizedRestricted = restrictedRoutes.map((r) => String(r || '').toLowerCase().trim());
  const isLinkRestricted = (path) =>
    normalizedRestricted.some((r) => (r === '/' ? path === '/' : path === r || path.startsWith(`${r}/`)));

  const quickNavLinks = [
    { label: 'Dashboard', icon: <FiHome className="w-3.5 h-3.5" />, path: '/' },
    { label: 'Tasks', icon: <FiList className="w-3.5 h-3.5" />, path: '/tasks' },
    { label: 'Messages', icon: <FiMessageSquare className="w-3.5 h-3.5" />, path: '/messages' },
    { label: 'Profile', icon: <FiUser className="w-3.5 h-3.5" />, path: '/profile' },
  ].filter((item) => item.path !== normalizedRoute && !isLinkRestricted(item.path));

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-3 sm:p-6 font-sans">
      <div className="max-w-xl w-full bg-white/95 dark:bg-slate-900/90 backdrop-blur-2xl border border-slate-200/90 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden space-y-6 text-center transition-all">
        {/* Ambient Top Glow Orbs */}
        <div className="absolute -top-16 left-1/2 -translate-x-1/2 w-72 h-72 bg-gradient-to-b from-amber-500/20 via-orange-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -bottom-16 right-0 w-60 h-60 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* 1. Header Glowing Icon Badge */}
        <div className="relative mx-auto w-20 h-20 flex items-center justify-center">
          <div className="absolute inset-0 rounded-3xl bg-gradient-to-tr from-amber-500/20 via-orange-500/15 to-amber-500/5 animate-pulse blur-sm" />
          <div className="relative w-20 h-20 rounded-3xl bg-gradient-to-b from-amber-50 to-amber-100/60 dark:from-amber-950/40 dark:to-slate-900 border border-amber-300/60 dark:border-amber-500/30 flex items-center justify-center text-4xl shadow-inner shadow-amber-500/10">
            <span className="transform transition-transform hover:scale-110 duration-200 select-none">
              {info.icon}
            </span>
          </div>
          <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-md ring-2 ring-white dark:ring-slate-900 text-[11px]">
            <FiLock className="w-3 h-3" />
          </div>
        </div>

        {/* 2. Status Badge & Headings */}
        <div className="space-y-2 relative z-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-[11px] font-black uppercase tracking-wider shadow-2xs">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
            </span>
            <FiAlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            <span>মডিউল সাময়িক স্থগিত &bull; Module Restricted</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
            {info.bn}{' '}
            <span className="block sm:inline text-base sm:text-xl font-bold text-slate-500 dark:text-slate-400">
              ({info.name})
            </span>
          </h1>

          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            এই মডিউলটির অ্যাক্সেস আপনার অ্যাকাউন্টের জন্য সাময়িকভাবে স্থগিত রাখা হয়েছে।
          </p>
        </div>

        {/* 3. Official Developer / Admin Notice Card */}
        <div className="relative rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 text-left shadow-inner space-y-2.5 overflow-hidden">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-amber-500 via-orange-500 to-amber-600 rounded-l" />

          <div className="flex items-center justify-between gap-2 flex-wrap text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-600 dark:text-amber-400">
              <FiMessageSquare className="w-3.5 h-3.5" />
              <span>কর্তৃপক্ষের নোটিশ &bull; Notice</span>
            </div>
            <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 dark:bg-amber-500/20 border border-amber-500/25 text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300">
              <FiUser className="w-3 h-3" />
              <span>By {updatedBy || 'Developer'}</span>
            </div>
          </div>

          <div className="pl-1">
            <p className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 font-medium leading-relaxed whitespace-pre-line italic">
              "{displayMsg}"
            </p>
          </div>
        </div>

        {/* 4. Reassurance */}
        <div className="p-3 sm:p-3.5 rounded-2xl bg-emerald-500/10 dark:bg-emerald-950/25 border border-emerald-500/20 text-emerald-800 dark:text-emerald-300 flex items-center gap-3 text-left">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-600 dark:text-emerald-400">
            <FiCheckCircle className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-slate-900 dark:text-emerald-200">
              অ্যাপের অন্যান্য সকল ফিচার সম্পূর্ণ সচল রয়েছে
            </div>
            <div className="text-[11px] text-slate-500 dark:text-emerald-400/80 leading-tight">
              আপনার অ্যাকাউন্টে ড্যাশবোর্ড, টাস্ক, চ্যাট ও অন্যান্য মডিউল নিয়মিত কাজ করবে।
            </div>
          </div>
        </div>

        {/* 5. Primary Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          {!isLinkRestricted('/') && (
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('/')}
              className="w-full sm:w-auto flex-1 px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 via-blue-600 to-indigo-700 hover:from-indigo-500 hover:to-blue-500 text-white text-xs sm:text-sm font-black transition-all shadow-lg shadow-indigo-600/25 active:scale-95 flex items-center justify-center gap-2 cursor-pointer"
            >
              <FiArrowLeft className="w-4 h-4" />
              <span>ড্যাশবোর্ডে ফিরে যান (Dashboard)</span>
            </button>
          )}
          <button
            type="button"
            disabled={rechecking}
            onClick={handleRecheckClick}
            className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-slate-700 text-xs sm:text-sm font-bold transition-all active:scale-95 flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50"
          >
            <FiRefreshCw className={`w-4 h-4 ${rechecking ? 'animate-spin text-cyan-500' : ''}`} />
            <span>{rechecking ? 'চেকিং...' : 'পুনরায় চেক করুন'}</span>
          </button>
        </div>

        {/* 6. Quick Jump Links to Other Working Modules */}
        {quickNavLinks.length > 0 && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              অন্যান্য সক্রিয় মডিউলে দ্রুত যান (Quick Navigation):
            </div>
            <div className="flex items-center justify-center gap-1.5 flex-wrap">
              {quickNavLinks.map((link) => (
                <button
                  key={link.path}
                  type="button"
                  onClick={() => onNavigate && onNavigate(link.path)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 hover:bg-slate-200 dark:hover:bg-slate-700/80 text-slate-700 dark:text-slate-300 text-[11px] font-bold border border-slate-200/80 dark:border-slate-700 transition cursor-pointer"
                >
                  {link.icon}
                  <span>{link.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ModuleMaintenanceView;

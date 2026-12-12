import React, { useState, useEffect } from 'react';
import { useCashFlow } from '../context/CashFlowContext';
import { useAuth } from '../context/AuthContext';
import { useLock } from '../context/LockContext';
import { useAlert } from '../context/AlertContext';
import { 
  Cloud, 
  RefreshCw, 
  LogOut, 
  Lock, 
  Unlock,
  Download, 
  Upload, 
  Trash2, 
  Smartphone, 
  Database,
  Fingerprint,
  ShieldCheck,
  KeyRound,
  Timer,
  Check
} from 'lucide-react';
import confetti from 'canvas-confetti';
import StylishSelect from '../components/StylishSelect';
import PinSetupModal from '../components/modals/PinSetupModal';

const SettingsPage = () => {
  const { 
    initialBalance, 
    updateInitialBalance, 
    theme, 
    toggleTheme, 
    loadSampleDemoData, 
    clearAllData, 
    exportBackupJSON, 
    importBackupJSON
  } = useCashFlow();

  const { currentUser, userProfile, updateUserProfile, logout } = useAuth();
  const {
    lockEnabled,
    setAppLockEnabled,
    lockTimeoutSeconds,
    updateLockTimeout,
    autoLockEnabled,
    setAutoLock,
    hasPin,
    updatePin,
    biometricEnabled,
    enableBiometric,
    disableBiometric,
    testBiometric,
    lockNow
  } = useLock();
  const { showToast, showAlert, showConfirm } = useAlert();

  const [startingBalanceInput, setStartingBalanceInput] = useState(initialBalance || 0);
  const [currencySymbol, setCurrencySymbol] = useState(userProfile?.currency || '৳');
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');

  useEffect(() => {
    setStartingBalanceInput(initialBalance || 0);
  }, [initialBalance]);

  useEffect(() => {
    setDisplayNameInput(userProfile?.displayName || currentUser?.displayName || '');
    setPhoneInput(userProfile?.phone || '');
    setCurrencySymbol(userProfile?.currency || '৳');
  }, [userProfile, currentUser]);
  const [customTimeoutInput, setCustomTimeoutInput] = useState(String(lockTimeoutSeconds));
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null);

  useEffect(() => {
    setCustomTimeoutInput(String(lockTimeoutSeconds));
  }, [lockTimeoutSeconds]);

  const handleToggleMasterLock = async () => {
    if (lockEnabled) {
      const ok = await showConfirm({
        title: 'অ্যাপ লক বন্ধ করবেন?',
        message: 'অ্যাপ লক বন্ধ করলে রিলোড বা অ্যাপ থেকে বের হলেও পিন চাইবে না। আপনি কি নিশ্চিত?',
        type: 'warning',
        confirmText: 'হ্যাঁ, বন্ধ করুন',
        cancelText: 'থাকুক'
      });
      if (!ok) return;
      setAppLockEnabled(false);
      showToast('অ্যাপ লক সম্পূর্ণ বন্ধ করা হয়েছে।', 'warning');
    } else {
      if (!hasPin) {
        showToast('অ্যাপ লক চালু করতে প্রথমে একটি ৪-ডিজিট পিন সেট করুন।', 'info');
        setPinModalOpen(true);
        return;
      }
      setAppLockEnabled(true);
      showToast('অ্যাপ লক চালু করা হয়েছে! 🎉', 'success');
    }
  };

  const handleApplyTimeout = (secVal) => {
    const num = Number(secVal);
    if (!Number.isFinite(num) || num < 0) {
      showAlert({
        title: 'সঠিক সময় দিন',
        message: 'অনুগ্রহ করে ০ বা তার বেশি সঠিক সেকেন্ড সংখ্যা লিখুন।',
        type: 'error'
      });
      return;
    }
    const saved = updateLockTimeout(num);
    setCustomTimeoutInput(String(saved));
    if (saved === 0) {
      showToast('তাৎক্ষণিক লক (০ সেকেন্ড) সেট করা হয়েছে — রিলোড বা বের হলেই লক হবে।', 'info');
    } else {
      showToast(
        `অটো-লক টাইমার ${saved} সেকেন্ডে সেট হয়েছে! ${saved} সেকেন্ডের আগে রিলোড বা বাইরে গেলেও লক হবে না।`,
        'success'
      );
    }
  };

  const handleToggleBiometric = async () => {
    if (biometricEnabled) {
      const ok = await showConfirm({
        title: 'বায়োমেট্রিক আনলক বন্ধ করবেন?',
        message: 'আপনি কি ডিভাইসের ফিঙ্গারপ্রিন্ট / স্ক্রিন লক আনলক সুবিধাটি বন্ধ করতে চান?',
        type: 'warning',
        confirmText: 'হ্যাঁ, বন্ধ করুন',
        cancelText: 'বাতিল'
      });
      if (ok) {
        disableBiometric();
        showToast('বায়োমেট্রিক আনলক নিষ্ক্রিয় করা হয়েছে।', 'warning');
      }
    } else {
      try {
        const success = await enableBiometric(displayName);
        if (success) {
          showToast('বায়োমেট্রিক ও ডিভাইস স্ক্রিন লক সক্রিয় করা হয়েছে! 🎉', 'success');
        }
      } catch (err) {
        showAlert({
          title: 'বায়োমেট্রিক সেটআপ ব্যর্থ',
          message: err.message || 'বায়োমেট্রিক সেটআপ সম্পন্ন করা যায়নি।',
          type: 'error'
        });
      }
    }
  };

  const handleToggleAutoLock = () => {
    const nextVal = !autoLockEnabled;
    setAutoLock(nextVal);
    showToast(
      nextVal
        ? `অটো-লক টাইমার চালু হয়েছে (${lockTimeoutSeconds} সেকেন্ড পর লক হবে)।`
        : 'অটো-লক টাইমার বন্ধ করা হয়েছে (শুধু ম্যানুয়ালি লক হবে)।',
      nextVal ? 'success' : 'info'
    );
  };

  const email = userProfile?.email || currentUser?.email || '';
  const displayName = userProfile?.displayName || currentUser?.displayName || email.split('@')[0] || 'CashFlow User';
  const phone = userProfile?.phone || 'ফোন নাম্বার যুক্ত নেই';

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await Promise.all([
        updateInitialBalance(startingBalanceInput),
        updateUserProfile({
          displayName: displayNameInput.trim() || displayName,
          phone: phoneInput.trim(),
          currency: currencySymbol.trim() || '৳'
        })
      ]);
      confetti({ particleCount: 25, spread: 50 });
      showToast('প্রোফাইল ও সেটিংস সেভ হয়েছে!', 'success');
    } catch (e) {
      showToast('Error: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSyncNow = () => {
    setSyncStatus('Firebase Cloud Firestore রিয়েল-টাইম ক্লাউড সিঙ্ক চালু রয়েছে (সব পরিবর্তন অটো-সেভ হচ্ছে)।');
    setTimeout(() => setSyncStatus(null), 3500);
  };

  const handleLoadDemo = async () => {
    const ok = await showConfirm({
      title: 'ডেমো ডাটা লোড করবেন?',
      message: 'এতে আপনার এই একাউন্টে স্যাম্পল লেনদেন, লোন ও কন্টাক্ট যুক্ত হবে।',
      type: 'info',
      confirmText: 'হ্যাঁ, লোড করুন',
      cancelText: 'বাতিল'
    });
    if (!ok) return;

    setLoading(true);
    try {
      await loadSampleDemoData();
      confetti({ particleCount: 50, spread: 80 });
      showToast('Sample Demo Data loaded successfully!', 'success');
    } catch (e) {
      showToast('Error loading demo: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleClearData = async () => {
    const ok = await showConfirm({
      title: 'সব ডাটা মুছে ফেলবেন?',
      message: 'সতর্কতা: এটি আপনার এই একাউন্টের সব লেনদেন, লোন, দোকান বাকি, ডেইলি ক্লোজিং ও ক্লাউড ডাটা স্থায়ীভাবে মুছে ফেলবে!',
      type: 'danger',
      confirmText: 'হ্যাঁ, সব মুছুন',
      cancelText: 'বাতিল'
    });
    if (!ok) return;

    setLoading(true);
    try {
      await clearAllData();
      showToast('এই একাউন্টের সব হিসাব মুছে ফেলা হয়েছে।', 'warning');
    } catch (e) {
      showToast('Error clearing data: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleFileImport = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        await importBackupJSON(event.target.result);
        showAlert({
          title: 'ব্যাকআপ রিস্টোর সম্পন্ন',
          message: 'আপনার সব লেনদেন ও হিসাব সফলভাবে রিস্টোর করা হয়েছে!',
          type: 'success'
        });
      } catch (err) {
        showAlert({
          title: 'ব্যাকআপ রিস্টোর ব্যর্থ',
          message: 'ফাইলটি সঠিক নয়: ' + err.message,
          type: 'error'
        });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 w-full max-w-5xl">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold font-heading text-slate-900 dark:text-white">Settings & Cloud Synchronization</h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">Firebase রিয়েল-টাইম ক্লাউড সিঙ্ক, কারেন্সি, পিন লক এবং ব্যাকআপ ম্যানেজমেন্ট।</p>
      </div>

      {/* 1. Cloud & User Profile Card */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] space-y-4 shadow-sm dark:shadow-xl transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Cloud className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-base text-slate-900 dark:text-white">{displayName}</h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                  Firebase Connected
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{email} • {phone}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={handleSyncNow}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer border border-slate-200 dark:border-slate-700"
            >
              <RefreshCw className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>ক্লাউড সিঙ্ক স্ট্যাটাস</span>
            </button>
            <button
              onClick={logout}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-600/20 hover:bg-rose-100 dark:hover:bg-rose-600/30 text-rose-600 dark:text-rose-400 text-xs font-semibold border border-rose-200 dark:border-rose-500/30 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>লগআউট</span>
            </button>
          </div>
        </div>

        {syncStatus && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20 text-xs text-emerald-700 dark:text-emerald-400 font-medium">
            {syncStatus}
          </div>
        )}

        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/[0.07]/80 text-xs text-slate-600 dark:text-slate-400 flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>মোবাইল বা অন্য ডিভাইসে লগইন করলে এই একাউন্টের সব ডাটা সাথে সাথে রিয়েল-টাইমে পাওয়া যাবে।</span>
        </div>
      </div>

      {/* 2. Profile & Accounting Preferences */}
      <form onSubmit={handleSavePreferences} className="p-6 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] space-y-4 shadow-sm dark:shadow-xl transition-colors">
        <h3 className="font-heading font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
          <span className="text-emerald-600 dark:text-emerald-400 font-mono text-lg font-bold">৳</span>
          <span>Profile & Accounting Preferences</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">
              DISPLAY NAME
            </label>
            <input
              type="text"
              value={displayNameInput}
              onChange={(e) => setDisplayNameInput(e.target.value)}
              placeholder="আপনার নাম"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-white/[0.07] rounded-xl text-sm font-medium text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">
              PHONE NUMBER
            </label>
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value)}
              placeholder="01XXXXXXXXX"
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-white/[0.07] rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">
              INITIAL STARTING CASH BALANCE
            </label>
            <input
              type="number"
              value={startingBalanceInput}
              onChange={(e) => setStartingBalanceInput(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-white/[0.07] rounded-xl text-sm font-mono text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">
              CURRENCY SYMBOL
            </label>
            <input
              type="text"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-white/[0.07] rounded-xl text-sm font-bold text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">
              TIMEZONE / REGION
            </label>
            <StylishSelect
              accentColor="emerald"
              value="Asia/Dhaka"
              onChange={() => {}}
              options={[
                { value: 'Asia/Dhaka', label: 'Bangladesh (Asia/Dhaka - GMT+6)', icon: 'Globe' }
              ]}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5 uppercase tracking-wider">
              APPEARANCE THEME
            </label>
            <StylishSelect
              accentColor="emerald"
              value={theme}
              onChange={(val) => {
                if (val !== theme) toggleTheme();
              }}
              options={[
                { value: 'dark', label: 'Dark Theme (Default)', icon: 'Moon', color: '#6366f1' },
                { value: 'light', label: 'Light Theme', icon: 'Sun', color: '#f59e0b' }
              ]}
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md transition-all cursor-pointer"
          >
            Save Preferences
          </button>
        </div>
      </form>

      {/* 3. App Security: Master Lock ON/OFF, Custom Seconds Timer, PIN & Biometric */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] space-y-5 shadow-sm dark:shadow-xl transition-colors">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className={`p-2.5 rounded-2xl ${lockEnabled ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' : 'bg-slate-200 dark:bg-white/10 text-slate-500'}`}>
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-heading font-extrabold text-base text-slate-900 dark:text-white">
                  অ্যাপ সিকিউরিটি ও স্মার্ট লক কন্ট্রোল
                </h3>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                  lockEnabled
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                    : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/25'
                }`}>
                  {lockEnabled ? 'লক চালু (ON)' : 'লক বন্ধ (OFF)'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                লক অন/অফ করুন, কাস্টম সেকেন্ড টাইমার দিন এবং পিন/বায়োমেট্রিক নিয়ন্ত্রণ করুন
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleMasterLock}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm ${
                lockEnabled
                  ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 border border-rose-500/25'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/25'
              }`}
            >
              {lockEnabled ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
              <span>{lockEnabled ? 'লক বন্ধ করুন (OFF)' : 'লক চালু করুন (ON)'}</span>
            </button>

            {lockEnabled && (
              <button
                type="button"
                onClick={lockNow}
                className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/[0.1] text-slate-700 dark:text-slate-200 text-xs font-bold border border-slate-200 dark:border-white/[0.08] cursor-pointer transition-all"
              >
                এখনই লক করুন
              </button>
            )}
          </div>
        </div>

        {/* Custom Seconds Lock Timer */}
        <div className={`p-4 rounded-2xl border space-y-3 transition-opacity ${
          lockEnabled
            ? 'bg-slate-50/70 dark:bg-white/[0.02] border-slate-200/80 dark:border-white/[0.07]'
            : 'bg-slate-100/50 dark:bg-white/[0.01] border-slate-200/50 dark:border-white/[0.04] opacity-55 pointer-events-none'
        }`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Timer className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                কত সেকেন্ড পর অটো-লক হবে (Lock Delay Timer)
              </span>
            </div>
            <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25 self-start sm:self-auto">
              {lockTimeoutSeconds === 0 ? 'তাৎক্ষণিক (0s)' : `বর্তমান: ${lockTimeoutSeconds} সেকেন্ড`}
            </span>
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400">
            এই সেকেন্ডের ভেতর পেজ রিলোড দিলে বা অন্য ট্যাব/অ্যাপ থেকে ফিরে আসলে লক হবে না; ঠিক নির্ধারিত সেকেন্ড পর অটোমেটিক লক হবে।
          </p>

          {/* Preset Seconds Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { sec: 0, label: 'তাৎক্ষণিক (0s)' },
              { sec: 15, label: '15 সেকেন্ড' },
              { sec: 30, label: '30 সেকেন্ড' },
              { sec: 60, label: '1 মিনিট (60s)' },
              { sec: 120, label: '2 মিনিট (120s)' },
              { sec: 300, label: '5 মিনিট (300s)' }
            ].map((preset) => {
              const active = lockTimeoutSeconds === preset.sec;
              return (
                <button
                  key={preset.sec}
                  type="button"
                  onClick={() => handleApplyTimeout(preset.sec)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-white dark:bg-white/[0.04] border-slate-200 dark:border-white/[0.08] text-slate-700 dark:text-slate-300 hover:border-emerald-400'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Custom Seconds Input */}
          <div className="flex flex-col xs:flex-row items-stretch xs:items-center gap-2 pt-1">
            <div className="relative flex-1 max-w-xs">
              <input
                type="number"
                min="0"
                step="1"
                placeholder="যেমন: 45"
                value={customTimeoutInput}
                onChange={(e) => setCustomTimeoutInput(e.target.value)}
                className="w-full px-3.5 py-2 pr-16 bg-white dark:bg-[#111c33] border border-slate-200 dark:border-white/[0.09] rounded-xl text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-hidden focus:border-emerald-500"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                সেকেন্ড
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleApplyTimeout(customTimeoutInput)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all shadow-xs"
            >
              <Check className="w-3.5 h-3.5" />
              <span>টাইমার সেট করুন</span>
            </button>
          </div>
        </div>

        <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 pt-1 ${!lockEnabled ? 'opacity-55 pointer-events-none' : ''}`}>
          {/* Card 1: 4-Digit PIN */}
          <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-emerald-500" />
                  <span>৪-ডিজিট মাস্টার পিন (Master PIN)</span>
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  hasPin
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                    : 'bg-slate-200 dark:bg-white/10 text-slate-500'
                }`}>
                  {hasPin ? 'সেট করা আছে' : 'সেট নেই'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                অ্যাপ ওপেন বা লক হলে ইন-ডিসপ্লে টাচ কিপ্যাডে ৪-সংখ্যার পিন দিয়ে আনলক করুন।
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPinModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-all cursor-pointer shadow-sm hover:-translate-y-0.5"
              >
                {hasPin ? 'পিন পরিবর্তন করুন' : 'পিন সেট করুন'}
              </button>
            </div>
          </div>

          {/* Card 2: Biometric & Device Screen Lock */}
          <div className="p-4 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/80 dark:border-white/[0.06] flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Fingerprint className="w-4 h-4 text-indigo-500" />
                  <span>বায়োমেট্রিক ও স্ক্রিন লক (WebAuthn)</span>
                </span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  biometricEnabled
                    ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
                    : 'bg-slate-200 dark:bg-white/10 text-slate-500'
                }`}>
                  {biometricEnabled ? 'সক্রিয়' : 'নিষ্ক্রিয়'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                সাইড ফিঙ্গারপ্রিন্ট নষ্ট থাকলেও মোবাইলের নিজস্ব স্ক্রিন লক (Pattern/PIN) দিয়ে নিমেষে আনলক হবে।
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleToggleBiometric}
                className={`px-3.5 py-2 rounded-xl font-bold text-xs transition-all cursor-pointer shadow-sm ${
                  biometricEnabled
                    ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 hover:bg-rose-100'
                    : 'bg-indigo-600 hover:bg-indigo-500 text-white hover:-translate-y-0.5'
                }`}
              >
                {biometricEnabled ? 'বায়োমেট্রিক বন্ধ করুন' : 'বায়োমেট্রিক / ডিভাইস লক চালু'}
              </button>

              {biometricEnabled && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const ok = await testBiometric();
                      if (ok) showToast('ডিভাইস ভেরিফিকেশন সফল! ✅', 'success');
                      else {
                        showAlert({
                          title: 'ভেরিফিকেশন অসম্পূর্ণ',
                          message: 'বায়োমেট্রিক বা ডিভাইস লক ভেরিফিকেশন সম্পন্ন হয়নি।',
                          type: 'warning'
                        });
                      }
                    } catch (e) {
                      showAlert({
                        title: 'ভেরিফিকেশন এরর',
                        message: e.message || 'ডিভাইস ভেরিফিকেশনে সমস্যা হয়েছে।',
                        type: 'error'
                      });
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-white/10 hover:bg-slate-300 text-slate-700 dark:text-slate-200 font-bold text-xs transition-all cursor-pointer"
                >
                  টেস্ট করুন
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Auto Lock Timer Active Toggle */}
        <div className={`p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-500/20 flex items-center justify-between gap-3 text-xs ${!lockEnabled ? 'opacity-55 pointer-events-none' : ''}`}>
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-slate-700 dark:text-slate-300 font-medium">
              অ্যাপ থেকে বের হলে বা নিষ্ক্রিয় থাকলে নির্ধারিত সময় ({lockTimeoutSeconds}s) পর অটো-লক চালু রাখুন
            </span>
          </div>
          <button
            type="button"
            onClick={handleToggleAutoLock}
            className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer shrink-0 ${
              autoLockEnabled 
                ? 'bg-emerald-600 text-white' 
                : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            {autoLockEnabled ? 'চালু আছে' : 'বন্ধ'}
          </button>
        </div>
      </div>

      {/* Custom 4-Digit PIN Setup Modal */}
      <PinSetupModal
        isOpen={pinModalOpen}
        onClose={() => setPinModalOpen(false)}
        hasExistingPin={hasPin}
        onSavePin={(newPin) => {
          updatePin(newPin);
          setAppLockEnabled(true);
          showToast('নতুন ৪-ডিজিট পিন সফলভাবে সেভ করা হয়েছে! 🔐', 'success');
        }}
      />

      {/* 4. Data Backup & Restore */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] space-y-4 shadow-sm dark:shadow-xl transition-colors">
        <div>
          <h3 className="font-heading font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <Database className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <span>Data Backup & Restore</span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">আপনার সমস্ত লেনদেন ও হিসাবের JSON ব্যাকআপ এক্সপোর্ট বা ইমপোর্ট করুন।</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/[0.07] space-y-2">
            <h4 className="font-semibold text-sm text-slate-900 dark:text-white">1. Full JSON Backup</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">Download a complete JSON snapshot containing all transactions, loans, people, and settings.</p>
            <button
              onClick={exportBackupJSON}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md transition-all cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Export JSON Backup</span>
            </button>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/80 border border-slate-200/80 dark:border-white/[0.07] space-y-2">
            <h4 className="font-semibold text-sm text-slate-900 dark:text-white">2. Restore from JSON</h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">Restore your ledger from a previously saved JSON backup file.</p>
            <label className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs border border-slate-200 dark:border-slate-700 cursor-pointer transition-colors">
              <Upload className="w-4 h-4" />
              <span>Import JSON File</span>
              <input type="file" accept=".json" onChange={handleFileImport} className="hidden" />
            </label>
          </div>
        </div>
      </div>

      {/* 5. Demo Data & Testing */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#0d1424] border border-slate-200/80 dark:border-white/[0.07] space-y-3 shadow-sm dark:shadow-xl transition-colors">
        <h3 className="font-heading font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
          <span className="text-amber-500 font-bold">✨</span>
          <span>Demo Data & Testing</span>
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">টেস্টিং এর জন্য ডেমো ডাটা লোড বা লোকাল ক্যাশ ক্লিয়ার করুন।</p>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            onClick={handleLoadDemo}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
          >
            <RefreshCw className="w-4 h-4 text-amber-500" />
            <span>Load Sample Demo Data</span>
          </button>
          <button
            onClick={handleClearData}
            disabled={loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-md transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Reset Account Data</span>
          </button>
        </div>
      </div>

      {/* 6. About CashFlow */}
      <div className="p-5 rounded-3xl bg-slate-100 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/[0.07]/80 text-xs text-slate-600 dark:text-slate-400 space-y-1">
        <p className="font-bold text-slate-800 dark:text-slate-300">About CashFlow</p>
        <p>Version: <strong className="text-emerald-600 dark:text-emerald-400">1.0.0</strong> • Storage Engine: <strong className="text-slate-700 dark:text-slate-300">Firebase Cloud Firestore + Offline Cache</strong></p>
        <p>Firebase ক্লাউড এনক্রিপ্টেড ডাটাবেসের মাধ্যমে আপনার হিসাব রিয়েল-টাইমে সংরক্ষিত ও সুরক্ষিত।</p>
      </div>
    </div>
  );
};

export default SettingsPage;

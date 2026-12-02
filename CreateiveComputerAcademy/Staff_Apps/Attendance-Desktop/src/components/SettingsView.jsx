import React, { useState, useEffect } from 'react';
import {
  FiMonitor, FiMoon, FiSun, FiGlobe, FiVolume2, FiVolumeX,
  FiRefreshCw, FiPower, FiBell, FiDownloadCloud
} from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi';
import { toast } from 'sonner';
import { soundFx } from '../utils/soundFx';
import updateService from '../services/UpdateService';
import { useLanguage } from '../context/LanguageContext';
import { useTheme } from '../context/ThemeContext';

const SettingsView = ({ onNavigate }) => {
  const { isDarkMode, toggleTheme } = useTheme();
  const { language, setLanguage, t } = useLanguage();
  const isBn = language === 'bn';

  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [appVersion, setAppVersion] = useState('2.1.0');

  // Desktop preferences
  const [soundFxEnabled, setSoundFxEnabled] = useState(() => soundFx.enabled);
  const [notifSoundEnabled, setNotifSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('cca_notif_sound_enabled') !== 'false';
    } catch {
      return true;
    }
  });
  const [startupOnBoot, setStartupOnBoot] = useState(true);
  const [startupLoading, setStartupLoading] = useState(false);
  const hasStartupApi = Boolean(window.electronAPI?.setStartupOnBoot);

  useEffect(() => {
    updateService.getVersion().then((v) => {
      if (v) setAppVersion(v);
    }).catch(() => {});

    if (window.electronAPI?.getStartupOnBoot) {
      window.electronAPI.getStartupOnBoot()
        .then((enabled) => setStartupOnBoot(Boolean(enabled)))
        .catch(() => {});
    }
  }, []);

  const handleToggleTheme = () => {
    toggleTheme();
    soundFx.play('pop');
    toast.success(!isDarkMode ? 'Dark Mode Activated' : 'Light Mode Activated');
  };

  const handleLanguageChange = (newLang) => {
    setLanguage(newLang);
    soundFx.play('pop');
    toast.success(newLang === 'bn' ? 'ভাষা বাংলায় পরিবর্তিত হয়েছে' : 'Language set to English');
  };

  const handleToggleSoundFx = () => {
    const next = !soundFxEnabled;
    soundFx.setEnabled(next);
    setSoundFxEnabled(next);
    if (next) {
      soundFx.play('pop');
    }
    toast.success(
      next
        ? (isBn ? 'ইউআই সাউন্ড ইফেক্ট চালু হয়েছে' : 'UI Sound Effects Enabled')
        : (isBn ? 'ইউআই সাউন্ড ইফেক্ট মিউট করা হয়েছে' : 'UI Sound Effects Muted')
    );
  };

  const handleToggleNotifSound = () => {
    const next = !notifSoundEnabled;
    setNotifSoundEnabled(next);
    try {
      localStorage.setItem('cca_notif_sound_enabled', String(next));
    } catch { }
    if (next) {
      soundFx.play('pop');
    }
    toast.success(
      next
        ? (isBn ? 'নোটিফিকেশন অ্যালার্ট সাউন্ড চালু হয়েছে' : 'Notification Chime Enabled')
        : (isBn ? 'নোটিফিকেশন অ্যালার্ট সাউন্ড বন্ধ করা হয়েছে' : 'Notification Chime Muted')
    );
  };

  const handleToggleStartupOnBoot = async () => {
    if (!window.electronAPI?.setStartupOnBoot || startupLoading) return;
    setStartupLoading(true);
    try {
      const next = !startupOnBoot;
      const result = await window.electronAPI.setStartupOnBoot(next);
      const confirmed = Boolean(result);
      setStartupOnBoot(confirmed);
      soundFx.play('pop');
      toast.success(
        confirmed
          ? (isBn ? 'উইন্ডোজ স্টার্টআপে অটো-লঞ্চ চালু হয়েছে' : 'Auto-launch on Windows startup enabled')
          : (isBn ? 'উইন্ডোজ স্টার্টআপে অটো-লঞ্চ বন্ধ করা হয়েছে' : 'Auto-launch on Windows startup disabled')
      );
    } catch (e) {
      toast.error(isBn ? 'স্টার্টআপ সেটিংস পরিবর্তন করা যায়নি।' : 'Failed to update startup setting.');
    } finally {
      setStartupLoading(false);
    }
  };

  const handleCheckUpdates = async () => {
    setCheckingUpdate(true);
    try {
      const res = await updateService.checkForUpdates();
      if (res && res.has_update) {
        soundFx.playSuccess();
        toast.info(`New version v${res.latest_version} available!`);
      } else {
        toast.success(`Your CCA Workstation is up to date (v${appVersion})!`);
      }
    } catch (e) {
      toast.error('Unable to verify update server.');
    } finally {
      setCheckingUpdate(false);
    }
  };

  return (
    <div className="mx-auto space-y-6 pb-12 animate-fade-in">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-blue-500/20 shrink-0">
            <FiMonitor size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                {t('settings')}
              </h1>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                v{appVersion} Desktop
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {isBn
                ? 'অ্যাপিয়ারেন্স, ভাষা, অডিও অ্যালার্ট এবং ডেস্কটপ স্টার্টআপ সেটিংস কাস্টমাইজ করুন।'
                : 'Customize appearance, language, audio feedback, and Windows desktop startup preferences.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('/desktop-app')}
              className="px-3.5 py-2.5 rounded-2xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/40 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/80 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer"
            >
              <FiDownloadCloud size={14} />
              <span>{t('desktop_app')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleCheckUpdates}
            disabled={checkingUpdate}
            className="px-4 py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all flex items-center gap-2 cursor-pointer shadow-xs active:scale-95"
          >
            <FiRefreshCw size={14} className={checkingUpdate ? 'animate-spin text-blue-600' : ''} />
            <span>{isBn ? 'আপডেট চেক করুন' : 'Check for Updates'}</span>
          </button>
        </div>
      </div>

      {/* 1. Appearance & Theme */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <h2 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
          <HiSparkles className="text-amber-500" /> Appearance &amp; Theme
        </h2>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
              Dark Mode / Light Mode
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Currently active:{' '}
              <strong className="text-blue-600 dark:text-blue-400">
                {isDarkMode ? 'Dark Theme' : 'Light Theme'}
              </strong>
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleTheme}
            className={`relative inline-flex h-8 w-16 items-center rounded-full p-1 transition-colors cursor-pointer focus:outline-none shadow-inner ${
              isDarkMode ? 'bg-blue-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform flex items-center justify-center text-xs ${
                isDarkMode ? 'translate-x-8 text-slate-900' : 'translate-x-0 text-amber-500'
              }`}
            >
              {isDarkMode ? <FiMoon size={13} /> : <FiSun size={13} />}
            </span>
          </button>
        </div>
      </div>

      {/* 2. Audio & Desktop Notifications */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <h2 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
          <FiVolume2 className="text-emerald-500" /> Audio &amp; Desktop Startup
        </h2>

        <div className="space-y-3">
          {/* UI Sound Effects */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                soundFxEnabled
                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
              }`}>
                {soundFxEnabled ? <FiVolume2 size={16} /> : <FiVolumeX size={16} />}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {isBn ? 'ওয়ার্কস্টেশন সাউন্ড ইফেক্ট (Sound FX)' : 'Workstation UI Sound Effects'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBn
                    ? 'চেক-ইন, অ্যাকশন সম্পন্ন ও বাটন ক্লিকের অডিও ফিডব্যাক'
                    : 'Subtle synthesized chimes for punch-in, saves, and actions'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleSoundFx}
              className={`relative inline-flex h-8 w-14 items-center rounded-full p-1 transition-colors cursor-pointer focus:outline-none shadow-inner shrink-0 ${
                soundFxEnabled ? 'bg-emerald-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
              aria-label="Toggle UI Sound Effects"
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
                  soundFxEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Notification Alert Sound */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                notifSoundEnabled
                  ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
              }`}>
                <FiBell size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {isBn ? 'রিয়েল-টাইম নোটিফিকেশন সাউন্ড' : 'Real-Time Notification Chime'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {isBn
                    ? 'লাইভ পুশার টোস্ট ও বেল নোটিফিকেশন আসার সময় সাউন্ড বাজাবে'
                    : 'Play an alert chime when live Pusher notifications arrive'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleNotifSound}
              className={`relative inline-flex h-8 w-14 items-center rounded-full p-1 transition-colors cursor-pointer focus:outline-none shadow-inner shrink-0 ${
                notifSoundEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
              aria-label="Toggle Notification Sound"
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
                  notifSoundEnabled ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Auto-Launch on Windows Boot */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                startupOnBoot
                  ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400'
                  : 'bg-slate-200 dark:bg-slate-700 text-slate-500'
              }`}>
                <FiPower size={16} />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {isBn ? 'উইন্ডোজ স্টার্টআপে অটো-লঞ্চ' : 'Launch on Windows Startup'}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  {hasStartupApi
                    ? (isBn
                      ? 'কম্পিউটার অন হলে স্বয়ংক্রিয়ভাবে সিস্টেম ট্রেতে চালু থাকবে'
                      : 'Automatically start CCA Staff App silently when Windows boots')
                    : (isBn
                      ? 'ডেস্কটপ অ্যাপ এনভায়রনমেন্টে উপলব্ধ'
                      : 'Available inside the installed Windows desktop runtime')}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleToggleStartupOnBoot}
              disabled={!hasStartupApi || startupLoading}
              className={`relative inline-flex h-8 w-14 items-center rounded-full p-1 transition-colors focus:outline-none shadow-inner shrink-0 disabled:opacity-50 ${
                hasStartupApi ? 'cursor-pointer' : 'cursor-not-allowed'
              } ${
                startupOnBoot ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
              }`}
              aria-label="Toggle Launch on Windows Startup"
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
                  startupOnBoot ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 3. Language / ভাষা */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
        <h2 className="text-sm font-black uppercase tracking-wider text-slate-400 dark:text-slate-500 flex items-center gap-2">
          <FiGlobe className="text-blue-500" /> Language / ভাষা
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            onClick={() => handleLanguageChange('en')}
            className={`p-4 rounded-2xl border-2 transition-all text-left flex items-center gap-3 cursor-pointer ${
              language === 'en'
                ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 shadow-xs'
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm ${
              language === 'en' ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            }`}>
              EN
            </div>
            <div>
              <p className="font-extrabold text-xs text-slate-800 dark:text-slate-100">English</p>
              <p className="text-[11px] text-slate-400">Default workstation language</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => handleLanguageChange('bn')}
            className={`p-4 rounded-2xl border-2 transition-all text-left flex items-center gap-3 cursor-pointer ${
              language === 'bn'
                ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 shadow-xs'
                : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-sm ${
              language === 'bn' ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
            }`}>
              বাং
            </div>
            <div>
              <p className="font-extrabold text-xs text-slate-800 dark:text-slate-100">বাংলা (Bengali)</p>
              <p className="text-[11px] text-slate-400">অফিশিয়াল বাংলা ভাষা ইন্টারফেস</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

export default SettingsView;

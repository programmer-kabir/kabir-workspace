import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FiCoffee, FiSquare, FiClock, FiWifiOff } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import Pusher from 'pusher-js';
import { API_BASE } from '../utils/api';
import { soundFx } from '../utils/soundFx';
import offlineQueueService from '../services/OfflineQueueService';

const formatTimer = (totalSeconds) => {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  if (h > 0) {
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const ActiveBreakWidget = ({ onBreakChange }) => {
  const { currentUser } = useAuth();
  const [activeBreak, setActiveBreak] = useState(null);
  const [pendingRequest, setPendingRequest] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [ending, setEnding] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState(null);

  const cleanBase = (API_BASE || '').replace(/\/+$/, '');

  const showNotification = (title, body) => {
    setToastMsg({ title, body });
    setTimeout(() => setToastMsg(null), 6000);
    if (window.electronAPI?.showNotification) {
      window.electronAPI.showNotification(title, body);
    }
  };

  const isManualUser = Boolean(
    currentUser?.is_manual_break ||
    currentUser?.has_tiffin_break === 0 ||
    currentUser?.has_tiffin_break === false ||
    (Number(currentUser?.allocated_break_minutes) > 0 && currentUser?.has_tiffin_break === 0)
  );

  // 1. Fetch current status
  const fetchStatus = async () => {
    if (!currentUser?.id || isManualUser) {
      setLoading(false);
      return;
    }

    // Check if there is an active break in the offline queue first
    const offlineActive = offlineQueueService.getActiveOfflineBreak(currentUser.id);
    if (offlineActive) {
      setActiveBreak(offlineActive);
      setPendingRequest(null);
      if (offlineActive.start_time) {
        const sTime = new Date(offlineActive.start_time.replace(' ', 'T')).getTime();
        setElapsedSeconds(Math.max(0, Math.floor((Date.now() - sTime) / 1000)));
      }
      setLoading(false);
      if (onBreakChange) {
        onBreakChange({ activeBreak: offlineActive, pendingRequest: null });
      }
      return;
    }

    if (!navigator.onLine) {
      setLoading(false);
      return;
    }

    try {
      const res = await axios.get(`${cleanBase}/api/breaks/get_active_break.php?user_id=${currentUser.id}`);
      if (res.data?.status === 'success') {
        const { active_break, pending_request, server_time } = res.data.data;
        setActiveBreak(active_break);
        setPendingRequest(pending_request);

        if (active_break && active_break.start_time) {
          const sTime = new Date(active_break.start_time.replace(' ', 'T')).getTime();
          const srvTime = server_time ? new Date(server_time.replace(' ', 'T')).getTime() : Date.now();
          const diff = Math.max(0, Math.floor((srvTime - sTime) / 1000));
          setElapsedSeconds(diff);
        }

        if (onBreakChange) {
          onBreakChange({ activeBreak: active_break, pendingRequest: pending_request });
        }
      }
    } catch (err) {
      console.warn('Error fetching active break status (using offline fallback):', err?.message);
      const offlineActive = offlineQueueService.getActiveOfflineBreak(currentUser.id);
      if (offlineActive) {
        setActiveBreak(offlineActive);
        if (offlineActive.start_time) {
          const sTime = new Date(offlineActive.start_time.replace(' ', 'T')).getTime();
          setElapsedSeconds(Math.max(0, Math.floor((Date.now() - sTime) / 1000)));
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, [currentUser]);

  // Sync pending breaks automatically when network reconnects
  useEffect(() => {
    const handleOnline = async () => {
      if (currentUser?.id) {
        console.log('[ActiveBreakWidget] Online reconnected! Syncing breaks...');
        await offlineQueueService.syncPendingBreaks(currentUser.id, cleanBase);
        fetchStatus();
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [currentUser?.id, cleanBase]);

  // 2. Pusher Real-time listener
  useEffect(() => {
    if (!currentUser?.id || isManualUser) return;

    let pusherInstance = null;
    try {
      pusherInstance = new Pusher('82a63711fed4b73bd74d', {
        cluster: 'ap2',
        forceTLS: true
      });

      const userChannel = pusherInstance.subscribe(`user-channel-${currentUser.id}`);
      const generalChannel = pusherInstance.subscribe('staff-breaks');

      const handleApproved = (data) => {
        if (data.user_id === currentUser.id) {
          showNotification('Break Approved', '🎉 Your break request has been approved! Break timer started.');
          try { soundFx.playSuccess(); } catch (e) {}
          setActiveBreak({
            id: data.break_id,
            break_type: data.break_type,
            purpose: data.purpose,
            start_time: data.start_time,
            reason: data.reason
          });
          setPendingRequest(null);
          setElapsedSeconds(0);
          if (onBreakChange) onBreakChange({ activeBreak: data, pendingRequest: null });
        }
      };

      const handleRejected = (data) => {
        if (data.user_id === currentUser.id) {
          showNotification('Break Declined', '❌ Your break request was declined by Admin.');
          try { soundFx.playError(); } catch (e) {}
          setPendingRequest(null);
          if (onBreakChange) onBreakChange({ activeBreak: null, pendingRequest: null });
        }
      };

      const handleEnded = (data) => {
        if (data.user_id === currentUser.id) {
          setActiveBreak(null);
          setPendingRequest(null);
          if (onBreakChange) onBreakChange({ activeBreak: null, pendingRequest: null });
        }
      };

      userChannel.bind('break-approved', handleApproved);
      userChannel.bind('break-rejected', handleRejected);
      userChannel.bind('break-ended', handleEnded);

      generalChannel.bind('break-approved', handleApproved);
      generalChannel.bind('break-rejected', handleRejected);
      generalChannel.bind('break-ended', handleEnded);

    } catch (e) {
      console.error('Pusher break listener error:', e);
    }

    return () => {
      if (pusherInstance) {
        pusherInstance.unsubscribe(`user-channel-${currentUser.id}`);
        pusherInstance.unsubscribe('staff-breaks');
        pusherInstance.disconnect();
      }
    };
  }, [currentUser]);

  // 3. Second-by-second live timer
  useEffect(() => {
    let interval;
    if (activeBreak) {
      interval = setInterval(() => {
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [activeBreak]);

  // 4. Handle End Break
  const handleEndBreak = async () => {
    if (!activeBreak) return;
    setEnding(true);

    // If offline or active break was initiated offline
    if (!navigator.onLine || activeBreak.is_offline) {
      const offEnd = offlineQueueService.enqueueBreakEnd({
        userId: currentUser.id,
        breakId: activeBreak.id
      });
      const dur = offEnd?.duration_minutes || Math.max(1, Math.round(elapsedSeconds / 60));
      const delta = offEnd?.tiffin_delta || 0;
      if (isTiffin || isNamaz) {
        if (delta > 0) {
          showNotification(isNamaz ? 'নামাজ ও বিরতি সাশ্রয় (অফলাইন)' : 'টিফিন সাশ্রয় (অফলাইন)', `🎉 অফলাইনে ${isNamaz ? 'বিরতি' : 'টিফিন'} শেষ (${dur} মিনিট)। অনলাইনে আসলে +${delta} মিনিট আম গাছে যোগ হবে 🥭`);
        } else if (delta < 0) {
          showNotification(isNamaz ? 'বিরতি লিমিট অতিক্রম (অফলাইন)' : 'টিফিন লিমিট অতিক্রম (অফলাইন)', `⚠️ অফলাইনে ${isNamaz ? 'বিরতি' : 'টিফিন'} শেষ (${dur} মিনিট)। ${Math.abs(delta)} মিনিট অতিরিক্ত সময় কাটা হবে।`);
        } else {
          showNotification('ব্রেক সম্পন্ন (অফলাইন)', `✅ অফলাইনে ব্রেক সমাপ্ত হয়েছে (${dur} মিনিট)। ইন্টারনেট পেলে সার্ভারে সিঙ্ক হবে।`);
        }
      } else {
        showNotification('ব্রেক সম্পন্ন (অফলাইন)', `✅ অফলাইনে ব্রেক সমাপ্ত হয়েছে (${dur} মিনিট)। ইন্টারনেট পেলে সার্ভারে সিঙ্ক হবে।`);
      }
      try { soundFx.playSuccess(); } catch (e) {}
      setActiveBreak(null);
      setPendingRequest(null);
      setEnding(false);
      if (onBreakChange) onBreakChange({ activeBreak: null, pendingRequest: null });
      return;
    }

    try {
      const res = await axios.post(`${cleanBase}/api/breaks/end_break.php`, {
        user_id: currentUser.id,
        break_id: activeBreak.id
      });

      if (res.data?.status === 'success') {
        const delta = res.data.tiffin_delta;
        if (typeof delta === 'number' && delta > 0) {
          showNotification('টিফিন সাশ্রয়', `🎉 দারুণ! আপনি ${delta} মিনিট সাশ্রয় করেছেন। আম গাছে +${delta} মিনিট জমা হয়েছে 🥭`);
          try { soundFx.playSuccess(); } catch (e) {}
        } else if (typeof delta === 'number' && delta < 0) {
          showNotification('টিফিন লিমিট অতিক্রম', `⚠️ টিফিন লিমিট অতিক্রম! আম গাছ থেকে ${Math.abs(delta)} মিনিট কর্তন করা হয়েছে ⚡`);
          try { soundFx.playError(); } catch (e) {}
        } else {
          showNotification('Break Ended', res.data.message || `✅ Break ended! Total time away: ${res.data.duration || 0} minutes.`);
          try { soundFx.playSuccess(); } catch (e) {}
        }
        setActiveBreak(null);
        setPendingRequest(null);
        if (onBreakChange) onBreakChange({ activeBreak: null, pendingRequest: null });
      } else {
        showNotification('Error', res.data?.message || 'Failed to end break.');
      }
    } catch (err) {
      const isNetErr = !navigator.onLine || !err.response || err.code === 'ERR_NETWORK';
      if (isNetErr) {
        const offEnd = offlineQueueService.enqueueBreakEnd({
          userId: currentUser.id,
          breakId: activeBreak.id
        });
        const dur = offEnd?.duration_minutes || Math.max(1, Math.round(elapsedSeconds / 60));
        showNotification('ব্রেক সম্পন্ন (অফলাইন)', `✅ ইন্টারনেট সমস্যার কারণে অফলাইনে ব্রেক সমাপ্ত হয়েছে (${dur} মিনিট)।`);
        try { soundFx.playSuccess(); } catch (e) {}
        setActiveBreak(null);
        setPendingRequest(null);
        if (onBreakChange) onBreakChange({ activeBreak: null, pendingRequest: null });
        return;
      }
      showNotification('Error', 'Error ending break.');
    } finally {
      setEnding(false);
    }
  };

  if (isManualUser) return null;
  if (loading) return null;
  if (!activeBreak && !pendingRequest) return null;

  const isEmergency = activeBreak?.break_type === 'Emergency Break' || activeBreak?.purpose === 'Emergency Gap';
  const isNamaz = !isEmergency && (activeBreak?.break_type === 'Namaz' || activeBreak?.purpose === 'Namaz');
  const isTiffin = !isEmergency && !isNamaz && (activeBreak?.break_type === 'Tiffin' || activeBreak?.purpose === 'Tiffin');
  const targetMinutes = isNamaz ? 20 : (isTiffin ? 40 : 0);
  const isCenterPaidBreak = isTiffin || isNamaz;
  const isOverBreak = isCenterPaidBreak && elapsedSeconds > targetMinutes * 60;
  const overSeconds = isOverBreak ? elapsedSeconds - targetMinutes * 60 : 0;
  const remainingBreakSec = isCenterPaidBreak && !isOverBreak ? Math.max(0, targetMinutes * 60 - elapsedSeconds) : 0;

  return (
    <div className="w-full animate-in fade-in slide-in-from-top-4 duration-300">
      
      {/* Toast popup */}
      {toastMsg && (
        <div className="fixed top-20 right-6 z-[9999] max-w-md bg-slate-900 border border-amber-500/40 text-white p-4 rounded-2xl shadow-2xl animate-in fade-in slide-in-from-top-2">
          <p className="font-black text-sm text-amber-400">{toastMsg.title}</p>
          <p className="text-xs text-slate-200 mt-0.5">{toastMsg.body}</p>
        </div>
      )}

      {/* ── CASE 1: ACTIVE BREAK RUNNING ── */}
      {activeBreak && (
        <div className={`relative overflow-hidden rounded-3xl p-5 md:p-6 text-white shadow-xl border transition-all duration-500 ${
          isOverBreak
            ? 'bg-gradient-to-r from-red-700 via-rose-700 to-amber-800 border-red-300/40 ring-4 ring-rose-500/30 shadow-red-900/30'
            : isEmergency
            ? 'bg-gradient-to-r from-red-600 via-rose-600 to-amber-700 border-white/20 shadow-rose-600/20'
            : isNamaz
            ? 'bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 border-white/20 shadow-emerald-600/20'
            : isTiffin
            ? 'bg-gradient-to-r from-amber-600 via-orange-600 to-emerald-700 border-white/20 shadow-orange-600/20'
            : 'bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 border-white/20 shadow-orange-600/20'
        }`}>
          
          <div className={`absolute -top-12 -right-12 w-48 h-48 rounded-full blur-2xl pointer-events-none ${isOverBreak || isEmergency ? 'bg-red-400/20 animate-ping' : 'bg-white/10 animate-pulse'}`} />
          <div className="absolute -bottom-12 left-1/3 w-40 h-40 bg-black/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row items-center justify-between gap-5">
            
            <div className="flex items-center gap-4 w-full md:w-auto">
              <div className={`w-14 h-14 rounded-2xl backdrop-blur-md border flex items-center justify-center text-white shrink-0 shadow-lg ${
                isOverBreak ? 'bg-red-500/30 border-red-300/40 animate-pulse text-3xl' : isEmergency ? 'bg-red-500/30 border-red-300/40 text-2xl' : 'bg-white/20 border-white/30 text-2xl'
              }`}>
                {isEmergency ? '🚨' : isNamaz ? (isOverBreak ? '🚨' : '🕌') : isTiffin ? (isOverBreak ? '🚨' : '🥪') : <FiCoffee size={28} className="animate-bounce" />}
              </div>
              <div>
                <div className="flex items-center flex-wrap gap-2">
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border backdrop-blur-sm ${
                    isOverBreak
                      ? 'bg-red-500/40 text-white border-red-300/50 animate-pulse'
                      : isEmergency
                      ? 'bg-red-500/40 text-white border-red-300/50'
                      : 'bg-white/20 text-white border-white/30'
                  }`}>
                    <span className={`w-2 h-2 rounded-full ${isOverBreak || isEmergency ? 'bg-red-300 animate-ping' : 'bg-emerald-400 animate-ping'}`} />
                    {isOverBreak ? '⚠️ Over-Break Limit' : isEmergency ? '🚨 Emergency Break' : 'Break Active'}
                  </span>
                  <span className="text-xs font-bold text-white/90">
                    {activeBreak.break_type}
                  </span>
                  {activeBreak.is_offline && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-500/40 text-amber-200 border border-amber-300/40 backdrop-blur-sm">
                      <FiWifiOff size={10} />
                      <span>Offline ⏳</span>
                    </span>
                  )}
                  {isEmergency && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-black/25 text-rose-200 border border-rose-300/30 backdrop-blur-sm">
                      Approved Shift Gap
                    </span>
                  )}
                  {isNamaz && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-black/25 text-emerald-200 border border-emerald-300/30 backdrop-blur-sm">
                      Standard: 20 mins
                    </span>
                  )}
                  {isTiffin && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-black/25 text-amber-200 border border-amber-300/30 backdrop-blur-sm">
                      Standard: 40 mins
                    </span>
                  )}
                </div>

                <h4 className="text-lg sm:text-xl font-black tracking-tight mt-0.5 text-white flex items-center gap-2">
                  {isOverBreak ? (
                    <span className="text-red-100">⚠️ {targetMinutes} মিনিট পার হয়েছে! (অতিরিক্ত সময় আম কাটা হচ্ছে)</span>
                  ) : isEmergency ? (
                    <span>🚨 জরুরি বিরতি চলছে (কাজের গ্যাপ কাউন্ট হচ্ছে)</span>
                  ) : isNamaz ? (
                    <span>🕌 আসরের নামাজ ও বিকাল বিরতি চলছে (দ্রুত ফিরলে বোনাস আম 🥭)</span>
                  ) : isTiffin ? (
                    <span>🥪 টিফিন ব্রেক চলছে (দ্রুত ফিরলে বোনাস আম 🥭)</span>
                  ) : (
                    <span>{activeBreak.purpose ? `${activeBreak.purpose} Break` : `${activeBreak.break_type} Break`} In Progress</span>
                  )}
                </h4>

                {isCenterPaidBreak && !isOverBreak && (
                  <p className="text-xs text-emerald-100 font-bold mt-0.5 flex items-center gap-1">
                    <span>💡 বরাদ্দ আর {Math.floor(remainingBreakSec / 60)} মিনিট বাকি — এখনই শেষ করলে +{Math.floor(remainingBreakSec / 60)} মিনিট আম গাছে জমা হবে!</span>
                  </p>
                )}

                {isOverBreak && (
                  <p className="text-xs text-amber-200 font-bold mt-0.5 animate-pulse">
                    ⚡ অতিরিক্ত সময়: +{Math.floor(overSeconds / 60)} মিনিট (আম গাছ থেকে কেটে নেওয়া হচ্ছে)
                  </p>
                )}

                {isEmergency && (
                  <p className="text-xs text-rose-100 font-bold mt-0.5">
                    ⚠️ এই বিরতির সময়টুকু শিফট গ্যাপ হিসেবে রেকর্ড হবে। কাজ শেষ করে দ্রুত ফিরুন।
                  </p>
                )}

                {!isCenterPaidBreak && activeBreak.reason && (
                  <p className="text-xs text-white/80 font-medium italic truncate max-w-md mt-0.5">
                    "{activeBreak.reason}"
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between md:justify-end gap-4 w-full md:w-auto bg-black/20 backdrop-blur-md border border-white/10 p-2.5 sm:p-3 rounded-2xl">
              <div className="px-3 text-left sm:text-right">
                <p className="text-[10px] font-extrabold uppercase tracking-widest text-white/70">
                  {isOverBreak ? 'Total Over-Time' : 'Elapsed Time'}
                </p>
                <p className={`text-2xl sm:text-3xl font-black font-mono tracking-tight drop-shadow-sm ${
                  isOverBreak || isEmergency ? 'text-amber-300 animate-pulse' : 'text-white'
                }`}>
                  {formatTimer(elapsedSeconds)}
                </p>
              </div>

              <button
                type="button"
                onClick={handleEndBreak}
                disabled={ending}
                className={`px-5 py-3 rounded-xl font-extrabold text-xs sm:text-sm shadow-lg hover:shadow-xl active:scale-95 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60 shrink-0 ${
                  isOverBreak || isEmergency
                    ? 'bg-amber-300 hover:bg-amber-200 text-red-900 ring-2 ring-white/50'
                    : 'bg-white hover:bg-slate-100 text-rose-600'
                }`}
              >
                {ending ? (
                  <>
                    <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    <span>Ending...</span>
                  </>
                ) : (
                  <>
                    <FiSquare size={16} className="fill-current" />
                    <span>{isEmergency ? 'End Emergency Break' : isNamaz ? 'End Namaz & Claim' : isTiffin ? 'End Tiffin & Claim' : 'End Break & Resume'}</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ── CASE 2: PENDING APPROVAL ── */}
      {!activeBreak && pendingRequest && (
        <div className={`rounded-2xl border p-4 flex items-center justify-between gap-4 shadow-sm ${
          pendingRequest.break_type === 'Emergency Break' || pendingRequest.purpose === 'Emergency Gap'
            ? 'bg-rose-500/10 dark:bg-rose-950/30 border-rose-500/30'
            : 'bg-amber-500/10 dark:bg-amber-950/30 border-amber-500/30'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              pendingRequest.break_type === 'Emergency Break' || pendingRequest.purpose === 'Emergency Gap'
                ? 'bg-rose-500/20 text-rose-600 dark:text-rose-400'
                : 'bg-amber-500/20 text-amber-600 dark:text-amber-400'
            }`}>
              {pendingRequest.break_type === 'Emergency Break' || pendingRequest.purpose === 'Emergency Gap' ? (
                <span className="text-xl animate-pulse">🚨</span>
              ) : (
                <FiClock size={20} className="animate-spin" style={{ animationDuration: '4s' }} />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className={`text-xs font-black uppercase ${
                  pendingRequest.break_type === 'Emergency Break' || pendingRequest.purpose === 'Emergency Gap'
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-amber-700 dark:text-amber-300'
                }`}>
                  {pendingRequest.break_type === 'Emergency Break' || pendingRequest.purpose === 'Emergency Gap'
                    ? '🚨 জরুরি বিরতি অনুমোদনের অপেক্ষায়'
                    : '⏳ Break Request Pending'}
                </span>
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  • {pendingRequest.break_type} {pendingRequest.purpose ? `[${pendingRequest.purpose}]` : ''} ({pendingRequest.estimated_minutes || 30} mins)
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                {pendingRequest.break_type === 'Emergency Break' || pendingRequest.purpose === 'Emergency Gap'
                  ? 'অ্যাডমিন অনুমোদনের অপেক্ষায় রয়েছে। অনুমোদিত হলে এই সময়টুকু কাজের গ্যাপ হিসেবে গণ্য হবে।'
                  : 'Waiting for Admin approval. Your timer will begin once approved.'}
              </p>
            </div>
          </div>
          <span className={`text-[11px] font-bold px-3 py-1 rounded-full shrink-0 ${
            pendingRequest.break_type === 'Emergency Break' || pendingRequest.purpose === 'Emergency Gap'
              ? 'text-rose-700 dark:text-rose-400 bg-rose-500/20'
              : 'text-amber-700 dark:text-amber-400 bg-amber-500/20'
          }`}>
            Pending...
          </span>
        </div>
      )}

    </div>
  );
};

export default ActiveBreakWidget;

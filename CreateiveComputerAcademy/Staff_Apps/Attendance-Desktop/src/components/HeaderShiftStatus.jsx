import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkstationMonitor } from '../context/WorkstationMonitorContext';
import { FiCheckCircle } from 'react-icons/fi';

const HeaderShiftStatus = ({ onNavigate }) => {
  const { currentUser } = useAuth();
  const monitor = useWorkstationMonitor();
  const todayData = monitor?.todayStatus || null;
  const loading = monitor?.loading ?? false;
  const [elapsed, setElapsed] = useState('');

  // Live timer tick
  useEffect(() => {
    if (!todayData?.check_in || todayData?.check_out) return;

    const parseTime = (str) => {
      if (!str) return null;
      const parts = str.match(/(\d+):(\d+)(?::(\d+))?\s*(AM|PM)?/i);
      if (!parts) return null;
      let h = parseInt(parts[1], 10);
      let m = parseInt(parts[2], 10);
      let s = parts[3] ? parseInt(parts[3], 10) : 0;
      const ampm = parts[4] ? parts[4].toUpperCase() : null;
      if (ampm === 'PM' && h < 12) h += 12;
      if (ampm === 'AM' && h === 12) h = 0;
      return { h, m, s };
    };

    const updateTimer = () => {
      const inTime = parseTime(todayData.check_in);
      if (!inTime) return;

      const now = new Date();
      const inDate = new Date();
      inDate.setHours(inTime.h, inTime.m, inTime.s, 0);

      let diffSec = Math.floor((now - inDate) / 1000);
      if (diffSec < 0) diffSec = 0;

      const hrs = Math.floor(diffSec / 3600);
      const mins = Math.floor((diffSec % 3600) / 60);
      const secs = diffSec % 60;
      setElapsed(`${hrs}h ${mins < 10 ? '0' : ''}${mins}m ${secs < 10 ? '0' : ''}${secs}s`);
    };

    updateTimer();
    const timer = setInterval(updateTimer, 1000);
    return () => clearInterval(timer);
  }, [todayData]);

  if (loading || !currentUser) return null;

  // Case 1: Active Shift in Progress
  if (todayData?.check_in && !todayData?.check_out) {
    const isPending = Boolean(todayData?.is_offline_pending);
    return (
      <button
        type="button"
        onClick={() => onNavigate && onNavigate('/attendance')}
        className={`flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-full border text-xs font-semibold shadow-2xs transition-all cursor-pointer group shrink-0 ${
          isPending
            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-100'
            : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-800/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-emerald-900/40'
        }`}
        title={isPending ? "অফলাইন শিফট চলছে — ইন্টারনেট পেলে সিঙ্ক হবে" : "Active Shift — Click to view Attendance"}
      >
        <span className="relative flex h-2 w-2 shrink-0">
          <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${isPending ? 'bg-amber-400' : 'bg-emerald-400'} opacity-75`}></span>
          <span className={`relative inline-flex rounded-full h-2 w-2 ${isPending ? 'bg-amber-500' : 'bg-emerald-500'}`}></span>
        </span>
        <span className="hidden lg:inline font-bold">Shift:</span>
        <span className="font-mono font-bold text-[11px] tabular-nums">{elapsed || '00h 00m 00s'}</span>
        {isPending && (
          <span className="hidden xl:inline text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30">
            অফলাইন ⏳
          </span>
        )}
      </button>
    );
  }

  // Case 2: Shift Completed (Checked out)
  if (todayData?.check_out) {
    return (
      <button
        type="button"
        onClick={() => onNavigate && onNavigate('/attendance')}
        className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-800/60 text-blue-700 dark:text-blue-300 text-xs font-semibold shadow-2xs hover:bg-blue-100/80 dark:hover:bg-blue-900/40 transition-all cursor-pointer shrink-0"
        title="Shift Completed — Click to view Attendance"
      >
        <FiCheckCircle size={13} className="text-blue-500 shrink-0" />
        <span className="hidden sm:inline font-bold">Shift Done</span>
      </button>
    );
  }

  // Case 3: Not Checked In Today
  return (
    <button
      type="button"
      onClick={() => onNavigate && onNavigate('/attendance')}
      className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-full bg-slate-100/80 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-slate-500 dark:text-slate-400 text-xs font-semibold hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-300 dark:hover:border-blue-700 transition-all cursor-pointer shadow-2xs shrink-0"
      title="Not Checked In — Click to Check In"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
      <span className="font-bold whitespace-nowrap">Punch In</span>
    </button>
  );
};

export default HeaderShiftStatus;

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { useAuth } from './AuthContext';
import useServerTime from '../hooks/useServerTime';
import { getApiBase } from '../utils/api';
import { parseDesktopDeviceInfo, getDesktopLocation } from '../utils/deviceFingerprint';
import { soundFx } from '../utils/soundFx';
import screenStreamService from '../services/ScreenStreamService';
import offlineQueueService from '../services/OfflineQueueService';
import workstationRecorderService from '../services/WorkstationRecorderService';

const WorkstationMonitorContext = createContext(null);

export const useWorkstationMonitor = () => useContext(WorkstationMonitorContext);

const getLocalDateStr = (d = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getLocalTimeStr = (d = new Date()) => {
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  const secs = String(d.getSeconds()).padStart(2, '0');
  return `${hours}:${mins}:${secs}`;
};

export const WorkstationMonitorProvider = ({ children }) => {
  const { currentUser } = useAuth();
  const time = useServerTime() || new Date();
  const timeRef = useRef(time);
  timeRef.current = time;

  const [loading, setLoading] = useState(true);
  const [todayStatus, setTodayStatus] = useState(null);
  const [todayHoliday, setTodayHoliday] = useState(null);
  const [history, setHistory] = useState([]);
  const [shiftHours, setShiftHours] = useState(8);
  const [totalBreakMinutes, setTotalBreakMinutes] = useState(0);
  const [isManualBreak, setIsManualBreak] = useState(false);
  const [actionError, setActionError] = useState('');
  const [isPunching, setIsPunching] = useState(false);

  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncSuccessMsg, setSyncSuccessMsg] = useState('');

  const [currentIdleStatus, setCurrentIdleStatus] = useState({ isIdle: false, idleSeconds: 0 });
  const [todayIdleSummary, setTodayIdleSummary] = useState({ incidents: 0, totalMinutes: 0, alerts: [] });
  const [recorderStatus, setRecorderStatus] = useState(workstationRecorderService.currentStatus);

  const idleStateRef = useRef({ isIdle: false, idleSeconds: 0 });
  const idleStartRef = useRef(null);
  const activeWindowRef = useRef({ process: '', title: '' });
  const runningAppsRef = useRef([]);
  const isSyncingRef = useRef(false);
  const todayStatusRef = useRef(null);
  todayStatusRef.current = todayStatus;

  const isOnActiveDuty = Boolean(currentUser?.id && todayStatus?.check_in && !todayStatus?.check_out);

  // Subscribe to recorder status globally
  useEffect(() => {
    const unsub = workstationRecorderService.subscribeStatus((st) => {
      setRecorderStatus({ ...st });
    });
    return unsub;
  }, []);

  // Reset state cleanly when user logs out
  useEffect(() => {
    if (!currentUser?.id) {
      setTodayStatus(null);
      setTodayHoliday(null);
      setHistory([]);
      setTodayIdleSummary({ incidents: 0, totalMinutes: 0, alerts: [] });
      setCurrentIdleStatus({ isIdle: false, idleSeconds: 0 });
      setPendingSyncCount(0);
      setLoading(false);
    } else {
      setLoading(true);
    }
  }, [currentUser?.id]);

  const fetchIdleStatus = useCallback(async () => {
    if (!currentUser?.id) return;
    const apiBase = getApiBase();
    try {
      const res = await axios.get(`${apiBase}api/attendance/get_my_idle_status.php?user_id=${currentUser.id}`);
      if (res.data?.status === 'success' && res.data?.data) {
        const summary = {
          incidents: res.data.data.today_incidents_count || 0,
          totalMinutes: res.data.data.today_total_minutes || 0,
          alerts: res.data.data.today_alerts || []
        };
        setTodayIdleSummary(summary);
        offlineQueueService.saveLocalIdleSummary(currentUser.id, summary);

        if (res.data.data.is_currently_idle) {
          setCurrentIdleStatus({
            isIdle: true,
            idleSeconds: res.data.data.current_idle_seconds || 300
          });
        }
      }
    } catch {
      const local = offlineQueueService.getLocalIdleSummary(currentUser.id);
      if (local) {
        setTodayIdleSummary(local);
      }
    }
  }, [currentUser?.id]);

  const fetchAttendance = useCallback(async () => {
    if (!currentUser?.id) return;
    const apiBase = getApiBase();
    const todayStr = getLocalDateStr(timeRef.current);

    const localCached = offlineQueueService.getLocalAttendance(currentUser.id, todayStr);
    if (localCached && !todayStatusRef.current) {
      setTodayStatus(localCached);
    }

    const pCount = offlineQueueService.getPendingCount(currentUser.id);
    const bCount = offlineQueueService.getPendingBreaksCount ? offlineQueueService.getPendingBreaksCount(currentUser.id) : 0;
    const tCount = offlineQueueService.getPendingTasksCount ? offlineQueueService.getPendingTasksCount(currentUser.id) : 0;
    const iCount = offlineQueueService.getPendingIdleCount ? offlineQueueService.getPendingIdleCount(currentUser.id) : 0;
    setPendingSyncCount(pCount + bCount + tCount + iCount);

    if (!navigator.onLine) {
      if (localCached) {
        setTodayStatus(localCached);
      }
      setLoading(false);
      return;
    }

    try {
      const response = await axios.post(`${apiBase}api/attendance/get_attendance.php`, {
        user_id: currentUser.id
      });
      if (response.data.status === 'success') {
        const srvToday = response.data.today;
        if ((!srvToday || !srvToday.check_in) && localCached?.check_in && localCached.is_offline_pending) {
          setTodayStatus({
            ...localCached,
            ...(srvToday || {})
          });
        } else {
          setTodayStatus(srvToday);
          if (srvToday?.check_in) {
            offlineQueueService.markLocalAttendanceSynced(currentUser.id, todayStr);
          }
        }

        setTodayHoliday(response.data.today_holiday || null);
        setHistory(response.data.history || []);
        if (response.data.shift_hours) setShiftHours(response.data.shift_hours);
        if (response.data.total_break_minutes !== undefined) setTotalBreakMinutes(response.data.total_break_minutes);
        if (response.data.is_manual_break !== undefined) {
          setIsManualBreak(Boolean(response.data.is_manual_break));
        }
      }
    } catch (err) {
      console.error('Failed to fetch attendance from server', err);
      if (localCached) {
        setTodayStatus(localCached);
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser?.id]);

  const triggerOfflineSync = useCallback(async () => {
    if (!navigator.onLine || !currentUser?.id || isSyncingRef.current) return;

    const apiBase = getApiBase();
    const punchCount = offlineQueueService.getPendingCount(currentUser.id);
    const breakCount = offlineQueueService.getPendingBreaksCount ? offlineQueueService.getPendingBreaksCount(currentUser.id) : 0;
    const taskCount = offlineQueueService.getPendingTasksCount ? offlineQueueService.getPendingTasksCount(currentUser.id) : 0;
    const idleCount = offlineQueueService.getPendingIdleCount ? offlineQueueService.getPendingIdleCount(currentUser.id) : 0;

    if (punchCount === 0 && breakCount === 0 && taskCount === 0 && idleCount === 0) {
      setPendingSyncCount(0);
      return;
    }

    isSyncingRef.current = true;
    setIsSyncing(true);
    try {
      let syncedPunches = 0;
      if (punchCount > 0) {
        const res = await offlineQueueService.syncPendingPunches(currentUser.id, apiBase);
        if (res.success && res.synced_count > 0) syncedPunches = res.synced_count;
      }

      let syncedBreaks = 0;
      if (breakCount > 0 && offlineQueueService.syncPendingBreaks) {
        const resBrk = await offlineQueueService.syncPendingBreaks(currentUser.id, apiBase);
        if (resBrk.success && resBrk.synced_count > 0) syncedBreaks = resBrk.synced_count;
      }

      let syncedTasks = 0;
      if (taskCount > 0 && offlineQueueService.syncPendingTaskActions) {
        const resTask = await offlineQueueService.syncPendingTaskActions(currentUser.id, apiBase);
        if (resTask.success && resTask.synced_count > 0) syncedTasks = resTask.synced_count;
      }

      let syncedIdle = 0;
      if (idleCount > 0 && offlineQueueService.syncPendingIdle) {
        const resIdle = await offlineQueueService.syncPendingIdle(currentUser.id, apiBase);
        if (resIdle.success && resIdle.synced_count > 0) syncedIdle = resIdle.synced_count;
      }

      const totalSynced = syncedPunches + syncedBreaks + syncedTasks + syncedIdle;
      if (totalSynced > 0) {
        try { soundFx.playSuccess(); } catch {}
        const parts = [];
        if (syncedPunches > 0) parts.push(`${syncedPunches}টি পাঞ্চ`);
        if (syncedBreaks > 0) parts.push(`${syncedBreaks}টি ব্রেক`);
        if (syncedTasks > 0) parts.push(`${syncedTasks}টি টাস্ক`);
        if (syncedIdle > 0) parts.push(`${syncedIdle}টি আইডল`);
        const msg = `${parts.join(', ')} সার্ভারে সফলভাবে সিঙ্ক হয়েছে!`;
        setSyncSuccessMsg(msg);
        setTimeout(() => setSyncSuccessMsg(''), 6000);

        if (window.electronAPI?.showNotification) {
          window.electronAPI.showNotification('অফলাইন ডেটা সিঙ্ক হয়েছে ✅', msg);
        }
        await fetchAttendance();
        await fetchIdleStatus();
      }
    } catch (e) {
      console.warn('[Auto-sync routine glitch]:', e);
    } finally {
      const remPunches = offlineQueueService.getPendingCount(currentUser.id);
      const remBreaks = offlineQueueService.getPendingBreaksCount ? offlineQueueService.getPendingBreaksCount(currentUser.id) : 0;
      const remTasks = offlineQueueService.getPendingTasksCount ? offlineQueueService.getPendingTasksCount(currentUser.id) : 0;
      const remIdle = offlineQueueService.getPendingIdleCount ? offlineQueueService.getPendingIdleCount(currentUser.id) : 0;
      setPendingSyncCount(remPunches + remBreaks + remTasks + remIdle);
      isSyncingRef.current = false;
      setIsSyncing(false);
    }
  }, [currentUser?.id, fetchAttendance, fetchIdleStatus]);

  // Global Attendance Refresh + External Punch Event Listener
  useEffect(() => {
    if (!currentUser?.id) return;
    fetchAttendance();
    fetchIdleStatus();

    const handleExternalUpdate = () => {
      fetchAttendance();
      fetchIdleStatus();
    };
    window.addEventListener('cca-attendance-updated', handleExternalUpdate);
    const interval = setInterval(fetchAttendance, 60000);

    return () => {
      window.removeEventListener('cca-attendance-updated', handleExternalUpdate);
      clearInterval(interval);
    };
  }, [currentUser?.id, fetchAttendance, fetchIdleStatus]);

  // Global Network Listener & 20-Second Auto-Sync Watchdog
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      triggerOfflineSync();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    if (currentUser?.id) {
      triggerOfflineSync();
    }
    const syncInterval = setInterval(() => {
      if (navigator.onLine && currentUser?.id) {
        triggerOfflineSync();
      }
    }, 20000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(syncInterval);
    };
  }, [currentUser?.id, triggerOfflineSync]);

  // Global Live Screen Surveillance & Continuous 30-Min Video Recording Lifecycle
  useEffect(() => {
    if (isOnActiveDuty) {
      screenStreamService.init(currentUser);
      screenStreamService.prewarmStream().catch(() => {});
      workstationRecorderService.init(currentUser);
      workstationRecorderService.startContinuousRecording(currentUser);
    } else {
      screenStreamService.destroy();
      workstationRecorderService.destroy();
    }
    return () => {
      screenStreamService.destroy();
      workstationRecorderService.destroy();
    };
  }, [isOnActiveDuty, currentUser]);

  // Global 5-Minute Inactivity & Idle Watchdog Listener
  useEffect(() => {
    if (!window.electronAPI?.onInactivityStatus) return;

    const apiBase = getApiBase();
    const unsub = window.electronAPI.onInactivityStatus((data) => {
      const safeIdleSecs = Math.min(43200, Math.max(0, Number(data?.idleSeconds) || 0));
      idleStateRef.current = { isIdle: Boolean(data?.isIdle), idleSeconds: safeIdleSecs };
      setCurrentIdleStatus({ isIdle: Boolean(data?.isIdle), idleSeconds: safeIdleSecs });

      if (!data?.isIdle) {
        fetchIdleStatus();
      }

      if (data?.isTick) return;

      const statusSnap = todayStatusRef.current;
      if (statusSnap?.check_in && !statusSnap?.check_out && currentUser?.id) {
        if (data.isIdle) {
          if (!idleStartRef.current) {
            idleStartRef.current = new Date(Date.now() - ((data.idleSeconds || 300) * 1000));
          }
          console.warn('[WorkstationMonitor] 5-minute inactivity detected.');
          if (window.electronAPI?.showNotification) {
            window.electronAPI.showNotification(
              'Inactivity Notice (5 min+)',
              'You have been idle for 5 minutes. If you are on a break, please select Break in the app.'
            );
          }
          if (navigator.onLine) {
            screenStreamService.sendSignal('staff-idle', 'admin', {
              user_id: currentUser.id,
              name: currentUser.name,
              email: currentUser.email,
              idle_seconds: data.idleSeconds || 300,
              active_process: activeWindowRef.current?.process || '',
              active_window_title: activeWindowRef.current?.title || ''
            });
          }
        } else {
          console.log('[WorkstationMonitor] Staff resumed activity.');
          const finalIdleSeconds = Math.max(300, Number(data?.idleSeconds) || 300);
          const startedAt = idleStartRef.current || new Date(Date.now() - (finalIdleSeconds * 1000));
          const resumedAt = new Date();

          offlineQueueService.enqueueIdleAlert({
            userId: currentUser.id,
            startedAt,
            resumedAt,
            idleSeconds: finalIdleSeconds,
            activeProcess: activeWindowRef.current?.process || '',
            activeWindowTitle: activeWindowRef.current?.title || ''
          });

          const localSum = offlineQueueService.getLocalIdleSummary(currentUser.id);
          setTodayIdleSummary(localSum);
          idleStartRef.current = null;

          if (navigator.onLine) {
            offlineQueueService.syncPendingIdle(currentUser.id, apiBase).then(() => {
              fetchIdleStatus();
            }).catch(() => {});

            screenStreamService.sendSignal('staff-active', 'admin', {
              user_id: currentUser.id,
              name: currentUser.name,
              idle_seconds: data?.idleSeconds || 0
            });
          }
        }
      }
    });

    return unsub;
  }, [currentUser?.id, currentUser?.name, currentUser?.email, fetchIdleStatus]);

  // Global Real-time Active Window & Running Software Tracker
  useEffect(() => {
    if (!window.electronAPI?.onActiveWindowChange) return;

    if (window.electronAPI.getActiveWindow) {
      window.electronAPI.getActiveWindow().then(win => {
        if (win) activeWindowRef.current = win;
      }).catch(() => {});
    }

    if (window.electronAPI.getRunningApps) {
      window.electronAPI.getRunningApps().then(apps => {
        if (apps) runningAppsRef.current = apps;
      }).catch(() => {});
    }

    const unsubWindow = window.electronAPI.onActiveWindowChange((win) => {
      activeWindowRef.current = win;
      const statusSnap = todayStatusRef.current;
      if (statusSnap?.check_in && !statusSnap?.check_out && currentUser?.id) {
        screenStreamService.sendSignal('staff-active-window', 'admin', {
          user_id: currentUser.id,
          name: currentUser.name,
          active_window: win
        });
      }
    });

    const unsubApps = window.electronAPI.onRunningAppsChange
      ? window.electronAPI.onRunningAppsChange((apps) => {
          runningAppsRef.current = apps;
        })
      : null;

    return () => {
      if (unsubWindow) unsubWindow();
      if (unsubApps) unsubApps();
    };
  }, [currentUser?.id, currentUser?.name]);

  // Global 30-Second Heartbeat Watchdog for Live Attendance & Tamper Detection
  useEffect(() => {
    if (!isOnActiveDuty) return;
    const apiBase = getApiBase();

    const sendHeartbeat = async () => {
      try {
        await axios.post(`${apiBase}api/screen_monitor/heartbeat.php`, {
          user_id: currentUser.id,
          status: 'checked_in',
          is_idle: idleStateRef.current.isIdle ? 1 : 0,
          idle_seconds: idleStateRef.current.idleSeconds || 0,
          active_process: activeWindowRef.current?.process || '',
          active_window_title: activeWindowRef.current?.title || '',
          running_apps: JSON.stringify(runningAppsRef.current || [])
        });
      } catch (err) {
        console.debug('[Heartbeat] Ping failed (network or server glitch):', err.message);
      }
    };

    sendHeartbeat();
    const interval = setInterval(sendHeartbeat, 30000);
    return () => clearInterval(interval);
  }, [isOnActiveDuty, currentUser?.id]);

  const handleCheckIn = useCallback(async () => {
    if (!currentUser?.id) return;
    const apiBase = getApiBase();
    const nowTime = timeRef.current || new Date();
    setActionError('');
    setIsPunching(true);
    const todayStr = getLocalDateStr(nowTime);
    const timeStr = getLocalTimeStr(nowTime);

    try {
      screenStreamService.init(currentUser);
      screenStreamService.prewarmStream().catch(() => {});

      const [deviceInfo, location] = await Promise.all([
        parseDesktopDeviceInfo(),
        getDesktopLocation()
      ]);

      let appVersion = '2.1.0';
      if (window.electronAPI?.getAppVersion) {
        try {
          const v = await window.electronAPI.getAppVersion();
          if (v) appVersion = v;
        } catch {}
      }

      if (!navigator.onLine) {
        await offlineQueueService.enqueuePunch({
          userId: currentUser.id,
          type: 'check_in',
          punchDate: todayStr,
          punchTime: timeStr,
          deviceInfo,
          location
        });

        setTodayStatus({
          date: todayStr,
          check_in: timeStr,
          check_out: null,
          status: 'Present',
          is_offline_pending: true
        });

        setPendingSyncCount(offlineQueueService.getPendingCount(currentUser.id));
        soundFx.playPunchIn();

        if (window.electronAPI?.showNotification) {
          window.electronAPI.showNotification(
            'Checked In (Offline ⏳)',
            `অফলাইনে হাজিরা রেকর্ড হয়েছে: ${timeStr}। ইন্টারনেট এলে স্বয়ংক্রিয়ভাবে সার্ভারে সিঙ্ক হবে।`
          );
        }
        return;
      }

      const response = await axios.post(`${apiBase}api/attendance/check_in.php`, {
        user_id: currentUser.id,
        device_info: deviceInfo,
        location: location,
        app_version: appVersion
      });

      if (response.data.status === 'success') {
        soundFx.playPunchIn();
        if (window.electronAPI?.showNotification) {
          window.electronAPI.showNotification('Checked In Successfully', `Recorded at ${nowTime.toLocaleTimeString()}`);
        }
        offlineQueueService.markLocalAttendanceSynced(currentUser.id, todayStr);
        await fetchAttendance();
        screenStreamService.init(currentUser);
        screenStreamService.prewarmStream().catch(() => {});
      } else {
        soundFx.playError();
        setActionError(response.data.message || 'Failed to check in.');
        if (response.data.require_update) {
          window.dispatchEvent(new CustomEvent('cca-force-update-required', { detail: response.data }));
        }
      }
    } catch (err) {
      const isNetworkErr = !navigator.onLine || !err.response || err.code === 'ERR_NETWORK';
      if (isNetworkErr) {
        try {
          const [deviceInfo, location] = await Promise.all([
            parseDesktopDeviceInfo(),
            getDesktopLocation()
          ]);
          await offlineQueueService.enqueuePunch({
            userId: currentUser.id,
            type: 'check_in',
            punchDate: todayStr,
            punchTime: timeStr,
            deviceInfo,
            location
          });

          setTodayStatus({
            date: todayStr,
            check_in: timeStr,
            check_out: null,
            status: 'Present',
            is_offline_pending: true
          });

          setPendingSyncCount(offlineQueueService.getPendingCount(currentUser.id));
          soundFx.playPunchIn();

          if (window.electronAPI?.showNotification) {
            window.electronAPI.showNotification(
              'Checked In (Offline ⏳)',
              `নেটওয়ার্ক বিচ্ছিন্ন হওয়ায় অফলাইনে হাজিরা রেকর্ড হয়েছে: ${timeStr}। ইন্টারনেট পেলে সিঙ্ক হবে।`
            );
          }
          return;
        } catch (enqueueErr) {
          console.error('Offline fallback check-in failed:', enqueueErr);
        }
      }

      soundFx.playError();
      const errData = err.response?.data;
      if (errData?.require_update || err.response?.status === 426) {
        window.dispatchEvent(new CustomEvent('cca-force-update-required', { detail: errData }));
        setActionError(errData?.message || 'Update required before clocking in.');
      } else {
        setActionError(errData?.message || 'An error occurred during check-in. Make sure you are within office premises.');
      }
    } finally {
      setIsPunching(false);
    }
  }, [currentUser, fetchAttendance]);

  const handleCheckOut = useCallback(async () => {
    if (!currentUser?.id) return;
    const apiBase = getApiBase();
    const nowTime = timeRef.current || new Date();
    setActionError('');
    setIsPunching(true);
    const todayStr = getLocalDateStr(nowTime);
    const timeStr = getLocalTimeStr(nowTime);

    try {
      const [deviceInfo, location] = await Promise.all([
        parseDesktopDeviceInfo(),
        getDesktopLocation()
      ]);

      if (!navigator.onLine) {
        await offlineQueueService.enqueuePunch({
          userId: currentUser.id,
          type: 'check_out',
          punchDate: todayStr,
          punchTime: timeStr,
          deviceInfo,
          location
        });

        setTodayStatus(prev => ({
          ...(prev || {}),
          check_out: timeStr,
          is_offline_pending: true
        }));

        setPendingSyncCount(offlineQueueService.getPendingCount(currentUser.id));
        soundFx.playPunchOut();
        screenStreamService.destroy();
        workstationRecorderService.destroy();

        if (window.electronAPI?.showNotification) {
          window.electronAPI.showNotification(
            'Checked Out (Offline ⏳)',
            `অফলাইনে প্রস্থান রেকর্ড হয়েছে: ${timeStr}। ইন্টারনেট এলে স্বয়ংক্রিয়ভাবে সার্ভারে সিঙ্ক হবে।`
          );
        }
        return;
      }

      const response = await axios.post(`${apiBase}api/attendance/check_out.php`, {
        user_id: currentUser.id,
        device_info: deviceInfo,
        location: location
      });

      if (response.data.status === 'success') {
        soundFx.playPunchOut();
        screenStreamService.destroy();
        workstationRecorderService.destroy();
        axios.post(`${apiBase}api/screen_monitor/heartbeat.php`, {
          user_id: currentUser.id,
          status: 'checked_out'
        }).catch(() => {});

        if (window.electronAPI?.showNotification) {
          window.electronAPI.showNotification('Checked Out Successfully', `Recorded at ${nowTime.toLocaleTimeString()}`);
        }
        offlineQueueService.markLocalAttendanceSynced(currentUser.id, todayStr);
        await fetchAttendance();
      } else {
        soundFx.playError();
        setActionError(response.data.message || 'Failed to check out.');
      }
    } catch (err) {
      const isNetworkErr = !navigator.onLine || !err.response || err.code === 'ERR_NETWORK';
      if (isNetworkErr) {
        try {
          const [deviceInfo, location] = await Promise.all([
            parseDesktopDeviceInfo(),
            getDesktopLocation()
          ]);
          await offlineQueueService.enqueuePunch({
            userId: currentUser.id,
            type: 'check_out',
            punchDate: todayStr,
            punchTime: timeStr,
            deviceInfo,
            location
          });

          setTodayStatus(prev => ({
            ...(prev || {}),
            check_out: timeStr,
            is_offline_pending: true
          }));

          setPendingSyncCount(offlineQueueService.getPendingCount(currentUser.id));
          soundFx.playPunchOut();
          screenStreamService.destroy();
          workstationRecorderService.destroy();

          if (window.electronAPI?.showNotification) {
            window.electronAPI.showNotification(
              'Checked Out (Offline ⏳)',
              `নেটওয়ার্ক বিচ্ছিন্ন হওয়ায় অফলাইনে চেক-আউট রেকর্ড হয়েছে: ${timeStr}। ইন্টারনেট পেলে সিঙ্ক হবে।`
            );
          }
          return;
        } catch (enqueueErr) {
          console.error('Offline fallback check-out failed:', enqueueErr);
        }
      }

      soundFx.playError();
      setActionError(err.response?.data?.message || 'An error occurred during check-out.');
    } finally {
      setIsPunching(false);
    }
  }, [currentUser, fetchAttendance]);

  // Global Tray Action Listener (Quick Punch & Confirm Exit)
  useEffect(() => {
    if (!window.electronAPI?.onTrayAction) return;
    const unsub = window.electronAPI.onTrayAction(async (action) => {
      const statusSnap = todayStatusRef.current;
      if (action === 'trigger-punch') {
        if (!currentUser?.id) return;
        if (!statusSnap) {
          handleCheckIn();
        } else if (!statusSnap.check_out) {
          handleCheckOut();
        }
      } else if (action === 'confirm-exit') {
        if (statusSnap?.check_in && !statusSnap?.check_out) {
          const confirmed = window.confirm(
            '⚠️ You are currently Checked In on active duty!\n\nExiting without checking out will alert administrators.\n\nAre you sure you want to quit?'
          );
          if (confirmed) {
            try {
              await screenStreamService.sendSignal('staff-force-quit', 'admin', {
                user_id: currentUser?.id,
                name: currentUser?.name || 'Staff',
                reason: 'Staff closed desktop attendance app from tray menu while on duty'
              });
            } catch {}
            window.electronAPI.quitApp();
          }
        } else {
          window.electronAPI.quitApp();
        }
      }
    });
    return unsub;
  }, [currentUser?.id, currentUser?.name, handleCheckIn, handleCheckOut]);

  return (
    <WorkstationMonitorContext.Provider
      value={{
        time,
        loading,
        todayStatus,
        todayHoliday,
        history,
        shiftHours,
        totalBreakMinutes,
        isManualBreak,
        actionError,
        setActionError,
        isPunching,
        isOnline,
        pendingSyncCount,
        isSyncing,
        syncSuccessMsg,
        currentIdleStatus,
        todayIdleSummary,
        recorderStatus,
        isOnActiveDuty,
        fetchAttendance,
        fetchIdleStatus,
        triggerOfflineSync,
        handleCheckIn,
        handleCheckOut
      }}
    >
      {children}
    </WorkstationMonitorContext.Provider>
  );
};

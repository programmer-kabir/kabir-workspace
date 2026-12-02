import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_BASE } from '../utils/api';
import { showLuxuryToast } from './LuxuryToast';
import {
  FiBell, FiCheckCircle, FiAlertTriangle, FiInfo, FiTrash2,
  FiCheck, FiVolume2, FiVolumeX, FiX, FiMessageSquare, FiClipboard
} from 'react-icons/fi';

const playNotificationSound = () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);

    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch (e) {
    console.error('Audio play error:', e);
  }
};

const formatTimeAgo = (dateString) => {
  if (!dateString) return '';
  const date = new Date(dateString);
  const now = new Date();
  const diffInSecs = Math.floor((now - date) / 1000);

  if (isNaN(diffInSecs) || diffInSecs < 60) return 'Just now';
  if (diffInSecs < 3600) return `${Math.floor(diffInSecs / 60)}m ago`;
  if (diffInSecs < 86400) return `${Math.floor(diffInSecs / 3600)}h ago`;
  return `${Math.floor(diffInSecs / 86400)}d ago`;
};

const NotificationBell = ({ portal = 'staff', setActiveTab }) => {
  const { currentUser } = useAuth();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTabFilter] = useState('all');
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      return localStorage.getItem('cca_notif_sound_enabled') !== 'false';
    } catch {
      return true;
    }
  });

  const dropdownRef = useRef(null);
  const prevUnreadCountRef = useRef(0);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (e.button !== 0) return;
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const cleanBase = (API_BASE || '').replace(/\/+$/, '');

  const fetchNotifications = async (fromRealtime = false) => {
    if (!currentUser?.id) return;
    try {
      const res = await axios.post(`${cleanBase}/api/notifications/get_notifications.php`, {
        user_id: currentUser.id,
        portal: portal
      });

      if (res.data.status === 'success') {
        const newUnreadCount = res.data.unread_count || 0;
        const newNotifications = res.data.notifications || [];

        if (!fromRealtime && newUnreadCount > prevUnreadCountRef.current && prevUnreadCountRef.current !== 0) {
          if (soundEnabled) {
            playNotificationSound();
          }
          if (newNotifications.length > 0) {
            const latest = newNotifications[0];
            const cleanTitle = (latest.title || 'নতুন নোটিফিকেশন! 🔔').replace(/^[\?\s]+/, '');
            const cleanMessage = (latest.message || '').replace(/\b\d{4,}\+?\s*minutes/gi, '5 minutes');
            showLuxuryToast({
              title: cleanTitle,
              message: cleanMessage,
              tag: latest.type === 'student_status_approved'
                ? 'Student Approved'
                : latest.type === 'student_status_rejected'
                  ? 'Request Declined'
                  : 'Notification',
              type: latest.type?.includes('reject') ? 'warning' : 'success',
              duration: 5000,
              onClick: () => handleCardClick(latest),
            });
          }
        }

        prevUnreadCountRef.current = newUnreadCount;
        setUnreadCount(newUnreadCount);
        setNotifications(newNotifications);
      }
    } catch (err) {
      // silent
    }
  };

  useEffect(() => {
    fetchNotifications();

    const handleRealtimeNotification = () => {
      fetchNotifications(true);
    };
    window.addEventListener('new-notification-received', handleRealtimeNotification);

    const interval = setInterval(() => {
      if (!document.hidden) {
        fetchNotifications(false);
      }
    }, 12000);

    return () => {
      window.removeEventListener('new-notification-received', handleRealtimeNotification);
      clearInterval(interval);
    };
  }, [currentUser?.id, portal, soundEnabled]);

  const handleMarkAsRead = async (notificationId = null, markAll = false) => {
    if (!currentUser?.id) return;
    try {
      await axios.post(`${cleanBase}/api/notifications/mark_as_read.php`, {
        user_id: currentUser.id,
        notification_id: notificationId,
        mark_all: markAll,
        portal: portal
      });
      fetchNotifications();
    } catch (err) {
      console.error('Failed to mark read:', err);
    }
  };

  const handleClearRead = async () => {
    if (!currentUser?.id) return;
    try {
      await axios.post(`${cleanBase}/api/notifications/delete_notification.php`, {
        user_id: currentUser.id,
        clear_read: true
      });
      fetchNotifications();
    } catch (err) {
      console.error('Failed to clear read notifications:', err);
    }
  };

  const handleCardClick = (notification) => {
    if (!notification.is_read) {
      handleMarkAsRead(notification.id);
    }
    setIsOpen(false);
    if (notification.action_url && setActiveTab) {
      setActiveTab(notification.action_url);
    }
  };

  const filteredNotifications = notifications.filter(n => {
    if (activeTab === 'unread') return !n.is_read;
    return true;
  });

  return (
    <div className="relative z-50 titlebar-no-drag" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-full text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-700/80 transition-all duration-200 focus:outline-none cursor-pointer active:scale-95 shrink-0"
        title="Notifications"
        aria-label="Notifications"
      >
        <FiBell size={19} />
        {unreadCount > 0 && (
          <span className="absolute top-0.5 right-0.5 flex h-4 w-4 items-center justify-center">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-rose-600 text-white text-[10px] font-black items-center justify-center">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="absolute right-0 top-full mt-2 w-96 rounded-3xl shadow-2xl border overflow-hidden z-[500] animate-in fade-in zoom-in-95 duration-150 bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          <div className="p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm text-slate-800 dark:text-white">Notifications</h3>
              {unreadCount > 0 && (
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-blue-500/10 text-blue-500 border border-blue-500/20">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  try { localStorage.setItem('cca_notif_sound_enabled', String(next)); } catch { }
                }}
                className="p-1.5 rounded-lg transition-colors hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400"
                title={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              >
                {soundEnabled ? <FiVolume2 size={16} /> : <FiVolumeX size={16} />}
              </button>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => handleMarkAsRead(null, true)}
                  className="text-xs font-semibold text-blue-500 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <FiCheck size={14} /> Mark all read
                </button>
              )}
            </div>
          </div>

          {/* Filter Tabs */}
          <div className="flex border-b border-slate-100 dark:border-slate-800 text-xs font-semibold px-4 bg-slate-50/50 dark:bg-slate-900/40">
            <button
              type="button"
              onClick={() => setActiveTabFilter('all')}
              className={`py-2.5 px-3 border-b-2 font-bold transition-colors cursor-pointer ${activeTab === 'all'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
            >
              All ({notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTabFilter('unread')}
              className={`py-2.5 px-3 border-b-2 font-bold transition-colors cursor-pointer ${activeTab === 'unread'
                ? 'border-blue-600 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {filteredNotifications.length > 0 ? (
              filteredNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleCardClick(n)}
                  className={`p-3.5 transition-colors flex items-start gap-3 cursor-pointer relative group ${!n.is_read
                    ? 'bg-blue-50/70 hover:bg-blue-100/60 dark:bg-blue-900/20 dark:hover:bg-blue-900/30'
                    : 'hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                    }`}
                >
                  {!n.is_read && (
                    <div className="absolute left-0 top-0 bottom-0 w-1 bg-blue-500 rounded-r"></div>
                  )}

                  <div className="shrink-0 mt-0.5">
                    {n.sender_avatar ? (
                      <img
                        src={`${cleanBase}/${n.sender_avatar.replace(/^\/+/, '')}`}
                        alt={n.sender_name || ''}
                        className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                      />
                    ) : (
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-xs ${n.type === 'task_assigned' ? 'bg-blue-100 text-blue-600' :
                        n.type === 'task_approved' ? 'bg-emerald-100 text-emerald-600' :
                          n.type === 'task_rejected' ? 'bg-rose-100 text-rose-600' :
                            n.type === 'comment_added' ? 'bg-purple-100 text-purple-600' :
                              'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}>
                        {n.type === 'task_assigned' ? <FiClipboard size={16} /> :
                          n.type === 'task_approved' ? <FiCheckCircle size={16} /> :
                            n.type === 'task_rejected' ? <FiAlertTriangle size={16} /> :
                              n.type === 'comment_added' ? <FiMessageSquare size={16} /> :
                                <FiInfo size={16} />}
                      </div>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {n.sender_name && (
                          <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400">
                            {n.sender_name}
                          </span>
                        )}
                        {n.priority === 'urgent' && (
                          <span className="px-1.5 py-0.2 text-[9px] font-black uppercase rounded bg-rose-100 text-rose-600">Urgent</span>
                        )}
                        {n.priority === 'high' && (
                          <span className="px-1.5 py-0.2 text-[9px] font-black uppercase rounded bg-amber-100 text-amber-600">High</span>
                        )}
                      </div>
                      <span className="text-[10px] shrink-0 font-medium text-slate-500 dark:text-slate-400">
                        {formatTimeAgo(n.created_at)}
                      </span>
                    </div>

                    <p className="text-xs font-bold leading-snug mb-1 text-slate-900 dark:text-white">
                      {(n.title || '').replace(/^[\?\s]+/, '')}
                    </p>

                    <p className="text-xs leading-relaxed whitespace-pre-line text-slate-600 dark:text-slate-300 font-medium">
                      {(n.message || '').replace(/\b\d{4,}\+?\s*minutes/gi, '5 minutes')}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-slate-400">
                <FiBell className="mx-auto mb-2 opacity-50" size={28} />
                <p className="text-xs font-medium">No notifications found</p>
              </div>
            )}
          </div>

          {notifications.some(n => n.is_read) && (
            <div className="p-3 border-t border-slate-100 dark:border-slate-800 text-center bg-slate-50/50 dark:bg-slate-900/50">
              <button
                type="button"
                onClick={handleClearRead}
                className="text-xs font-semibold text-slate-400 hover:text-rose-500 transition-colors flex items-center justify-center gap-1.5 mx-auto cursor-pointer"
              >
                <FiTrash2 size={13} /> Clear read notifications
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default NotificationBell;

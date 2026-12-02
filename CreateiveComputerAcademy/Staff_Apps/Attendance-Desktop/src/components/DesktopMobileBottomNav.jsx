import React, { useState, useEffect } from 'react';
import { FiHome, FiList, FiClock, FiMessageSquare, FiMenu, FiVideo } from 'react-icons/fi';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getApiBase } from '../utils/api';
import axios from 'axios';

const DesktopMobileBottomNav = ({
  activeTab,
  setActiveTab,
  onOpenMenu,
  isCompactMode = false,
}) => {
  const { currentUser } = useAuth();
  const { t } = useLanguage();
  const [unreadCount, setUnreadCount] = useState(0);

  const deptName = currentUser?.department_name ? currentUser.department_name.toLowerCase() : '';
  const isContentTeam = deptName.includes('content') || deptName.includes('video');

  useEffect(() => {
    if (!currentUser?.id) return;

    let isMounted = true;
    const fetchUnreadCount = async () => {
      try {
        const cleanBase = (getApiBase() || '').replace(/\/+$/, '');
        const res = await axios.post(`${cleanBase}/api/chat/get_chats.php`, {
          user_id: currentUser.id,
        });
        if (isMounted && res.data?.status === 'success') {
          const count = (res.data.chats || []).reduce(
            (total, chat) => total + (chat.unread_count || 0),
            0
          );
          setUnreadCount(count);
        }
      } catch {
        // silent
      }
    };

    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 5000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [currentUser?.id]);

  const navItems = [
    { label: t('dashboard') || 'Home', shortLabel: 'Home', path: '/', icon: <FiHome size={18} /> },
    isContentTeam
      ? { label: t('content_studio') || 'Studio', shortLabel: 'Studio', path: '/content-studio', icon: <FiVideo size={18} /> }
      : { label: t('tasks') || 'Tasks', shortLabel: 'Tasks', path: '/tasks', icon: <FiList size={18} /> },
    { label: t('message') || 'Chat', shortLabel: 'Chat', path: '/messages', icon: <FiMessageSquare size={18} />, badge: unreadCount },
    { label: t('attendance') || 'Clock-in', shortLabel: 'Punch', path: '/attendance', icon: <FiClock size={18} /> },
  ];

  const cleanActive = (activeTab || '/').split('?')[0];

  return (
    <nav
      className={`${
        isCompactMode ? 'flex' : 'lg:hidden flex'
      } shrink-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-lg border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 shadow-lg items-center justify-around select-none`}
    >
      {navItems.map((item) => {
        const isActive = cleanActive === item.path;
        return (
          <button
            key={item.path}
            type="button"
            onClick={() => setActiveTab && setActiveTab(item.path)}
            className={`relative flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all duration-200 active:scale-95 cursor-pointer ${
              isActive
                ? 'text-primary-600 dark:text-primary-400 font-extrabold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium'
            }`}
            title={item.label}
          >
            <div className="relative">
              {item.icon}
              {item.badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 bg-red-500 text-white text-[9px] font-black px-1.5 py-0.2 rounded-full ring-2 ring-white dark:ring-slate-900 animate-pulse">
                  {item.badge > 99 ? '99+' : item.badge}
                </span>
              )}
            </div>
            <span className="text-[10px] mt-0.5 tracking-tight truncate max-w-[60px]">
              {item.shortLabel}
            </span>
            {isActive && (
              <span className="absolute bottom-0 w-4 h-0.5 bg-primary-600 dark:bg-primary-400 rounded-full shadow-xs" />
            )}
          </button>
        );
      })}

      {/* Menu / Drawer Trigger */}
      <button
        type="button"
        onClick={onOpenMenu}
        className="flex flex-col items-center justify-center py-1 px-2.5 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 font-medium transition-all active:scale-95 cursor-pointer"
        title="More pages & menu"
      >
        <FiMenu size={18} />
        <span className="text-[10px] mt-0.5 tracking-tight">Menu</span>
      </button>
    </nav>
  );
};

export default DesktopMobileBottomNav;

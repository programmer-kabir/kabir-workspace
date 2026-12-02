import React, { useState, useRef, useEffect } from 'react';
import { FiSidebar, FiMenu, FiSearch, FiX, FiWifiOff, FiCoffee } from 'react-icons/fi';
import { HiSparkles } from 'react-icons/hi';
import HeaderShiftStatus from './HeaderShiftStatus';
import HeaderVideoSpoolBadge from './HeaderVideoSpoolBadge';
import HeaderClock from './HeaderClock';
import HeaderCreditBadge from './HeaderCreditBadge';
import ThemeToggle from './ThemeToggle';
import NotificationBell from './NotificationBell';
import HeaderProfileDropdown from './HeaderProfileDropdown';
import { useSearch } from '../context/SearchContext';

const DesktopHeader = ({
  isSidebarOpen,
  toggleSidebar,
  activeTab,
  setActiveTab,
  currentUser,
  onLogout,
  isCompactMode,
  onToggleCompactMode,
  onOpenCommandPalette,
  onOpenBreakModal
}) => {
  const { searchTerm, setSearchTerm } = useSearch();
  const searchInputRef = useRef(null);
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Shortcut Ctrl+K to open Command Palette, Ctrl+B to toggle sidebar
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (onOpenCommandPalette) {
          onOpenCommandPalette();
        } else {
          searchInputRef.current?.focus();
        }
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        if (toggleSidebar) toggleSidebar();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleSidebar, onOpenCommandPalette]);

  const firstName = currentUser?.name ? currentUser.name.split(' ')[0] : (currentUser?.username || 'Staff');
  const isBrandKitPage = activeTab === '/brand-kit';

  const getSearchPlaceholder = () => {
    const baseTab = (activeTab || '/').split('?')[0];
    switch (baseTab) {
      case '/tasks':
      case '/':
        return 'Search tasks (title, category, niche)...';
      case '/attendance':
        return 'Search attendance records...';
      case '/leave':
        return 'Search leave requests...';
      case '/reports':
        return 'Search reports & logs...';
      case '/messages':
        return 'Search chats & messages...';
      default:
        return 'Search in this page...';
    }
  };

  return (
    <header className="h-14 sm:h-16 bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 sm:gap-3 px-2.5 sm:px-4 lg:px-6 shadow-xs relative z-30 flex-shrink-0 select-none transition-colors duration-200">
      
      {/* Left: Drawer/Sidebar Toggle + Logo + Greeting */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-shrink-0">
        
        {/* Mobile/Compact Drawer Trigger & Desktop Sidebar Toggle Button */}
        <button
          type="button"
          onClick={toggleSidebar}
          className={`p-2 rounded-xl border transition-all duration-200 flex items-center justify-center shrink-0 shadow-xs cursor-pointer active:scale-95 group titlebar-no-drag ${
            isSidebarOpen && !isCompactMode
              ? 'bg-slate-100/80 hover:bg-slate-200/90 dark:bg-slate-800/80 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700'
              : 'bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900/50 ring-2 ring-blue-500/15'
          }`}
          title={isSidebarOpen ? 'Close menu (Ctrl+B)' : 'Open menu (Ctrl+B)'}
          aria-label="Toggle Menu"
        >
          {isCompactMode ? (
            <FiMenu size={17} />
          ) : (
            <>
              <FiMenu size={17} className="lg:hidden" />
              <FiSidebar
                size={18}
                className={`hidden lg:block transition-transform duration-300 ${
                  !isSidebarOpen
                    ? 'rotate-180 text-blue-600 dark:text-blue-400'
                    : 'text-slate-600 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'
                }`}
              />
            </>
          )}
        </button>

        {/* Show compact brand badge whenever inline sidebar is collapsed or in compact/drawer mode */}
        {(isCompactMode || !isSidebarOpen) && (
          <div className="flex items-center gap-2 pr-2 border-r border-slate-200 dark:border-slate-700 titlebar-no-drag shrink-0">
            <img src="./logo.png" alt="CCA Logo" className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg object-contain drop-shadow-xs shrink-0" />
            <h1 className="text-sm sm:text-base font-black text-slate-800 dark:text-white tracking-wide hidden sm:block">
              CCA<span className="text-primary-600 dark:text-primary-400">Staff</span>
            </h1>
          </div>
        )}

        {/* Greeting with bold blue first name (shown on xl+ so medium/sidebar-open screens stay roomy) */}
        <h2 className="hidden xl:block text-sm font-bold text-slate-800 dark:text-slate-100 truncate">
          Hi, <span className="text-blue-600 dark:text-blue-400 font-extrabold">{firstName}!</span>
        </h2>
      </div>

      {/* Center: Global Search Bar (Full View md+ only; hidden on narrow/compact viewports) */}
      {!isCompactMode && (
        <div className="hidden md:flex flex-1 min-w-[140px] max-w-xl mx-1 lg:mx-3 titlebar-no-drag">
          <div className="relative group w-full">
            <FiSearch
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 group-focus-within:text-blue-500 transition-colors pointer-events-none"
              size={15}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={getSearchPlaceholder()}
              className="w-full pl-9 pr-8 lg:pr-20 py-1.5 h-9 lg:h-10 bg-slate-100/80 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-900 focus:bg-white dark:focus:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-full text-xs font-medium text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-2xs"
            />
            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
              {searchTerm ? (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  title="Clear search"
                >
                  <FiX size={13} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (onOpenCommandPalette) onOpenCommandPalette();
                    else searchInputRef.current?.focus();
                  }}
                  className="hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 text-[10px] font-semibold text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md shadow-2xs cursor-pointer transition-colors"
                  title="Spotlight Search & Commands (Ctrl+K)"
                >
                  <span>Ctrl</span>
                  <span>K</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Right: Actions, Badges & Profile Dropdown */}
      <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">

        {/* Real-time Offline Mode Badge */}
        {!isOnline && (
          <div className="titlebar-no-drag">
            <div 
              className="flex items-center gap-1.5 px-2 py-1.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold animate-pulse shadow-xs cursor-help"
              title="ইন্টারনেট সংযোগ বিচ্ছিন্ন — অফলাইন মোডে সমস্ত পাঞ্চ, ব্রেক, টাস্ক ও সার্ভিল্যান্স কম্পিউটারে নিরাপদে সংরক্ষিত হচ্ছে"
            >
              <FiWifiOff size={13} className="text-rose-500 shrink-0" />
              <span className="hidden xl:inline">অফলাইন</span>
            </div>
          </div>
        )}

        {/* Live Shift Status Pill (hidden on narrow < 640px / compact views, shown on Full View) */}
        {!isCompactMode && (
          <div className="titlebar-no-drag hidden sm:block">
            <HeaderShiftStatus onNavigate={setActiveTab} />
          </div>
        )}

        {/* Live Surveillance & Video Spool Badge (Full View sm+ only) */}
        {!isCompactMode && (
          <div className="titlebar-no-drag hidden sm:block">
            <HeaderVideoSpoolBadge />
          </div>
        )}

        {/* Live CCA Official Server Clock */}
        <div className="titlebar-no-drag hidden xl:block">
          <HeaderClock />
        </div>

        {/* Custom Break Request Button - visible to staff with scheduled tiffin */}
        {(!currentUser?.is_manual_break && currentUser?.has_tiffin_break !== 0 && currentUser?.has_tiffin_break !== false && !(Number(currentUser?.allocated_break_minutes) > 0 && currentUser?.has_tiffin_break === 0)) && (
          <div className="titlebar-no-drag">
            <button
              type="button"
              onClick={onOpenBreakModal}
              className="hidden lg:flex items-center gap-1.5 px-2.5 xl:px-3 py-1.5 rounded-xl font-bold text-xs bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 transition-all shadow-2xs hover:shadow-sm active:scale-95 cursor-pointer"
              title="Request Personal / Emergency Break"
            >
              <FiCoffee size={13} className="text-amber-500 shrink-0" />
              <span className="hidden xl:inline">Take Break</span>
            </button>
          </div>
        )}

        {/* Brand Kit Quick Launcher */}
        <div className="titlebar-no-drag">
          <button
            type="button"
            onClick={() => setActiveTab && setActiveTab('/brand-kit')}
            className={`hidden lg:flex items-center gap-1 px-2.5 xl:px-3 py-1.5 rounded-xl font-extrabold text-xs transition-all shadow-2xs hover:shadow-xs active:scale-95 cursor-pointer ${
              isBrandKitPage
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                : 'bg-blue-500/10 hover:bg-blue-500/20 text-blue-700 dark:text-cyan-300 border border-blue-200/60 dark:border-blue-500/30'
            }`}
            title="CCA Official Brand Kit"
          >
            <HiSparkles size={13} className={`${isBrandKitPage ? 'text-amber-300' : 'text-amber-500 animate-pulse'} shrink-0`} />
            <span className="hidden xl:inline">Brand Kit</span>
          </button>
        </div>

        {/* Live Credit Wallet Badge */}
        <div className="titlebar-no-drag">
          <HeaderCreditBadge onNavigate={setActiveTab} />
        </div>

        {/* Dark/Light Theme Switcher */}
        <div className="titlebar-no-drag">
          <ThemeToggle />
        </div>

        {/* Notifications */}
        <div className="titlebar-no-drag">
          <NotificationBell portal="staff" setActiveTab={setActiveTab} />
        </div>

        <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-0.5 hidden lg:block" />

        {/* Staff Profile Quick Dropdown */}
        <div className="titlebar-no-drag">
          <HeaderProfileDropdown setActiveTab={setActiveTab} onLogout={onLogout} />
        </div>
      </div>
    </header>
  );
};

export default DesktopHeader;

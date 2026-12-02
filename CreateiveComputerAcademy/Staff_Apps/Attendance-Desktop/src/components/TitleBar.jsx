import React from 'react';
import { FiMinus, FiSquare, FiX, FiMinimize2, FiMaximize2 } from 'react-icons/fi';

const TitleBar = ({
  onLogout,
  user,
  isCompactMode = false,
  onToggleCompactMode,
  activeTabName,
  showUserControls = false,
  forceDark = false,
}) => {
  const handleMinimize = () => {
    if (window.electronAPI?.minimizeWindow) {
      window.electronAPI.minimizeWindow();
    }
  };

  const handleMaximize = () => {
    if (window.electronAPI?.maximizeWindow) {
      window.electronAPI.maximizeWindow();
    }
  };

  const handleClose = () => {
    if (window.electronAPI?.closeToTray) {
      window.electronAPI.closeToTray();
    }
  };

  return (
    <header
      className={`h-9 flex items-center justify-between gap-2 px-3 select-none titlebar-drag shrink-0 z-[60] border-b transition-colors duration-200 ${
        forceDark
          ? 'bg-slate-900 border-slate-800 text-white'
          : 'bg-slate-100/95 dark:bg-slate-950 border-slate-200/90 dark:border-slate-800/90 text-slate-700 dark:text-slate-100'
      }`}
    >
      {/* Left: Brand Logo + App Title + Active Page Badge (shrinks cleanly so right controls never clip) */}
      <div className="flex items-center gap-2 min-w-0 flex-1 overflow-hidden">
        <img src="./logo.png" alt="CCA" className="w-4 h-4 rounded object-contain shrink-0" />
        <span className="text-[11px] font-bold tracking-wide truncate">
          Creative Computer Academy &bull;{' '}
          <span className={forceDark ? 'text-sky-400' : 'text-blue-600 dark:text-sky-400'}>
            Staff Workstation
          </span>
        </span>

        {activeTabName && (
          <span
            className={`hidden sm:inline-flex items-center text-[11px] font-semibold pl-2 border-l truncate max-w-[260px] ${
              forceDark
                ? 'text-slate-400 border-slate-800'
                : 'text-slate-500 dark:text-slate-400 border-slate-300 dark:border-slate-800'
            }`}
          >
            {activeTabName}
          </span>
        )}

        {user && (
          <span className="flex h-1.5 w-1.5 relative ml-0.5 shrink-0" title="Connected">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
          </span>
        )}
      </div>

      {/* Right: Pinned Utility & Window Controls (never pushed off-screen on resize) */}
      <div className="flex items-center gap-1.5 titlebar-no-drag shrink-0">
        {user && onToggleCompactMode && (
          <button
            type="button"
            onClick={onToggleCompactMode}
            title={isCompactMode ? 'Switch to Full Workstation Suite' : 'Switch to Compact Punch Mode'}
            className={`flex items-center gap-1 text-[10px] px-2 py-1 rounded-md border transition font-bold cursor-pointer active:scale-95 ${
              isCompactMode
                ? 'bg-sky-500/15 hover:bg-sky-500/25 text-sky-600 dark:text-sky-300 border-sky-500/30'
                : forceDark
                  ? 'text-sky-400 hover:text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border-sky-500/20'
                  : 'bg-white/80 hover:bg-white dark:bg-slate-900 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
            }`}
          >
            {isCompactMode ? <FiMaximize2 size={11} /> : <FiMinimize2 size={11} />}
            <span>{isCompactMode ? 'Full View' : 'Compact'}</span>
          </button>
        )}

        {user && showUserControls && (
          <div
            className={`hidden sm:flex items-center gap-2 pr-2 border-r ${
              forceDark ? 'border-slate-800' : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <span className="text-[11px] font-bold truncate max-w-[140px]">{user.name}</span>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title="Log out"
                className="text-[10px] text-slate-400 hover:text-rose-500 px-1.5 py-0.5 rounded hover:bg-rose-500/10 transition font-semibold cursor-pointer"
              >
                Logout
              </button>
            )}
          </div>
        )}

        <div
          className={`flex items-center gap-0.5 pl-1 ${
            user && onToggleCompactMode
              ? forceDark
                ? 'border-l border-slate-800'
                : 'border-l border-slate-200 dark:border-slate-800'
              : ''
          }`}
        >
          <button
            type="button"
            onClick={handleMinimize}
            title="Minimize"
            aria-label="Minimize Window"
            className={`w-8 h-6 flex items-center justify-center rounded transition cursor-pointer ${
              forceDark
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-800'
            }`}
          >
            <FiMinus size={13} />
          </button>

          <button
            type="button"
            onClick={handleMaximize}
            title="Maximize / Restore"
            aria-label="Maximize or Restore Window"
            className={`w-8 h-6 flex items-center justify-center rounded transition cursor-pointer ${
              forceDark
                ? 'text-slate-400 hover:text-white hover:bg-slate-800'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-slate-800'
            }`}
          >
            <FiSquare size={11} />
          </button>

          <button
            type="button"
            onClick={handleClose}
            title="Minimize to System Tray"
            aria-label="Close to System Tray"
            className={`w-8 h-6 flex items-center justify-center rounded transition cursor-pointer hover:text-white hover:bg-rose-600 ${
              forceDark ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <FiX size={14} />
          </button>
        </div>
      </div>
    </header>
  );
};

export default TitleBar;

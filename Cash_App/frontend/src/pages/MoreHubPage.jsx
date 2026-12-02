import { useEffect, useState } from 'react';
import { FileBarChart2, Landmark, Settings } from 'lucide-react';
import ReportsPage from './ReportsPage';
import SettingsPage from './SettingsPage';
import VaultsPage from './VaultsPage';

export default function MoreHubPage({ initialSubTab = 'vaults' }) {
  const [subTab, setSubTab] = useState(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  return (
    <div className="space-y-4">
      <div className="flex gap-1 p-1 rounded-2xl bg-white dark:bg-[#131A22] border border-slate-200/90 dark:border-slate-800 w-fit overflow-x-auto shadow-soft">
        <button
          type="button"
          onClick={() => setSubTab('vaults')}
          className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition ${
            subTab === 'vaults'
              ? 'bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Landmark className="w-3.5 h-3.5" />
          ভল্ট ও বিল
        </button>
        <button
          type="button"
          onClick={() => setSubTab('reports')}
          className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition ${
            subTab === 'reports'
              ? 'bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <FileBarChart2 className="w-3.5 h-3.5" />
          রিপোর্ট ও অডিট
        </button>
        <button
          type="button"
          onClick={() => setSubTab('settings')}
          className={`h-9 px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition ${
            subTab === 'settings'
              ? 'bg-[#064E3B] dark:bg-emerald-500 text-white dark:text-slate-950'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Settings className="w-3.5 h-3.5" />
          সেটিংস
        </button>
      </div>

      {subTab === 'vaults' ? <VaultsPage /> : subTab === 'reports' ? <ReportsPage /> : <SettingsPage />}
    </div>
  );
}

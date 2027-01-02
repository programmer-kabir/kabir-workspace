import { Loader2, Save, Search, Settings } from 'lucide-react';
import { SelectField } from '../../../components/ui/SelectField';
import { TABS, type TabDef, type TabKey } from './businessSettingsConfig';

interface BusinessSettingsHeaderProps {
  isBn: boolean;
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  saving: boolean;
}

export function BusinessSettingsHeader({
  isBn,
  activeTab,
  setActiveTab,
  searchQuery,
  setSearchQuery,
  saving,
}: BusinessSettingsHeaderProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-500/15 px-5 py-4 shadow-2xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div
          style={{
            backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
            color: 'var(--ss-accent)',
          }}
          className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
        >
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight">
            {isBn ? 'ব্যবসার সেটিংস (Business Settings)' : 'Business Settings'}
          </h1>
          <p className="text-xs opacity-65 mt-0.5">
            {isBn
              ? 'সিস্টেমের সব ১৪টি সেটিংস সেকশন ও লাইভ থিম কনফিগার করুন'
              : 'Configure all 14 system modules, preferences & live workspace theme'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-[180px]">
          <SelectField
            size="sm"
            ariaLabel="সেটিংস সেকশন বাছাই"
            value={activeTab}
            onChange={(val) => setActiveTab(val as TabKey)}
            options={TABS.map((t) => ({
              value: t.key,
              label: `${t.num}. ${isBn ? t.labelBn : t.labelEn}`,
            }))}
          />
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 opacity-45 absolute left-3 top-2.5" />
          <input
            type="text"
            name="settings_search"
            aria-label="সেটিংস ট্যাব খুঁজুন"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              const q = e.target.value.trim().toLowerCase();
              if (q) {
                const match = TABS.find(
                  (t) =>
                    t.labelBn.toLowerCase().includes(q) ||
                    t.labelEn.toLowerCase().includes(q) ||
                    t.key.toLowerCase().includes(q)
                );
                if (match) setActiveTab(match.key);
              }
            }}
            placeholder={isBn ? 'সেটিংস ট্যাব খুঁজুন...' : 'Search settings tab...'}
            className="pl-8 pr-3 py-2 text-xs border border-slate-500/20 rounded-xl bg-white w-[190px]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          <span>{saving ? (isBn ? 'আপডেট হচ্ছে...' : 'Saving...') : isBn ? 'সেটিংস আপডেট' : 'Save Settings'}</span>
        </button>
      </div>
    </div>
  );
}

interface BusinessSettingsSidebarProps {
  isBn: boolean;
  filteredTabs: TabDef[];
  activeTab: TabKey;
  setActiveTab: (tab: TabKey) => void;
}

export function BusinessSettingsSidebar({
  isBn,
  filteredTabs,
  activeTab,
  setActiveTab,
}: BusinessSettingsSidebarProps) {
  return (
    <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-500/15 p-2.5 shadow-2xs space-y-1">
      <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider opacity-50">
        {isBn ? 'সেটিংস সেকশন (১৪টি)' : 'Configuration Sections (14)'}
      </div>

      {filteredTabs.length === 0 ? (
        <div className="py-6 px-3 text-center text-xs opacity-55">
          {isBn ? 'কোনো ট্যাব পাওয়া যায়নি' : 'No matching tab'}
        </div>
      ) : (
        filteredTabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              style={
                isActive
                  ? { backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }
                  : undefined
              }
              className={`w-full flex items-center gap-2.5 text-left px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                isActive ? 'shadow-sm' : 'hover:bg-slate-500/8 opacity-80 hover:opacity-100'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                  isActive ? 'bg-white/20' : 'bg-slate-500/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span className="truncate flex-1">{isBn ? t.labelBn : t.labelEn}</span>
              <span
                className={`text-[10px] font-mono ss-num px-1.5 py-0.5 rounded-md ${
                  isActive ? 'bg-white/20' : 'bg-slate-500/8 opacity-60'
                }`}
              >
                {t.num}
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}

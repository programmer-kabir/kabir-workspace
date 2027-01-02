import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, CheckCircle2, Loader2, Save } from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import {
  TABS,
  type BusinessSettingsData,
  type GetGroupFieldFn,
  type SetGroupFieldFn,
  type TabKey,
} from './business/businessSettingsConfig';
import {
  BusinessSettingsHeader,
  BusinessSettingsSidebar,
} from './business/BusinessSettingsChrome';
import { BusinessProfileTab } from './business/BusinessProfileTab';
import { CatalogContactPurchaseTabs } from './business/CatalogContactPurchaseTabs';
import { SalePosPaymentTabs } from './business/SalePosPaymentTabs';
import { SystemThemeTab } from './business/SystemThemeTab';
import { ExtensionsLabelsTabs } from './business/ExtensionsLabelsTabs';

export function BusinessSettingsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const { refreshMe } = useAuth();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<TabKey>('business');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam && TABS.some((t) => t.key === tabParam)) {
      setActiveTab(tabParam as TabKey);
    }
  }, [searchParams]);

  const [biz, setBiz] = useState<Record<string, unknown>>({});
  const [settings, setSettings] = useState<Record<string, Record<string, unknown>>>({});
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [accessCode, setAccessCode] = useState('');
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-business-settings'],
    queryFn: () => apiRequest<BusinessSettingsData>('/settings/business'),
  });

  useEffect(() => {
    if (data) {
      setBiz(data.business ?? {});
      setSettings(data.settings ?? {});
    }
  }, [data]);

  const setGroupField: SetGroupFieldFn = (group, key, val) => {
    setSettings((prev) => ({
      ...prev,
      [group]: { ...(prev[group] ?? {}), [key]: val },
    }));
  };

  const getGroupField: GetGroupFieldFn = (group, key, fallback) =>
    ((settings[group]?.[key] as typeof fallback | undefined) ?? fallback);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const payload = JSON.stringify({ business: biz, settings });
      if (logoFile) {
        const fd = new FormData();
        fd.append('payload', payload);
        fd.append('logo', logoFile);
        await apiRequest('/settings/business', { method: 'POST', body: fd });
        setLogoFile(null);
      } else {
        await apiRequest('/settings/business', { method: 'POST', body: payload });
      }
      await qc.invalidateQueries({ queryKey: ['admin-business-settings'] });
      await qc.invalidateQueries({ queryKey: ['admin-investor-profit-dist'] });
      await qc.invalidateQueries({ queryKey: ['admin-auth-me'] });
      await refreshMe();
      setMessage(isBn ? 'সেটিংস সফলভাবে আপডেট হয়েছে।' : 'Settings updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : isBn ? 'সেটিংস সেভ করতে ব্যর্থ হয়েছে' : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleUnlockModules = async () => {
    setUnlockError(null);
    try {
      await apiRequest('/settings/unlock-modules', {
        method: 'POST',
        body: JSON.stringify({ access_code: accessCode }),
      });
      setAccessCode('');
      await qc.invalidateQueries({ queryKey: ['admin-business-settings'] });
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : 'Invalid module access code.');
    }
  };

  const filteredTabs = TABS.filter((tabItem) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      tabItem.labelBn.toLowerCase().includes(q) ||
      tabItem.labelEn.toLowerCase().includes(q) ||
      tabItem.key.toLowerCase().includes(q)
    );
  });

  const currentTabMeta = TABS.find((t) => t.key === activeTab) ?? TABS[0];
  const CurrentTabIcon = currentTabMeta.icon;

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-500/15 p-10 text-center text-xs opacity-65">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin" />
          {isBn ? 'ব্যবসার সেটিংস লোড হচ্ছে...' : 'Loading Business Settings...'}
        </span>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-4">
      <BusinessSettingsHeader
        isBn={isBn}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        saving={saving}
      />

      {message && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <BusinessSettingsSidebar
          isBn={isBn}
          filteredTabs={filteredTabs}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        <div className="lg:col-span-9 bg-white rounded-2xl border border-slate-500/15 shadow-2xs text-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-500/12 bg-slate-500/4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--ss-accent) 12%, transparent)',
                  color: 'var(--ss-accent)',
                }}
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              >
                <CurrentTabIcon className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold flex items-center gap-2">
                  <span>{isBn ? currentTabMeta.labelBn : currentTabMeta.labelEn}</span>
                  <code className="px-1.5 py-0.2 rounded bg-slate-500/10 font-mono text-[10px] opacity-70">
                    #{currentTabMeta.num}
                  </code>
                </h2>
                <p className="text-[11px] opacity-65 mt-0.5">
                  {isBn ? currentTabMeta.descBn : currentTabMeta.descEn}
                </p>
              </div>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {activeTab === 'business' && (
              <BusinessProfileTab
                isBn={isBn}
                biz={biz}
                setBiz={setBiz}
                settings={settings}
                setSettings={setSettings}
                logoFile={logoFile}
                setLogoFile={setLogoFile}
              />
            )}

            {(activeTab === 'tax' ||
              activeTab === 'product' ||
              activeTab === 'contact' ||
              activeTab === 'purchase') && (
              <CatalogContactPurchaseTabs
                activeTab={activeTab}
                isBn={isBn}
                data={data}
                getGroupField={getGroupField}
                setGroupField={setGroupField}
              />
            )}

            {(activeTab === 'sale' ||
              activeTab === 'pos' ||
              activeTab === 'payment' ||
              activeTab === 'dashboard') && (
              <SalePosPaymentTabs
                activeTab={activeTab}
                isBn={isBn}
                data={data}
                getGroupField={getGroupField}
                setGroupField={setGroupField}
              />
            )}

            {activeTab === 'system' && (
              <SystemThemeTab
                isBn={isBn}
                getGroupField={getGroupField}
                setGroupField={setGroupField}
                onMessage={setMessage}
                onError={setError}
              />
            )}

            {(activeTab === 'prefixes' ||
              activeTab === 'reward_points' ||
              activeTab === 'modules' ||
              activeTab === 'custom_labels') && (
              <ExtensionsLabelsTabs
                activeTab={activeTab}
                isBn={isBn}
                data={data}
                getGroupField={getGroupField}
                setGroupField={setGroupField}
                accessCode={accessCode}
                setAccessCode={setAccessCode}
                unlockError={unlockError}
                onUnlockModules={handleUnlockModules}
              />
            )}
          </div>

          <div className="px-5 py-3.5 border-t border-slate-500/12 bg-slate-500/3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] opacity-60">
              {isBn
                ? 'পরিবর্তনগুলো স্থায়ী করতে "সেটিংস আপডেট" বাটনে ক্লিক করুন'
                : 'Click Save Settings to persist your changes'}
            </span>
            <button
              type="submit"
              disabled={saving}
              style={{ backgroundColor: 'var(--ss-accent)', color: 'var(--ss-sidebar-active-text)' }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? (isBn ? 'আপডেট হচ্ছে...' : 'Updating...') : isBn ? 'সেটিংস আপডেট' : 'Save Settings'}</span>
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

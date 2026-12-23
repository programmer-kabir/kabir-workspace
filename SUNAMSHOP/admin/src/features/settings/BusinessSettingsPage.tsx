import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Boxes,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  CreditCard,
  Gift,
  Globe,
  Hash,
  Info,
  LayoutDashboard,
  Loader2,
  Lock,
  MonitorSmartphone,
  Package,
  Palette,
  Percent,
  RotateCcw,
  Save,
  Search,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Tag,
  Trash2,
  Unlock,
  Upload,
  Users,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth-context';
import { THEME_PRESETS, useTheme, type ThemeConfig } from '../../lib/theme-context';
import { SelectField } from '../../components/ui/SelectField';

function InfoTip({ tip }: { tip: string }) {
  return (
    <span title={tip} className="inline-flex items-center text-sky-600 cursor-help ml-1 align-middle">
      <Info className="w-3.5 h-3.5" />
    </span>
  );
}

interface TabDef {
  key:
    | 'business'
    | 'tax'
    | 'product'
    | 'contact'
    | 'sale'
    | 'pos'
    | 'purchase'
    | 'payment'
    | 'dashboard'
    | 'system'
    | 'prefixes'
    | 'reward_points'
    | 'modules'
    | 'custom_labels';
  num: string;
  labelBn: string;
  labelEn: string;
  descBn: string;
  descEn: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TABS: TabDef[] = [
  {
    key: 'business',
    num: '01',
    labelBn: 'ব্যবসা (Business)',
    labelEn: 'Business',
    descBn: 'ব্যবসার নাম, মুদ্রা, স্টক পদ্ধতি, তারিখ ও লোগো কনফিগার করুন',
    descEn: 'Company info, currency, accounting method, date format & logo',
    icon: Building2,
  },
  {
    key: 'tax',
    num: '02',
    labelBn: 'ট্যাক্স (Tax)',
    labelEn: 'Tax',
    descBn: 'ভ্যাট/ট্যাক্স নম্বর ও ইনলাইন ট্যাক্স সেটিংস',
    descEn: 'Tax labels, registration numbers & inline line-item tax',
    icon: Percent,
  },
  {
    key: 'product',
    num: '03',
    labelBn: 'পণ্য (Product)',
    labelEn: 'Product',
    descBn: 'SKU প্রিফিক্স, ডিফল্ট ইউনিট, মেয়াদ, ব্র্যান্ড ও র‍্যাক সেটিংস',
    descEn: 'SKU prefix, default unit, expiry, categories, brands & warranty',
    icon: Package,
  },
  {
    key: 'contact',
    num: '04',
    labelBn: 'কন্টাক্ট (Contact)',
    labelEn: 'Contact',
    descBn: 'কাস্টমারদের ডিফল্ট ক্রেডিট লিমিট নির্ধারণ করুন',
    descEn: 'Default customer credit limit policy',
    icon: Users,
  },
  {
    key: 'sale',
    num: '05',
    labelBn: 'বিক্রয় (Sale)',
    labelEn: 'Sale',
    descBn: 'ডিফল্ট ডিসকাউন্ট, বিক্রয় ট্যাক্স, ওভারসেলিং ও কমিশন এজেন্ট',
    descEn: 'Default discount, sales tax, overselling & commission rules',
    icon: ShoppingCart,
  },
  {
    key: 'pos',
    num: '06',
    labelBn: 'POS Mode',
    labelEn: 'POS Mode',
    descBn: 'পয়েন্ট অফ সেল স্ক্রিনের বাটন, শর্টকাট ও ওয়েইং স্কেল সেটিংস',
    descEn: 'POS checkout toggles, receipt options & barcode weighing scale',
    icon: MonitorSmartphone,
  },
  {
    key: 'purchase',
    num: '07',
    labelBn: 'ক্রয় (Purchase)',
    labelEn: 'Purchase',
    descBn: 'ক্রয় মূল্য আপডেট, লট নম্বর ও অর্ডার রিকুইজিশন চালু করুন',
    descEn: 'Purchase pricing edits, lot tracking, PO & requisition options',
    icon: ShoppingBag,
  },
  {
    key: 'payment',
    num: '08',
    labelBn: 'পেমেন্ট (Payment)',
    labelEn: 'Payment',
    descBn: 'ক্যাশ ডিনোমিনেশন নোট ও স্ট্রিক্ট চেকিং সেটিংস',
    descEn: 'Cash drawer denominations & payment validation checks',
    icon: CreditCard,
  },
  {
    key: 'dashboard',
    num: '09',
    labelBn: 'ড্যাশবোর্ড (Dashboard)',
    labelEn: 'Dashboard',
    descBn: 'ড্যাশবোর্ডে মেয়াদোত্তীর্ণ স্টক সতর্কতা দেখানোর দিন নির্ধারণ',
    descEn: 'Configure stock expiry alert window on dashboard',
    icon: LayoutDashboard,
  },
  {
    key: 'system',
    num: '10',
    labelBn: 'সিস্টেম ও থিম',
    labelEn: 'System & Theme',
    descBn: 'টেবিল পেজিনেশন ও সাইটের লাইভ থিম কালার কাস্টমাইজ করুন',
    descEn: 'Datatable defaults, tooltips & live workspace theme colors',
    icon: Palette,
  },
  {
    key: 'prefixes',
    num: '11',
    labelBn: 'Prefixes',
    labelEn: 'Prefixes',
    descBn: 'ক্রয়, বিক্রয়, পেমেন্ট, ড্রাফট ও খরচের অটো-রেফারেন্স প্রিফিক্স',
    descEn: 'Custom reference prefixes for invoices, payments & vouchers',
    icon: Hash,
  },
  {
    key: 'reward_points',
    num: '12',
    labelBn: 'Reward Points',
    labelEn: 'Reward Points',
    descBn: 'কাস্টমার লয়্যালটি পয়েন্ট অর্জন ও রিডিম করার নিয়ম',
    descEn: 'Customer loyalty points earning & redemption thresholds',
    icon: Gift,
  },
  {
    key: 'modules',
    num: '13',
    labelBn: 'Modules',
    labelEn: 'Modules',
    descBn: 'পিন-সুরক্ষিত সিস্টেম মডিউল চালু বা বন্ধ করুন',
    descEn: 'PIN-protected feature modules enable/disable controls',
    icon: Boxes,
  },
  {
    key: 'custom_labels',
    num: '14',
    labelBn: 'Custom Labels',
    labelEn: 'Custom Labels',
    descBn: 'কাস্টম পেমেন্ট মেথড ও অতিরিক্ত ফিল্ডের নাম সেট করুন',
    descEn: 'Customize custom payment names & module custom fields',
    icon: Tag,
  },
];

type TabKey = TabDef['key'];

const POS_TOGGLE_OPTIONS: [string, string][] = [
  ['disable_pay_checkout', 'Disable Pay & Checkout'],
  ['disable_draft', 'Disable Draft'],
  ['disable_express_checkout', 'Disable Express Checkout'],
  ['hide_product_suggestion', 'Hide Product Suggestion'],
  ['hide_recent_trans', 'Hide Recent Transactions'],
  ['disable_discount', 'Disable Discount'],
  ['disable_order_tax', 'Disable Order Tax'],
  ['is_pos_subtotal_editable', 'Subtotal Editable'],
  ['disable_suspend', 'Disable Suspend Sale'],
  ['enable_transaction_date', 'Enable Transaction Date on POS'],
  ['print_invoice_on_suspend', 'Print Invoice on Suspend'],
  ['enable_service_staff_in_product_line', 'Enable Service Staff in Product Line'],
  ['is_service_staff_required', 'Service Staff Required'],
  ['disable_credit_sale_button', 'Disable Credit Sale Button'],
  ['enable_weighing_scale', 'Enable Weighing Scale'],
  ['show_invoice_scheme', 'Show Invoice Scheme'],
  ['show_invoice_layout', 'Show Invoice Layout'],
  ['show_pricing_on_product_suggesstion', 'Show Pricing on Product Suggestion'],
];

const PREFIX_FIELDS: [string, string][] = [
  ['purchase', 'ক্রয় (Purchase)'],
  ['purchase_return', 'ক্রয় ফেরত'],
  ['purchase_requisition', 'Purchase Requisition'],
  ['purchase_order', 'Purchase Order'],
  ['stock_transfer', 'Stock Transfer'],
  ['stock_adjustment', 'স্টক অ্যাডজাস্টমেন্ট'],
  ['sell_return', 'বিক্রয় ফেরত'],
  ['expenses', 'খরচ'],
  ['contacts', 'কন্টাক্ট'],
  ['purchase_payment', 'Purchase Payment'],
  ['sell_payment', 'Sell Payment'],
  ['expense_payment', 'Expense Payment'],
  ['business_location', 'ব্যবসার শাখা'],
  ['username', 'ইউজারনেম'],
  ['subscription', 'Subscription No.'],
  ['draft', 'ড্রাফট'],
  ['sales_order', 'Sales Order'],
];

const MODULE_LIST: [string, string][] = [
  ['purchases', 'Purchases'],
  ['add_sale', 'Add Sale'],
  ['pos', 'POS'],
  ['stock_transfers', 'Stock Transfers'],
  ['stock_adjustment', 'Stock Adjustment'],
  ['expenses', 'Expenses'],
  ['account', 'Account'],
  ['tables', 'Tables'],
  ['modifiers', 'Modifiers'],
  ['service_staff', 'Service Staff'],
  ['booking', 'Booking'],
  ['kitchen', 'Kitchen'],
  ['subscription', 'Subscription'],
  ['types_of_service', 'Types of Service'],
];

function ToggleCard({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <label
      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-medium cursor-pointer transition-all ${
        checked
          ? 'border-sky-500/35 bg-sky-500/8'
          : 'border-slate-500/15 bg-slate-500/3 hover:bg-slate-500/8'
      }`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="shrink-0 accent-sky-600"
      />
      <span className="leading-snug">{label}</span>
    </label>
  );
}

export function BusinessSettingsPage() {
  const { i18n } = useTranslation();
  const isBn = i18n.language === 'bn';
  const qc = useQueryClient();
  const { refreshMe } = useAuth();
  const { theme, setTheme, resetTheme } = useTheme();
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
  const [resetModalMode, setResetModalMode] = useState<'keep_investors' | 'clear_all' | null>(null);
  const [resetConfirmText, setResetConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['admin-business-settings'],
    queryFn: () =>
      apiRequest<{
        business: Record<string, unknown>;
        settings: Record<string, Record<string, unknown>>;
        modules_unlocked: boolean;
        meta: {
          units: { id: number; actual_name: string }[];
          tax_rates: { id: number; name: string; amount: string }[];
        };
      }>('/settings/business'),
  });

  useEffect(() => {
    if (data) {
      setBiz(data.business ?? {});
      setSettings(data.settings ?? {});
    }
  }, [data]);

  const setGroupField = (group: string, key: string, val: unknown) => {
    setSettings((prev) => ({
      ...prev,
      [group]: {
        ...(prev[group] ?? {}),
        [key]: val,
      },
    }));
  };

  const getGroupField = <T = unknown>(group: string, key: string, fallback: T): T =>
    ((settings[group]?.[key] as T | undefined) ?? fallback);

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

  const handleDemoReset = async () => {
    if (!resetModalMode || resetConfirmText.trim().toUpperCase() !== 'RESET') return;
    setResetting(true);
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<{ message: string }>('/settings/demo-reset', {
        method: 'POST',
        body: JSON.stringify({
          mode: resetModalMode,
          confirm_text: resetConfirmText.trim().toUpperCase(),
        }),
      });
      setResetModalMode(null);
      setResetConfirmText('');
      await qc.invalidateQueries();
      setMessage(
        resetModalMode === 'keep_investors'
          ? isBn
            ? 'ইনভেস্টর বাদে সব ডেমো ডেটা সফলভাবে ক্লিয়ার করা হয়েছে।'
            : res.message
          : isBn
            ? 'ইনভেস্টরসহ সব ডেমো ডেটা সফলভাবে ক্লিয়ার করা হয়েছে।'
            : res.message
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to clear demo data.');
    } finally {
      setResetting(false);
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
      {/* Modern Header Card */}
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
            style={{
              backgroundColor: 'var(--ss-accent)',
              color: 'var(--ss-sidebar-active-text)',
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            <span>{saving ? (isBn ? 'আপডেট হচ্ছে...' : 'Saving...') : isBn ? 'সেটিংস আপডেট' : 'Save Settings'}</span>
          </button>
        </div>
      </div>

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
        {/* Left Vertical 14-Tab Navigation Card */}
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
                      ? {
                          backgroundColor: 'var(--ss-accent)',
                          color: 'var(--ss-sidebar-active-text)',
                        }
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

        {/* Right Tab Panel */}
        <div className="lg:col-span-9 bg-white rounded-2xl border border-slate-500/15 shadow-2xs text-xs overflow-hidden">
          {/* Active Section Header Banner */}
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
            {/* 1. Business */}
            {activeTab === 'business' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="biz_name" className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'ব্যবসার নাম *' : 'Business Name *'}
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
                      <Building2 className="w-3.5 h-3.5" />
                    </span>
                    <input
                      id="biz_name"
                      name="business_name"
                      required
                      value={String(biz.name ?? '')}
                      onChange={(e) => setBiz({ ...biz, name: e.target.value })}
                      className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="biz_start_date" className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'শুরুর তারিখ (Start Date)' : 'Start Date'}
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
                      <Calendar className="w-3.5 h-3.5" />
                    </span>
                    <input
                      id="biz_start_date"
                      name="start_date"
                      type="date"
                      value={String(biz.start_date ?? '')}
                      onChange={(e) => setBiz({ ...biz, start_date: e.target.value })}
                      className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl ss-num"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="biz_profit_pct" className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'ডিফল্ট লাভের হার (%) *' : 'Default Profit Percent (%) *'}
                    <InfoTip tip="নতুন পণ্য যোগ করার সময় এই লাভের হার ডিফল্ট হিসেবে ব্যবহৃত হয়।" />
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
                      <Percent className="w-3.5 h-3.5" />
                    </span>
                    <input
                      id="biz_profit_pct"
                      name="default_profit_percent"
                      type="number"
                      step="0.01"
                      value={String(biz.default_profit_percent ?? '25')}
                      onChange={(e) => setBiz({ ...biz, default_profit_percent: e.target.value })}
                      className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl ss-num font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'মুদ্রা (Currency)' : 'Currency'}
                  </label>
                  <SelectField
                    value={String(biz.currency_code ?? 'BDT')}
                    onChange={(val) => setBiz({ ...biz, currency_code: val })}
                    icon={Coins}
                    searchable={false}
                    options={[
                      { value: 'BDT', label: 'Bangladesh - Taka (BDT ৳)' },
                      { value: 'USD', label: 'United States Dollar ($)' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'মুদ্রার চিহ্নের অবস্থান' : 'Currency Symbol Placement'}
                    <InfoTip tip="টাকার পরিমাণের আগে না পরে মুদ্রার চিহ্ন (৳) দেখানো হবে তা নির্বাচন করুন।" />
                  </label>
                  <SelectField
                    value={String(biz.currency_symbol_placement ?? 'before')}
                    onChange={(val) => setBiz({ ...biz, currency_symbol_placement: val })}
                    searchable={false}
                    options={[
                      { value: 'before', label: isBn ? 'টাকার আগে (৳ 100)' : 'Before amount (৳ 100)' },
                      { value: 'after', label: isBn ? 'টাকার পরে (100 ৳)' : 'After amount (100 ৳)' },
                    ]}
                  />
                </div>

                <div>
                  <label htmlFor="biz_time_zone" className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'টাইম জোন' : 'Time Zone'}
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
                      <Globe className="w-3.5 h-3.5" />
                    </span>
                    <input
                      id="biz_time_zone"
                      name="time_zone"
                      value={String(biz.time_zone ?? 'Asia/Dhaka')}
                      onChange={(e) => setBiz({ ...biz, time_zone: e.target.value })}
                      className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'অর্থবছর শুরুর মাস' : 'Financial Year Start Month'}
                  </label>
                  <SelectField
                    value={String(biz.fy_start_month ?? 1)}
                    onChange={(val) => setBiz({ ...biz, fy_start_month: Number(val) })}
                    searchable={false}
                    options={[
                      'জানুয়ারি / January',
                      'ফেব্রুয়ারি / February',
                      'মার্চ / March',
                      'এপ্রিল / April',
                      'মে / May',
                      'জুন / June',
                      'জুলাই / July',
                      'আগস্ট / August',
                      'সেপ্টেম্বর / September',
                      'অক্টোবর / October',
                      'নভেম্বর / November',
                      'ডিসেম্বর / December',
                    ].map((m, i) => ({ value: String(i + 1), label: m }))}
                  />
                </div>

                <div>
                  <label className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'স্টক হিসাবের পদ্ধতি *' : 'Stock Accounting Method *'}
                    <InfoTip tip="বিক্রয়ের সময় কোন ব্যাচের ক্রয়মূল্য আগে হিসাব হবে (FIFO / LIFO / AVCO) তা নির্ধারণ করে।" />
                  </label>
                  <SelectField
                    value={String(biz.accounting_method ?? 'fifo')}
                    onChange={(val) => setBiz({ ...biz, accounting_method: val })}
                    searchable={false}
                    options={[
                      { value: 'fifo', label: 'FIFO (First In First Out)' },
                      { value: 'lifo', label: 'LIFO (Last In First Out)' },
                      { value: 'avco', label: 'AVCO (Average Cost)' },
                    ]}
                  />
                </div>

                <div>
                  <label htmlFor="biz_edit_days" className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'লেনদেন এডিট করার সময় (দিন) *' : 'Transaction Edit Days *'}
                    <InfoTip tip="নির্ধারিত দিনের বেশি পুরনো বিক্রয়, ক্রয় বা খরচ এডিট/ডিলিট করা যাবে না।" />
                  </label>
                  <div className="flex">
                    <span className="inline-flex items-center px-3 border border-r-0 border-slate-500/25 rounded-l-xl bg-slate-500/6 opacity-70">
                      <Clock className="w-3.5 h-3.5" />
                    </span>
                    <input
                      id="biz_edit_days"
                      type="number"
                      value={String(biz.transaction_edit_days ?? 30)}
                      onChange={(e) => setBiz({ ...biz, transaction_edit_days: Number(e.target.value) })}
                      className="w-full px-3 py-2.5 border border-slate-500/25 rounded-r-xl ss-num font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="biz_bkash_number" className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'বিকাশ নম্বর (bKash)' : 'bKash Number'}
                  </label>
                  <input
                    id="biz_bkash_number"
                    type="text"
                    placeholder="01XXXXXXXXX"
                    value={String(settings.payment_accounts?.bkash_number ?? '')}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        payment_accounts: { ...(prev.payment_accounts ?? {}), bkash_number: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2.5 border border-slate-500/25 rounded-xl ss-num font-semibold"
                  />
                </div>

                <div>
                  <label htmlFor="biz_nagad_number" className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'নগদ নম্বর (Nagad)' : 'Nagad Number'}
                  </label>
                  <input
                    id="biz_nagad_number"
                    type="text"
                    placeholder="01XXXXXXXXX"
                    value={String(settings.payment_accounts?.nagad_number ?? '')}
                    onChange={(e) =>
                      setSettings((prev) => ({
                        ...prev,
                        payment_accounts: { ...(prev.payment_accounts ?? {}), nagad_number: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2.5 border border-slate-500/25 rounded-xl ss-num font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'তারিখের ফরম্যাট *' : 'Date Format *'}
                  </label>
                  <SelectField
                    value={String(biz.date_format ?? 'mm/dd/yyyy')}
                    onChange={(val) => setBiz({ ...biz, date_format: val })}
                    searchable={false}
                    options={[
                      { value: 'mm/dd/yyyy', label: 'mm/dd/yyyy' },
                      { value: 'dd/mm/yyyy', label: 'dd/mm/yyyy' },
                      { value: 'yyyy-mm-dd', label: 'yyyy-mm-dd' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block font-semibold opacity-80 mb-1.5">
                    {isBn ? 'সময়ের ফরম্যাট *' : 'Time Format *'}
                  </label>
                  <SelectField
                    value={String(biz.time_format ?? '24')}
                    onChange={(val) => setBiz({ ...biz, time_format: val })}
                    searchable={false}
                    options={[
                      { value: '24', label: isBn ? '২৪ ঘণ্টা (24 Hour)' : '24 Hour' },
                      { value: '12', label: isBn ? '১২ ঘণ্টা (12 Hour)' : '12 Hour' },
                    ]}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Currency Precision *</label>
                    <input
                      type="number"
                      min="0"
                      max="4"
                      value={String(biz.currency_precision ?? 2)}
                      onChange={(e) => setBiz({ ...biz, currency_precision: Number(e.target.value) })}
                      className="w-full px-3 py-2.5 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Qty Precision *</label>
                    <input
                      type="number"
                      min="0"
                      max="4"
                      value={String(biz.quantity_precision ?? 2)}
                      onChange={(e) => setBiz({ ...biz, quantity_precision: Number(e.target.value) })}
                      className="w-full px-3 py-2.5 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 lg:col-span-3 pt-1">
                  <label className="block font-semibold opacity-80 mb-2">
                    {isBn ? 'ব্যবসার লোগো আপলোড (Max 20 MB)' : 'Upload Business Logo (Max 20 MB)'}
                  </label>
                  <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-dashed border-slate-500/25 bg-slate-500/4 p-4">
                    {Boolean(biz.logo) && (
                      <div className="w-16 h-16 rounded-xl border border-slate-500/20 bg-white p-1.5 flex items-center justify-center shrink-0">
                        <img
                          src={`/${String(biz.logo)}`}
                          alt="Business logo"
                          className="max-w-full max-h-full object-contain"
                        />
                      </div>
                    )}
                    <div className="space-y-1.5 flex-1 min-w-[200px]">
                      <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-500/10 text-sky-700 hover:bg-sky-500/20 font-semibold cursor-pointer transition-colors">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{isBn ? 'লোগো ফাইল বাছাই করুন' : 'Choose Logo Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => setLogoFile(e.target.files?.[0] ?? null)}
                          className="hidden"
                        />
                      </label>
                      <p className="text-[11px] opacity-65">
                        {logoFile
                          ? `${isBn ? 'নির্বাচিত:' : 'Selected:'} ${logoFile.name}`
                          : isBn
                            ? 'PNG, JPG বা WEBP ফরম্যাট সাপোর্টেড'
                            : 'Supports PNG, JPG or WEBP'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. Tax */}
            {activeTab === 'tax' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    ['tax_label_1', 'Tax 1 Name'],
                    ['tax_number_1', 'Tax 1 No.'],
                    ['tax_label_2', 'Tax 2 Name'],
                    ['tax_number_2', 'Tax 2 No.'],
                  ].map(([k, label]) => (
                    <div key={k}>
                      <label className="block font-semibold opacity-80 mb-1.5">{label}</label>
                      <input
                        value={getGroupField('tax', k, '')}
                        onChange={(e) => setGroupField('tax', k, e.target.value)}
                        className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl"
                      />
                    </div>
                  ))}
                </div>
                <ToggleCard
                  checked={getGroupField('tax', 'enable_inline_tax', false)}
                  onChange={(v) => setGroupField('tax', 'enable_inline_tax', v)}
                  label={
                    isBn
                      ? 'ক্রয় ও বিক্রয়ের প্রতিটি পণ্যে ট্যাক্স চালু করুন (Enable inline tax)'
                      : 'Enable inline tax on purchase & sell line items'
                  }
                />
              </div>
            )}

            {/* 3. Product */}
            {activeTab === 'product' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">
                      {isBn ? 'SKU প্রিফিক্স' : 'SKU Prefix'}
                    </label>
                    <input
                      value={getGroupField('product', 'sku_prefix', '')}
                      onChange={(e) => setGroupField('product', 'sku_prefix', e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">
                      {isBn ? 'ডিফল্ট ইউনিট' : 'Default Unit'}
                    </label>
                    <SelectField
                      value={String(getGroupField('product', 'default_unit', ''))}
                      onChange={(val) => setGroupField('product', 'default_unit', val)}
                      placeholder={isBn ? 'বাছাই করুন' : 'Select unit'}
                      options={[
                        { value: '', label: isBn ? '— বাছাই করুন —' : '— Select —' },
                        ...(data?.meta.units ?? []).map((u) => ({ value: String(u.id), label: u.actual_name })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Expiry Type</label>
                    <SelectField
                      disabled={!getGroupField('product', 'enable_product_expiry', false)}
                      value={getGroupField('product', 'expiry_type', 'add_expiry')}
                      onChange={(val) => setGroupField('product', 'expiry_type', val)}
                      searchable={false}
                      options={[
                        { value: 'add_expiry', label: 'Add Expiry' },
                        { value: 'add_manufacturing', label: 'Add Manufacturing Date & Expiry Period' },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {[
                    ['enable_product_expiry', 'পণ্যের মেয়াদ চালু করুন'],
                    ['enable_sku_sequence', 'Enable SKU Sequence'],
                    ['enable_brand', 'ব্র্যান্ড চালু করুন'],
                    ['enable_category', 'ক্যাটাগরি চালু করুন'],
                    ['enable_sub_category', 'সাব-ক্যাটাগরি চালু করুন'],
                    ['enable_price_tax', 'দাম ও ট্যাক্সের তথ্য চালু করুন'],
                    ['logo_print_in_barcode', 'Logo Print In Barcode ?'],
                    ['enable_racks', 'র‍্যাক চালু করুন'],
                    ['enable_row', 'সারি চালু করুন'],
                    ['enable_product_image', 'Enable Image?'],
                    ['enable_warranty', 'Enable Warranty'],
                    ['is_product_image_required', 'Is product image required?'],
                  ].map(([k, label]) => (
                    <ToggleCard
                      key={k}
                      checked={getGroupField(
                        'product',
                        k,
                        ['enable_brand', 'enable_category', 'enable_sub_category', 'enable_price_tax'].includes(k)
                      )}
                      onChange={(v) => setGroupField('product', k, v)}
                      label={label}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 4. Contact */}
            {activeTab === 'contact' && (
              <div className="max-w-sm">
                <label className="block font-semibold opacity-80 mb-1.5">Default credit limit</label>
                <input
                  type="number"
                  step="0.01"
                  value={String(getGroupField('contact', 'default_credit_limit', ''))}
                  onChange={(e) => setGroupField('contact', 'default_credit_limit', e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl ss-num"
                />
              </div>
            )}

            {/* 5. Sale */}
            {activeTab === 'sale' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">
                      {isBn ? 'ডিফল্ট বিক্রয় ডিসকাউন্ট (%)*' : 'Default Sale Discount (%)*'}
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={String(getGroupField('sale', 'default_sale_discount', '0.00'))}
                      onChange={(e) => setGroupField('sale', 'default_sale_discount', e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">
                      {isBn ? 'ডিফল্ট বিক্রয় ট্যাক্স' : 'Default Sales Tax'}
                    </label>
                    <SelectField
                      value={String(getGroupField('sale', 'default_sales_tax', ''))}
                      onChange={(val) => setGroupField('sale', 'default_sales_tax', val)}
                      searchable={false}
                      options={[
                        { value: '', label: 'None' },
                        ...(data?.meta.tax_rates ?? []).map((tr) => ({
                          value: String(tr.id),
                          label: `${tr.name} (${tr.amount}%)`,
                        })),
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">
                      {isBn ? 'সেলস কমিশন এজেন্ট' : 'Sales Commission Agent'}
                    </label>
                    <SelectField
                      value={getGroupField('sale', 'sales_cmsn_agnt', '')}
                      onChange={(val) => setGroupField('sale', 'sales_cmsn_agnt', val)}
                      searchable={false}
                      options={[
                        { value: '', label: isBn ? 'বন্ধ করুন (Disable)' : 'Disable' },
                        { value: 'logged_in_user', label: 'Logged in user' },
                        { value: 'user', label: 'Select from user list' },
                        { value: 'cmsn_agnt', label: 'Select from commission agent list' },
                      ]}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    ['allow_overselling', 'Allow Overselling'],
                    ['sales_price_is_minimum', 'Sales price is minimum selling price'],
                    ['enable_sales_order', 'Enable Sales Order'],
                    ['is_pay_term_required', 'Is pay term required?'],
                    ['is_commission_agent_required', 'Is commission agent required?'],
                    ['enable_payment_link', 'Enable Payment Link (Razorpay / Stripe)'],
                  ].map(([k, label]) => (
                    <ToggleCard
                      key={k}
                      checked={getGroupField('sale', k, false)}
                      onChange={(v) => setGroupField('sale', k, v)}
                      label={label}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* 6. POS Mode */}
            {activeTab === 'pos' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {POS_TOGGLE_OPTIONS.map(([k, label]) => (
                    <ToggleCard
                      key={k}
                      checked={getGroupField('pos', k, false)}
                      onChange={(v) => setGroupField('pos', k, v)}
                      label={label}
                    />
                  ))}
                </div>
                <div className="border-t border-slate-500/15 pt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Weighing Prefix</label>
                    <input
                      value={getGroupField('pos', 'weighing_prefix', '')}
                      onChange={(e) => setGroupField('pos', 'weighing_prefix', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">SKU Length</label>
                    <input
                      type="number"
                      value={String(getGroupField('pos', 'weighing_sku_len', '5'))}
                      onChange={(e) => setGroupField('pos', 'weighing_sku_len', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Qty Int Length</label>
                    <input
                      type="number"
                      value={String(getGroupField('pos', 'weighing_int_len', '4'))}
                      onChange={(e) => setGroupField('pos', 'weighing_int_len', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Qty Dec Length</label>
                    <input
                      type="number"
                      value={String(getGroupField('pos', 'weighing_dec_len', '3'))}
                      onChange={(e) => setGroupField('pos', 'weighing_dec_len', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 7. Purchase */}
            {activeTab === 'purchase' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  ['enable_editing_product_from_purchase', 'Enable editing product price from purchase screen', true],
                  ['enable_purchase_status', 'ক্রয়ের স্ট্যাটাস চালু করুন', true],
                  ['enable_lot_number', 'লট নম্বর চালু করুন', false],
                  ['enable_purchase_order', 'Enable purchase order', false],
                  ['enable_purchase_requisition', 'Enable Purchase Requisition', false],
                ].map(([k, label, def]) => (
                  <ToggleCard
                    key={String(k)}
                    checked={getGroupField('purchase', String(k), Boolean(def))}
                    onChange={(v) => setGroupField('purchase', String(k), v)}
                    label={String(label)}
                  />
                ))}
              </div>
            )}

            {/* 8. Payment */}
            {activeTab === 'payment' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">
                      Cash Denominations (comma separated)
                    </label>
                    <input
                      value={getGroupField('payment', 'cash_denominations', '1000,500,200,100,50,20,10,5,2,1')}
                      onChange={(e) => setGroupField('payment', 'cash_denominations', e.target.value)}
                      className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">
                      Enable cash denomination on
                    </label>
                    <SelectField
                      value={getGroupField('payment', 'enable_cash_denomination_on', 'all_screens')}
                      onChange={(val) => setGroupField('payment', 'enable_cash_denomination_on', val)}
                      searchable={false}
                      options={[
                        { value: 'pos_screen', label: 'POS screen' },
                        { value: 'all_screens', label: 'All screens' },
                      ]}
                    />
                  </div>
                </div>
                <ToggleCard
                  checked={getGroupField('payment', 'strict_check', false)}
                  onChange={(v) => setGroupField('payment', 'strict_check', v)}
                  label="Strict cash denomination check"
                />
              </div>
            )}

            {/* 9. Dashboard */}
            {activeTab === 'dashboard' && (
              <div className="max-w-sm">
                <label className="block font-semibold opacity-80 mb-1.5">
                  View Stock Expiry Alert For (Days) *
                </label>
                <input
                  type="number"
                  min="1"
                  value={String(getGroupField('dashboard', 'stock_expiry_alert_days', 30))}
                  onChange={(e) => setGroupField('dashboard', 'stock_expiry_alert_days', Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 border border-slate-500/25 rounded-xl ss-num font-semibold"
                />
              </div>
            )}

            {/* 10. System & Dynamic Theme */}
            {activeTab === 'system' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">
                      Default Datatable Page Entries
                    </label>
                    <SelectField
                      value={String(getGroupField('system', 'default_datatable_page_entries', 25))}
                      onChange={(val) => setGroupField('system', 'default_datatable_page_entries', Number(val))}
                      searchable={false}
                      options={[25, 50, 100, 200, 500, 1000].map((n) => ({ value: String(n), label: `${n} entries` }))}
                    />
                  </div>
                  <ToggleCard
                    checked={Boolean(getGroupField<number>('system', 'enable_tooltip', 1))}
                    onChange={(v) => setGroupField('system', 'enable_tooltip', v ? 1 : 0)}
                    label={isBn ? 'সাহায্যের লেখা দেখান (Enable Tooltip)' : 'Enable Tooltip'}
                  />
                </div>

                <div className="border-t border-slate-500/15 pt-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold flex items-center gap-1.5">
                        <Palette className="w-4 h-4" style={{ color: 'var(--ss-accent)' }} />
                        <span>
                          {isBn
                            ? 'সাইট থিম ও কালার কাস্টমাইজার (Live Theme Preview)'
                            : 'Workspace Theme & Color Customizer'}
                        </span>
                      </h3>
                      <p className="text-[11px] opacity-65 mt-0.5">
                        {isBn
                          ? 'যেকোনো কালার বদলালে সাথে সাথে লাইভ প্রিভিউ হবে; স্থায়ী করতে "সেটিংস আপডেট" চাপুন।'
                          : 'Changes preview instantly; click Save Settings to persist across sessions.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        resetTheme();
                        setGroupField('system', 'theme_config', THEME_PRESETS.dark_slate.config);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-500/20 bg-slate-500/5 hover:bg-slate-500/10 text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{isBn ? 'ডিফল্ট থিম' : 'Reset Theme'}</span>
                    </button>
                  </div>

                  {/* Preset Themes */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {Object.entries(THEME_PRESETS).map(([key, preset]) => {
                      const active = theme.preset === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setTheme(preset.config);
                            setGroupField('system', 'theme_config', preset.config);
                          }}
                          style={active ? { borderColor: 'var(--ss-accent)' } : undefined}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-sky-500/8 ring-2 ring-sky-500/20'
                              : 'border-slate-500/15 hover:bg-slate-500/5'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 mb-2">
                            <span style={{ backgroundColor: preset.config.sidebarBg }} className="w-5 h-5 rounded-md border border-slate-500/25" />
                            <span style={{ backgroundColor: preset.config.sidebarActiveBg }} className="w-5 h-5 rounded-md border border-slate-500/25" />
                            <span style={{ backgroundColor: preset.config.layoutBg }} className="w-5 h-5 rounded-md border border-slate-500/25" />
                          </div>
                          <div className="font-bold text-xs">{preset.label}</div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Color Pickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {(
                      [
                        ['sidebarBg', 'Sidebar ব্যাকগ্রাউন্ড'],
                        ['sidebarText', 'Sidebar টেক্সট'],
                        ['sidebarActiveBg', 'Sidebar অ্যাক্টিভ ব্যাকগ্রাউন্ড'],
                        ['sidebarActiveText', 'Sidebar অ্যাক্টিভ টেক্সট'],
                        ['topbarBg', 'Topbar ব্যাকগ্রাউন্ড'],
                        ['topbarText', 'Topbar টেক্সট'],
                        ['layoutBg', 'লেআউট ব্যাকগ্রাউন্ড'],
                        ['cardBg', 'কার্ড ব্যাকগ্রাউন্ড'],
                        ['textPrimary', 'মূল টেক্সট কালার'],
                        ['accentColor', 'অ্যাকসেন্ট কালার'],
                      ] as [keyof ThemeConfig, string][]
                    ).map(([field, label]) => (
                      <div
                        key={field}
                        className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-500/15 bg-slate-500/4"
                      >
                        <div>
                          <div className="font-semibold">{label}</div>
                          <div className="text-[10px] font-mono opacity-60">{String(theme[field])}</div>
                        </div>
                        <input
                          type="color"
                          aria-label={label}
                          value={String(theme[field])}
                          onChange={(e) => {
                            const next: ThemeConfig = { ...theme, [field]: e.target.value, preset: 'custom' };
                            setTheme(next);
                            setGroupField('system', 'theme_config', next);
                          }}
                          className="w-9 h-7 p-0.5 rounded-lg border border-slate-500/25 cursor-pointer bg-white"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Demo / Test Data Reset (Danger Zone) */}
                <div className="border-t border-slate-500/15 pt-5">
                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-rose-700 flex items-center gap-1.5">
                        <Trash2 className="w-4 h-4" />
                        <span>
                          {isBn
                            ? 'ডেমো / টেস্ট ডেটা রিসেট (All Clear Data)'
                            : 'Demo / Test Data Reset (Danger Zone)'}
                        </span>
                      </h3>
                      <p className="text-[11px] text-rose-700/80 mt-0.5">
                        {isBn
                          ? 'ডেভ/টেস্টিং মোডে সব সেলস, পারচেজ, খরচ, প্রোডাক্ট, ক্যাটাগরি ও কন্টাক্ট মুছে একদম ফ্রেশ করতে ব্যবহার করুন। অ্যাডমিন লগইন, বিজনেস সেটিংস ও রোল অক্ষত থাকবে।'
                          : 'Clear all transactions, catalog, expenses, and contacts for fresh testing. Admin login, business settings & roles stay intact.'}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setResetConfirmText('');
                          setResetModalMode('keep_investors');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {isBn
                            ? 'সব ক্লিয়ার (ইনভেস্টর রাখুন)'
                            : 'Clear All Data (Keep Investors)'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetConfirmText('');
                          setResetModalMode('clear_all');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer shadow-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>
                          {isBn
                            ? 'সম্পূর্ণ ক্লিয়ার (ইনভেস্টরসহ)'
                            : 'Full Clear (Including Investors)'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 11. Prefixes (All 17) */}
            {activeTab === 'prefixes' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {PREFIX_FIELDS.map(([k, label]) => (
                  <div key={k}>
                    <label className="block font-semibold opacity-80 mb-1.5">{label}</label>
                    <input
                      value={getGroupField('prefixes', k, '')}
                      onChange={(e) => setGroupField('prefixes', k, e.target.value)}
                      className="w-full px-3.5 py-2 border border-slate-500/25 rounded-xl font-mono"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* 12. Reward Point Settings */}
            {activeTab === 'reward_points' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <ToggleCard
                    checked={getGroupField('reward_points', 'enable_rp', false)}
                    onChange={(v) => setGroupField('reward_points', 'enable_rp', v)}
                    label="Enable Reward Point"
                  />
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Reward Point Display Name</label>
                    <input
                      value={getGroupField('reward_points', 'rp_name', 'Reward Points')}
                      onChange={(e) => setGroupField('reward_points', 'rp_name', e.target.value)}
                      className="w-full px-3.5 py-2 border border-slate-500/25 rounded-xl"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-slate-500/15 pt-4">
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Amount spend for unit point</label>
                    <input
                      type="number"
                      step="0.01"
                      value={String(getGroupField('reward_points', 'amount_for_unit_rp', '1.00'))}
                      onChange={(e) => setGroupField('reward_points', 'amount_for_unit_rp', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Min order total (earn)</label>
                    <input
                      type="number"
                      step="0.01"
                      value={String(getGroupField('reward_points', 'min_order_total_for_rp', '1.00'))}
                      onChange={(e) => setGroupField('reward_points', 'min_order_total_for_rp', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Max points per order</label>
                    <input
                      type="number"
                      value={String(getGroupField('reward_points', 'max_rp_per_order', ''))}
                      onChange={(e) => setGroupField('reward_points', 'max_rp_per_order', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Redeem amount per unit point</label>
                    <input
                      type="number"
                      step="0.01"
                      value={String(getGroupField('reward_points', 'redeem_amount_per_unit_rp', '1.00'))}
                      onChange={(e) => setGroupField('reward_points', 'redeem_amount_per_unit_rp', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Min redeem point</label>
                    <input
                      type="number"
                      value={String(getGroupField('reward_points', 'min_redeem_point', ''))}
                      onChange={(e) => setGroupField('reward_points', 'min_redeem_point', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold opacity-80 mb-1.5">Max redeem point per order</label>
                    <input
                      type="number"
                      value={String(getGroupField('reward_points', 'max_redeem_point', ''))}
                      onChange={(e) => setGroupField('reward_points', 'max_redeem_point', e.target.value)}
                      className="w-full px-3 py-2 border border-slate-500/25 rounded-xl ss-num"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* 13. PIN-Locked Modules */}
            {activeTab === 'modules' && (
              <div className="space-y-4">
                {!data?.modules_unlocked ? (
                  <div className="max-w-md bg-amber-500/10 border border-amber-500/25 rounded-2xl p-4 space-y-3">
                    <div className="flex items-center gap-2 text-amber-800 font-bold">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>Verify the module access code to access module settings for 10 minutes.</span>
                    </div>
                    {unlockError && <div className="text-rose-600 text-xs font-medium">{unlockError}</div>}
                    <div className="flex gap-2">
                      <input
                        type="password"
                        value={accessCode}
                        onChange={(e) => setAccessCode(e.target.value)}
                        placeholder="Module access code (default: 1234)"
                        className="flex-1 px-3 py-2 border border-amber-500/30 rounded-xl bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => void handleUnlockModules()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold cursor-pointer"
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Unlock</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="inline-flex items-center gap-1.5 text-emerald-700 bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-2 rounded-xl font-semibold">
                      <Unlock className="w-3.5 h-3.5" />
                      <span>
                        {isBn
                          ? 'মডিউল সেটিংস আনলক করা আছে (১০ মিনিটের জন্য সক্রিয়)'
                          : 'Modules unlocked (active for 10 minutes)'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      {MODULE_LIST.map(([k, label]) => (
                        <ToggleCard
                          key={k}
                          checked={getGroupField('modules', k, true)}
                          onChange={(v) => setGroupField('modules', k, v)}
                          label={label}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 14. Custom Labels */}
            {activeTab === 'custom_labels' && (
              <div className="space-y-4">
                {[
                  ['Custom Payment', 'custom_payment', 7],
                  ['Contact Custom Field', 'contact_cf', 10],
                  ['Product Custom Field', 'product_cf', 4],
                  ['Location Custom Field', 'location_cf', 4],
                  ['User Custom Field', 'user_cf', 4],
                  ['Purchase Custom Field', 'purchase_cf', 4],
                  ['Sell Custom Field', 'sell_cf', 4],
                  ['Sale Shipping Custom Field', 'shipping_cf', 5],
                ].map(([title, prefix, count]) => (
                  <div
                    key={String(prefix)}
                    className="rounded-xl border border-slate-500/15 bg-slate-500/3 p-3.5 space-y-2.5"
                  >
                    <h3 className="font-bold text-xs opacity-85">{title}</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {Array.from({ length: Number(count) }, (_, i) => {
                        const fieldKey = `${prefix}_${i + 1}`;
                        return (
                          <input
                            key={fieldKey}
                            placeholder={`${title} ${i + 1}`}
                            value={getGroupField('custom_labels', fieldKey, '')}
                            onChange={(e) => setGroupField('custom_labels', fieldKey, e.target.value)}
                            className="px-3 py-2 border border-slate-500/20 rounded-xl bg-white"
                          />
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Panel Footer Save Bar */}
          <div className="px-5 py-3.5 border-t border-slate-500/12 bg-slate-500/3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] opacity-60">
              {isBn
                ? 'পরিবর্তনগুলো স্থায়ী করতে "সেটিংস আপডেট" বাটনে ক্লিক করুন'
                : 'Click Save Settings to persist your changes'}
            </span>
            <button
              type="submit"
              disabled={saving}
              style={{
                backgroundColor: 'var(--ss-accent)',
                color: 'var(--ss-sidebar-active-text)',
              }}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm hover:opacity-90 disabled:opacity-60 transition-opacity cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{saving ? (isBn ? 'আপডেট হচ্ছে...' : 'Updating...') : isBn ? 'সেটিংস আপডেট' : 'Save Settings'}</span>
            </button>
          </div>
        </div>
      </div>

      {resetModalMode && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  {resetModalMode === 'keep_investors'
                    ? isBn
                      ? 'সব ডেটা ক্লিয়ার করবেন? (ইনভেস্টর থাকবে)'
                      : 'Clear All Data (Keep Investors)?'
                    : isBn
                      ? 'ইনভেস্টরসহ সম্পূর্ণ ডেটা ক্লিয়ার করবেন?'
                      : 'Full Clear (Including Investors)?'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {resetModalMode === 'keep_investors'
                    ? isBn
                      ? 'সব সেলস, পারচেজ, রিটার্ন, খরচ, প্রোডাক্ট, ক্যাটাগরি, ব্র্যান্ড, সাপ্লায়ার ও সাধারণ কাস্টমার মুছে যাবে। তবে ইনভেস্টর অ্যাকাউন্ট ও তাদের কাস্টমার প্রোফাইল থাকবে (বকেয়া ব্যালেন্স ০ হবে)।'
                      : 'All sales, purchases, returns, expenses, products, categories, brands, suppliers & regular customers will be deleted. Investors and their customer profiles will be kept with 0 balance.'
                    : isBn
                      ? 'ইনভেস্টর ও তাদের KYC/পেমেন্টসহ সব সেলস, পারচেজ, খরচ, প্রোডাক্ট, ক্যাটাগরি ও কন্টাক্ট স্থায়ীভাবে মুছে যাবে। শুধু অ্যাডমিন, সেটিংস ও Walk-In Customer থাকবে।'
                      : 'All investors (including KYC/payments), sales, purchases, expenses, products, categories & contacts will be permanently deleted. Only Admin, settings & Walk-In Customer remain.'}
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {isBn ? 'নিশ্চিত করতে নিচে RESET লিখুন:' : 'Type RESET to confirm:'}
              </label>
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="RESET"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-rose-500/30"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={resetting}
                onClick={() => {
                  setResetModalMode(null);
                  setResetConfirmText('');
                }}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={resetting || resetConfirmText.trim().toUpperCase() !== 'RESET'}
                onClick={handleDemoReset}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {resetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                <span>
                  {resetting
                    ? isBn
                      ? 'ক্লিয়ার হচ্ছে...'
                      : 'Clearing...'
                    : isBn
                      ? 'নিশ্চিত ক্লিয়ার করুন'
                      : 'Confirm Clear'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import Pusher from 'pusher-js';
import {
  ArrowLeft,
  Bell,
  CreditCard,
  Globe,
  Landmark,
  LayoutDashboard,
  LogOut,
  ShoppingBag,
  ShoppingCart,
  User as UserIcon,
} from 'lucide-react';
import { UserAvatar, computeInitials } from './components/UserAvatar';
import { API_BASE, getUserToken, setDevApiTarget, getDevApiTarget, isDevMode, userApi } from './lib/api';
import { AuthProvider, useAuth } from './lib/auth';
import { LangProvider, useLang } from './lib/i18n';
import { ToastProvider, useToast } from './lib/toast';
import { DuesTab } from './pages/DuesTab';
import { InvestorTab } from './pages/InvestorTab';
import { extractProductIdFromPath } from './components/store/storeTypes';
import { LoginPage } from './pages/LoginPage';
import { OrderTab } from './pages/OrderTab';
import { OverviewTab } from './pages/OverviewTab';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { ProfileTab } from './pages/ProfileTab';
import { PublicLandingPage } from './pages/PublicLandingPage';
import { PurchasesTab } from './pages/PurchasesTab';
import { ShopPage } from './pages/ShopPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function PortalShell() {
  const {
    user,
    roles,
    contactId,
    investorId,
    isApprovedInvestor,
    loading,
    logout,
  } = useAuth();
  const { lang, toggleLang, t } = useLang();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement | null>(null);
  const langRef = useRef(lang);

  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  useEffect(() => {
    const pusherKey = String(import.meta.env.VITE_PUSHER_KEY ?? '').trim();
    const pusherCluster = String(import.meta.env.VITE_PUSHER_CLUSTER ?? 'ap2').trim() || 'ap2';
    const token = getUserToken();
    if (!user?.id || !pusherKey || !token) return;

    const pusher = new Pusher(pusherKey, {
      cluster: pusherCluster,
      authEndpoint: `${API_BASE}/portal/pusher-auth.php`,
      auth: { headers: { Authorization: `Bearer ${token}` } },
    });
    const channelName = `private-sunamshop-user-${user.id}`;
    const channel = pusher.subscribe(channelName);
    channel.bind('notification', (payload: { title_bn?: string; title_en?: string; message_bn?: string; message_en?: string }) => {
      void qc.invalidateQueries({ queryKey: ['user-notifications'] });
      void qc.invalidateQueries({ queryKey: ['portal-purchases'] });
      void qc.invalidateQueries({ queryKey: ['portal-overview'] });
      void qc.invalidateQueries({ queryKey: ['portal-dues'] });
      const isBn = langRef.current === 'bn';
      const title = isBn ? (payload?.title_bn || payload?.title_en || 'New Notification') : (payload?.title_en || payload?.title_bn || 'New Notification');
      const message = isBn ? (payload?.message_bn || payload?.message_en || '') : (payload?.message_en || payload?.message_bn || '');
      showToast(title, { tone: 'success', message, durationMs: 5000 });
    });
    return () => {
      channel.unbind_all();
      pusher.unsubscribe(channelName);
      pusher.disconnect();
    };
  }, [qc, user?.id, showToast]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const notifQuery = useQuery({
    queryKey: ['user-notifications'],
    queryFn: () =>
      userApi<{
        notifications: Array<{
          id: number;
          type: string;
          title_bn: string;
          title_en: string;
          message_bn: string;
          message_en: string;
          link: string | null;
          is_read: number;
          is_broadcast?: boolean;
          created_at: string;
        }>;
        unread_count: number;
      }>('/portal/notifications.php'),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });

  const broadcastStorageKey = user?.id ? `sunamshop_read_broadcasts_${user.id}` : '';
  const [readBroadcastIds, setReadBroadcastIds] = useState<number[]>([]);

  useEffect(() => {
    if (!broadcastStorageKey) {
      setReadBroadcastIds([]);
      return;
    }
    try {
      const raw = localStorage.getItem(broadcastStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setReadBroadcastIds(Array.isArray(parsed) ? parsed.map(Number).filter(Boolean) : []);
    } catch {
      setReadBroadcastIds([]);
    }
  }, [broadcastStorageKey]);

  const notificationsWithRead = useMemo(() => {
    return (notifQuery.data?.notifications ?? []).map((n) => ({
      ...n,
      is_read: n.is_broadcast && readBroadcastIds.includes(n.id) ? 1 : n.is_read,
    }));
  }, [notifQuery.data?.notifications, readBroadcastIds]);

  const unreadNotifCount = useMemo(
    () => notificationsWithRead.filter((n) => n.is_read === 0).length,
    [notificationsWithRead]
  );

  const persistBroadcastRead = (ids: number[]) => {
    if (!broadcastStorageKey) return;
    const unique = Array.from(new Set(ids)).slice(-100);
    setReadBroadcastIds(unique);
    try {
      localStorage.setItem(broadcastStorageKey, JSON.stringify(unique));
    } catch {
      // ignore storage quota errors
    }
  };

  const markNotifRead = async (id?: number, isBroadcast?: boolean) => {
    if (id && isBroadcast) {
      persistBroadcastRead([...readBroadcastIds, id]);
      return;
    }
    if (!id) {
      const bIds = notificationsWithRead
        .filter((n) => n.is_broadcast && n.is_read === 0)
        .map((n) => n.id);
      if (bIds.length > 0) {
        persistBroadcastRead([...readBroadcastIds, ...bIds]);
      }
    }
    try {
      await userApi('/portal/notifications.php', {
        method: 'POST',
        body: JSON.stringify(id ? { action: 'mark_read', id } : { action: 'mark_all_read' }),
      });
      await qc.invalidateQueries({ queryKey: ['user-notifications'] });
    } catch {
      // ignore
    }
  };

  const TAB_TO_PATH: Record<string, string> = {
    overview: '/dashboard',
    order: '/dashboard/order',
    purchases: '/dashboard/purchases',
    dues: '/dashboard/dues',
    investor: '/dashboard/investor',
    profile: '/dashboard/profile',
  };
  const PATH_TO_TAB: Record<string, string> = {
    '/dashboard': 'overview',
    '/dashboard/overview': 'overview',
    '/dashboard/order': 'order',
    '/dashboard/purchases': 'purchases',
    '/dashboard/dues': 'dues',
    '/dashboard/investor': 'investor',
    '/dashboard/profile': 'profile',
    '/overview': 'overview',
    '/order': 'order',
    '/purchases': 'purchases',
    '/dues': 'dues',
    '/investor': 'investor',
    '/profile': 'profile',
  };

  const [activeTab, setActiveTabState] = useState(() => {
    const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
    if (cleanPath.startsWith('/product/')) return 'order';
    return PATH_TO_TAB[cleanPath] || 'overview';
  });

  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);

  const openInvoice = (invoiceId: number) => {
    setSelectedInvoiceId(invoiceId);
    setActiveTab('purchases');
  };

  const setActiveTab = (tabId: string) => {
    setActiveTabState(tabId);
    const targetPath = TAB_TO_PATH[tabId] || '/';
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
  };

  useEffect(() => {
    const onPopState = () => {
      const cleanPath = window.location.pathname.replace(/\/+$/, '') || '/';
      if (cleanPath.startsWith('/product/')) {
        setActiveTabState('order');
        return;
      }
      setActiveTabState(PATH_TO_TAB[cleanPath] || 'overview');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const showCustomer = roles.includes('customer') || contactId !== null;
  const showInvestor = roles.includes('investor') || investorId !== null;

  const duesDotQuery = useQuery({
    queryKey: ['portal-dues'],
    queryFn: () => userApi<{ summary?: { net_due?: number } }>('/portal/dues.php'),
    enabled: Boolean(user && showCustomer),
    staleTime: 60_000,
  });
  const hasDue = Number(duesDotQuery.data?.summary?.net_due ?? 0) > 0;

  // Full desktop sidebar tabs
  const desktopTabs = useMemo(() => {
    const list = [
      { id: 'overview', label: t('overview'), icon: LayoutDashboard },
      { id: 'order', label: t('order'), icon: ShoppingCart },
    ];
    if (showCustomer) {
      list.push({ id: 'purchases', label: t('purchases'), icon: ShoppingBag });
      list.push({ id: 'dues', label: t('dues'), icon: CreditCard });
    }
    if (showInvestor) {
      list.push({ id: 'investor', label: t('investor'), icon: Landmark });
    }
    list.push({ id: 'profile', label: t('profile'), icon: UserIcon });
    return list;
  }, [showCustomer, showInvestor, t]);

  // Clean 5-tab mobile bottom nav (never cramped on 360px APK screens)
  const mobileTabs = useMemo(() => {
    const list = [
      { id: 'overview', label: t('overview'), icon: LayoutDashboard },
      { id: 'order', label: t('order'), icon: ShoppingCart },
    ];
    if (showCustomer) {
      list.push({ id: 'purchases', label: t('ordersNav'), icon: ShoppingBag });
    }
    if (showInvestor) {
      list.push({ id: 'investor', label: t('investor'), icon: Landmark });
    }
    list.push({ id: 'profile', label: t('profile'), icon: UserIcon });
    return list;
  }, [showCustomer, showInvestor, t]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
          Loading SunamShop Portal...
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  const currentTabObj = desktopTabs.find((tb) => tb.id === activeTab) ?? desktopTabs[0];
  const currentTab = currentTabObj.id;
  const initials = computeInitials(user.first_name, user.last_name);
  const isOrdersGroup = currentTab === 'purchases' || currentTab === 'dues';

  const RoleBadges = ({ compact = false }: { compact?: boolean }) => (
    <div className="flex flex-nowrap items-center gap-1 whitespace-nowrap">
      {showCustomer && (
        <span
          className={`rounded-full bg-[#106030]/10 font-semibold text-[#106030] ring-1 ring-[#106030]/20 whitespace-nowrap ${
            compact ? 'px-1.5 py-0.5 text-[9.5px]' : 'px-2.5 py-0.5 text-[11px]'
          }`}
        >
          {t('customerBadge')}
        </span>
      )}
      {showInvestor && (
        <span
          className={`rounded-full font-semibold ring-1 whitespace-nowrap ${
            isApprovedInvestor
              ? 'bg-emerald-50 text-emerald-700 ring-emerald-200/80'
              : 'bg-amber-50 text-amber-700 ring-amber-200/80'
          } ${compact ? 'px-1.5 py-0.5 text-[9.5px]' : 'px-2.5 py-0.5 text-[11px]'}`}
        >
          {isApprovedInvestor ? t('investorBadge') : t('investorRoleBadge')}
        </span>
      )}
    </div>
  );

  return (
    <div className="ss-canvas flex min-h-screen text-slate-900">
      {/* Ultra-clean Crisp White Sticky Desktop Sidebar */}
      <aside className="ss-sidebar-dark hidden w-64 shrink-0 flex-col border-r border-[#E5EBE7] text-[#18201C] lg:sticky lg:top-0 lg:flex lg:h-screen">
        <div className="border-b border-[#E5EBE7] px-5 py-4 space-y-3">
          <a
            href="/"
            title="Go to SunamShop Storefront"
            className="flex items-center justify-center py-1 hover:opacity-90 transition"
          >
            <img src="/favicon.png" alt="SunamShop" className="h-10 w-auto object-contain" />
          </a>
          <a
            href="/"
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#106030]/20 bg-[#F2F6F3] px-3 py-2 text-[11.5px] font-bold text-[#106030] hover:bg-[#106030] hover:text-white transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'মূল শপে ফিরে যান' : 'Back to Store'}</span>
          </a>
        </div>

        <div className="px-5 pt-5 pb-2 text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#8A9790]">
          Navigation
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3">
          {desktopTabs.map((tab) => {
            const Icon = tab.icon;
            const active = currentTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`group flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition-all duration-150 cursor-pointer ${
                  active
                    ? 'ss-nav-active text-white'
                    : 'text-[#3F4B44] hover:bg-[#F2F6F3] hover:text-[#106030]'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-[#F4F6F5] text-[#5E6B64] group-hover:bg-white group-hover:text-[#106030]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span>{tab.label}</span>
                {tab.id === 'dues' && hasDue && (
                  <span className="ml-auto h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white shadow-xs" />
                )}
                {active && !(tab.id === 'dues' && hasDue) && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#F89810]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[#E5EBE7] p-3.5 bg-[#FAFBFB]">
          <div className="mb-2.5 flex items-center gap-3 rounded-2xl border border-[#E5EBE7] bg-white p-2.5 shadow-2xs">
            <UserAvatar
              photoName={user.profile_photo}
              initials={initials}
              name={user.first_name}
              className="h-9 w-9 rounded-xl"
              fallbackClassName="bg-gradient-to-br from-[#106030] to-[#2E9A46] text-white shadow-xs"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-extrabold text-[#18201C]">
                {user.first_name} {user.last_name ?? ''}
              </div>
              <div className="mt-1 flex items-center gap-1">
                {showCustomer && (
                  <span className="rounded-full bg-[#106030]/10 px-1.5 py-0.5 text-[9.5px] font-bold text-[#106030] ring-1 ring-[#106030]/20">
                    {t('customerBadge')}
                  </span>
                )}
                {showInvestor && (
                  <span className="rounded-full bg-[#F89810]/15 px-1.5 py-0.5 text-[9.5px] font-bold text-[#B46906] ring-1 ring-[#F89810]/30">
                    {isApprovedInvestor ? '★' : ''} {t('investorRoleBadge')}
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5EBE7] bg-white px-3 py-2 text-xs font-bold text-[#5E6B64] transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {t('logout')}
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Frosted Glass Top Header */}
        <header className="ss-glass sticky top-0 z-30 border-b">
          <div className="flex items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <UserAvatar
                photoName={user.profile_photo}
                initials={initials}
                name={user.first_name}
                className="h-9 w-9 rounded-xl lg:hidden"
                fallbackClassName="bg-gradient-to-br from-slate-900 to-indigo-900 text-white shadow-md"
              />
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                  {currentTabObj.label}
                </h1>
                <div className="mt-0.5 flex flex-wrap items-center gap-1.5 lg:hidden">
                  <RoleBadges compact />
                </div>
                <p className="hidden text-xs text-slate-500 lg:block">
                  {user.first_name} · {user.phone || user.username}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isDevMode && (
                <div className="hidden items-center rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-[10px] font-bold sm:inline-flex">
                  <button
                    type="button"
                    onClick={() => setDevApiTarget('local')}
                    className={`rounded-lg px-2 py-1 transition ${
                      getDevApiTarget() === 'local'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Local
                  </button>
                  <button
                    type="button"
                    onClick={() => setDevApiTarget('live')}
                    className={`rounded-lg px-2 py-1 transition ${
                      getDevApiTarget() === 'live'
                        ? 'bg-emerald-600 text-white shadow-2xs'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Live
                  </button>
                </div>
              )}
              <div className="hidden lg:flex">
                <RoleBadges />
              </div>
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
              >
                <Globe className="h-3.5 w-3.5 text-indigo-600" />
                {lang === 'bn' ? 'EN' : 'বাং'}
              </button>
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((p) => !p)}
                  title={lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}
                  aria-label={lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}
                  className="relative inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 shadow-2xs transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                >
                  <Bell className="h-4 w-4" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white ring-2 ring-white">
                      {unreadNotifCount}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="fixed inset-x-3 top-16 z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[400px]">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                      <span className="text-xs font-extrabold text-slate-800">
                        {lang === 'bn' ? 'নোটিফিকেশন' : 'Notifications'}
                      </span>
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void markNotifRead()}
                          className="text-[11px] font-bold text-indigo-600 hover:underline"
                        >
                          {lang === 'bn' ? 'সব পঠিত করুন' : 'Mark all read'}
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                      {notificationsWithRead.length === 0 ? (
                        <div className="p-6 text-center text-xs text-slate-400">
                          {lang === 'bn' ? 'কোনো নোটিফিকেশন নেই' : 'No notifications'}
                        </div>
                      ) : (
                        notificationsWithRead.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              if (!n.is_read) void markNotifRead(n.id, n.is_broadcast);
                              setNotifOpen(false);
                              if (n.link && PATH_TO_TAB[n.link]) {
                                setActiveTab(PATH_TO_TAB[n.link]);
                              }
                            }}
                            className={`w-full px-4 py-3 text-left transition hover:bg-slate-50 ${
                              n.is_read === 0 ? 'bg-indigo-50/40' : ''
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span
                                  className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                    n.type === 'payment'
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : n.type === 'status'
                                        ? 'bg-indigo-100 text-indigo-700'
                                        : 'bg-amber-100 text-amber-800'
                                  }`}
                                >
                                  {n.type}
                                </span>
                                <span className="text-xs font-bold text-slate-900 truncate">
                                  {lang === 'bn' ? n.title_bn : n.title_en}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-[10px] text-slate-400">
                                  {n.created_at ? n.created_at.slice(11, 16) : ''}
                                </span>
                                {n.is_read === 0 && (
                                  <span className="h-2 w-2 rounded-full bg-indigo-600" />
                                )}
                              </div>
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              {lang === 'bn' ? n.message_bn : n.message_en}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center justify-center rounded-xl border border-slate-200 bg-white p-1.5 text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 lg:hidden"
                title={t('logout')}
                aria-label={t('logout')}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Mobile Segmented Switcher inside Orders (Invoices vs Dues & Payments) */}
          {isOrdersGroup && showCustomer && (
            <div className="px-4 pb-2.5 lg:hidden">
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('purchases')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    currentTab === 'purchases'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  {t('invoices')}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('dues')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    currentTab === 'dues'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600'
                  }`}
                >
                  {t('dues')}
                </button>
              </div>
            </div>
          )}
        </header>

        <main className="ss-fade-up w-full flex-1 p-3.5 pb-28 sm:p-6 sm:pb-28 lg:p-8 lg:pb-10">
          {currentTab === 'overview' && (
            <OverviewTab onSelectTab={setActiveTab} onOpenInvoice={openInvoice} />
          )}
          {currentTab === 'order' && <OrderTab onOrderSuccess={() => setActiveTab('purchases')} />}
          {currentTab === 'purchases' && (
            <PurchasesTab
              onReorder={() => setActiveTab('order')}
              initialSelectedId={selectedInvoiceId}
              onClearInitialSelected={() => setSelectedInvoiceId(null)}
            />
          )}
          {currentTab === 'dues' && <DuesTab />}
          {currentTab === 'investor' && <InvestorTab />}
          {currentTab === 'profile' && <ProfileTab />}
        </main>

        {/* Floating 3D Glass Mobile Bottom Dock */}
        <nav className="ss-dock-3d fixed inset-x-3 bottom-3 z-40 flex items-center justify-around rounded-[26px] px-1.5 py-2 lg:hidden">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active =
              currentTab === tab.id || (tab.id === 'purchases' && currentTab === 'dues');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-1 text-[10px] font-bold transition-all ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div
                  className={`relative flex h-8 w-12 items-center justify-center rounded-2xl transition-all ${
                    active ? 'ss-nav-active text-white -translate-y-0.5' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.id === 'purchases' && hasDue && (
                    <span
                      aria-label="Due balance pending"
                      className="absolute right-2 top-1 h-2 w-2 rounded-full bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.95)] ring-2 ring-slate-900"
                    />
                  )}
                </div>
                <span className="truncate max-w-[64px]">{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

function RootRouter() {
  const { user, loading } = useAuth();
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname.replace(/\/+$/, '') || '/' : '/'
  );

  const navigate = (path: string) => {
    const clean = path.replace(/\/+$/, '') || '/';
    if (window.location.pathname !== clean) {
      window.history.pushState(null, '', clean);
    }
    setPathname(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname.replace(/\/+$/, '') || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!loading && user && (pathname === '/login' || pathname === '/register')) {
      window.history.replaceState(null, '', '/dashboard');
      setPathname('/dashboard');
    }
  }, [loading, user, pathname]);

  // Public storefront on "/" — NO login required!
  if (pathname === '/') {
    return <PublicLandingPage onNavigate={navigate} />;
  }

  // Dedicated full-width catalog on "/shop" — NO login required!
  if (pathname === '/shop') {
    return <ShopPage onNavigate={navigate} />;
  }

  // Public Single Product Details page: /product/:slug-:id or /product/:id
  const matchedProdId = extractProductIdFromPath(pathname);
  if (matchedProdId !== null) {
    return <ProductDetailsPage productId={matchedProdId} onNavigate={navigate} />;
  }

  // Dedicated Login / Register page
  if (pathname === '/login' || pathname === '/register') {
    if (loading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900" />
        </div>
      );
    }
    return user ? <PortalShell /> : <LoginPage />;
  }

  // Everything else (/dashboard, /dashboard/*, /order, /purchases, etc.) requires login
  return <PortalShell />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LangProvider>
        <ToastProvider>
          <AuthProvider>
            <RootRouter />
          </AuthProvider>
        </ToastProvider>
      </LangProvider>
    </QueryClientProvider>
  );
}

export default App;

import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronRight,
  Clock,
  FileText,
  ShoppingBag,
  ShoppingCart,
} from 'lucide-react';
import type { AlertTabKey } from './dashboardTypes';

interface DashboardAlertTabsBarProps {
  isBn: boolean;
  activeAlertTab: AlertTabKey;
  setActiveAlertTab: (k: AlertTabKey) => void;
  counts: {
    stockAlert: number;
    purchaseDues: number;
    salesDues: number;
    stockExpiry: number;
    quotations: number;
  };
}

export function DashboardAlertTabsBar({
  isBn,
  activeAlertTab,
  setActiveAlertTab,
  counts,
}: DashboardAlertTabsBarProps) {
  const alertTabs = [
    {
      key: 'stock_alert' as const,
      label: isBn ? 'কম স্টক অ্যালার্ট' : 'Low Stock Alert',
      hint: isBn ? 'স্টক রিস্টক প্রয়োজন' : 'Needs restock',
      count: counts.stockAlert,
      icon: AlertTriangle,
      iconClass: 'bg-rose-500/15 text-rose-600',
      activeBadgeClass: 'bg-rose-500 text-white',
      viewTo: '/reports/product-stock-alert',
    },
    {
      key: 'purchase_dues' as const,
      label: isBn ? 'ক্রয়ের বকেয়া' : 'Purchase Due',
      hint: isBn ? 'সাপ্লায়ার বাকি বিল' : 'Supplier payables',
      count: counts.purchaseDues,
      icon: ShoppingBag,
      iconClass: 'bg-amber-500/15 text-amber-600',
      activeBadgeClass: 'bg-amber-500 text-white',
      viewTo: '/purchases',
    },
    {
      key: 'sales_dues' as const,
      label: isBn ? 'বিক্রয়ের বকেয়া' : 'Sales Due',
      hint: isBn ? 'কাস্টমার পাওনা বিল' : 'Customer receivables',
      count: counts.salesDues,
      icon: ShoppingCart,
      iconClass: 'bg-sky-500/15 text-sky-600',
      activeBadgeClass: 'bg-sky-500 text-white',
      viewTo: '/sells',
    },
    {
      key: 'stock_expiry' as const,
      label: isBn ? 'মেয়াদোত্তীর্ণ সতর্কতা' : 'Expiry Alert',
      hint: isBn ? 'শীঘ্রই মেয়াদ শেষ' : 'Expiring lots',
      count: counts.stockExpiry,
      icon: Clock,
      iconClass: 'bg-orange-500/15 text-orange-600',
      activeBadgeClass: 'bg-orange-500 text-white',
      viewTo: '/reports/stock-report',
    },
    {
      key: 'quotations' as const,
      label: isBn ? 'কোটেশনসমূহ' : 'Quotations',
      hint: isBn ? 'চলমান কোটেশন' : 'Open quotes',
      count: counts.quotations,
      icon: FileText,
      iconClass: 'bg-indigo-500/15 text-indigo-600',
      activeBadgeClass: 'bg-indigo-500 text-white',
      viewTo: '/sells/quotations',
    },
  ];
  const currentTabMeta = alertTabs.find((tMeta) => tMeta.key === activeAlertTab) ?? alertTabs[0];

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold tracking-tight">
            {isBn ? 'সতর্কতা ও বকেয়া কেন্দ্র' : 'Alerts & Action Center'}
          </h2>
          <p className="text-[11px] opacity-60">
            {isBn
              ? 'স্টক, মেয়াদ, সাপ্লায়ার-কাস্টমার বাকি ও কোটেশনের তাৎক্ষণিক তালিকা'
              : 'Live overview of low stock, supplier & customer dues, expiry & quotes'}
          </p>
        </div>
        <Link
          to={currentTabMeta.viewTo}
          style={{ color: 'var(--ss-accent)' }}
          className="inline-flex items-center gap-1 text-xs font-semibold hover:underline shrink-0"
        >
          <span>{isBn ? 'সব দেখুন' : 'View All'}</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {alertTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeAlertTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveAlertTab(tab.key)}
              style={
                active
                  ? {
                      borderColor: 'var(--ss-accent)',
                      backgroundColor: 'var(--ss-card-bg)',
                    }
                  : undefined
              }
              className={`relative text-left rounded-xl p-3 border transition-all cursor-pointer flex items-center justify-between gap-2.5 ${
                active
                  ? 'border-2 shadow-sm ring-2 ring-blue-500/10'
                  : 'border-slate-500/15 bg-slate-500/5 hover:bg-slate-500/10 hover:border-slate-500/25'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                    active ? tab.activeBadgeClass : tab.iconClass
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold leading-tight truncate">{tab.label}</div>
                  <div className="text-[10.5px] opacity-60 truncate mt-0.5">{tab.hint}</div>
                </div>
              </div>
              <span
                style={
                  active
                    ? {
                        backgroundColor: 'var(--ss-accent)',
                        color: 'var(--ss-sidebar-active-text)',
                      }
                    : undefined
                }
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ss-num shrink-0 ${
                  active ? '' : 'bg-slate-500/12 opacity-80'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>
    </>
  );
}

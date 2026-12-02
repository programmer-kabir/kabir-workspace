import React from 'react';
import {
  LayoutDashboard,
  ShoppingBag,
  Layers,
  Store,
  Warehouse,
  Receipt,
  Sliders,
  Truck,
  LogOut,
} from 'lucide-react';
import { AdminUser } from '../context/AdminAuthContext';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  pendingOrdersCount?: number;
  user: AdminUser;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  pendingOrdersCount = 0,
  user,
  onLogout,
}) => {
  const menuItems = [
    { id: 'dashboard', label: 'ড্যাশবোর্ড (Dashboard)', icon: LayoutDashboard },
    {
      id: 'orders',
      label: 'লাইভ অর্ডার (Live Orders)',
      icon: ShoppingBag,
      badge: pendingOrdersCount > 0 ? String(pendingOrdersCount) : undefined,
    },
    { id: 'products', label: 'পণ্য ও ক্যাটাগরি (Catalog)', icon: Layers },
    { id: 'sourcing', label: 'বাজার সোর্সিং (Sourcing)', icon: Store },
    { id: 'inventory', label: 'ইনভেন্টরি ও ক্রয় (Inventory)', icon: Warehouse },
    { id: 'delivery', label: 'ডেলিভারি ও জোন (Logistics)', icon: Truck },
    { id: 'finance', label: 'আয়-ব্যয় ও প্রফিট (Finance)', icon: Receipt },
    { id: 'settings', label: 'সেটিংস ও অডিট লগ (Settings)', icon: Sliders },
  ];

  const initials = (user.full_name || 'SA')
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col flex-shrink-0 min-h-screen print:hidden">
      <div className="h-16 flex items-center gap-3 px-6 border-b border-slate-800">
        <div className="w-8 h-8 rounded-lg bg-emerald-500 text-white font-bold flex items-center justify-center text-lg shadow-sm">
          স
        </div>
        <div>
          <span className="font-bold text-white text-base tracking-tight block leading-tight">
            সুনাম শপ <span className="text-emerald-400 text-xs">Admin</span>
          </span>
          <span className="text-[10px] text-slate-400 block font-sans">
            Sunamganj Operations
          </span>
        </div>
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon size={18} className={isActive ? 'text-white' : 'text-slate-400'} />
                <span className="text-left">{item.label}</span>
              </div>
              {item.badge && (
                <span
                  className={`text-[11px] px-2 py-0.5 rounded-full font-bold font-sans ${
                    isActive ? 'bg-white text-emerald-700' : 'bg-amber-500 text-white'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-800 bg-slate-950/40 space-y-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-xs font-bold text-emerald-400 font-sans">
            {initials || 'SA'}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-white truncate">{user.full_name}</p>
            <p className="text-[10px] text-slate-400 truncate font-sans">
              {user.role_name} ({user.phone})
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-rose-600/90 text-slate-300 hover:text-white text-xs font-bold flex items-center justify-center gap-2 transition"
        >
          <LogOut size={14} /> লগআউট করুন
        </button>
      </div>
    </aside>
  );
};

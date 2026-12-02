import React, { useEffect, useState } from 'react';
import {
  TrendingUp,
  ShoppingBag,
  Clock,
  AlertTriangle,
  DollarSign,
  Users,
  Store,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { adminFetch, formatBDT } from '../services/api';

interface DashboardProps {
  refreshSignal: number;
  onNavigate: (tab: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ refreshSignal, onNavigate }) => {
  const [stats, setStats] = useState<any>(null);
  const [pendingSourcing, setPendingSourcing] = useState<any[]>([]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      adminFetch('/admin/dashboard/stats'),
      adminFetch('/admin/sourcing/pending?status=PENDING'),
      adminFetch('/admin/orders?limit=5'),
    ])
      .then(([statRes, srcRes, ordRes]) => {
        if (statRes.success) setStats(statRes.data);
        if (srcRes.success && Array.isArray(srcRes.data)) setPendingSourcing(srcRes.data);
        if (ordRes.success && Array.isArray(ordRes.data)) setRecentOrders(ordRes.data);
      })
      .finally(() => setLoading(false));
  }, [refreshSignal]);

  if (loading) {
    return (
      <div className="p-16 flex justify-center text-emerald-600">
        <Loader2 size={32} className="animate-spin" />
      </div>
    );
  }

  const cards = [
    {
      title: 'আজকের বিক্রয় (Today Sales)',
      value: formatBDT(stats?.today_sales),
      sub: `চলতি মাস: ${formatBDT(stats?.monthly_revenue)}`,
      icon: DollarSign,
      color: 'text-emerald-600',
      bg: 'bg-emerald-50',
    },
    {
      title: 'আজকের অর্ডার (Today Orders)',
      value: `${stats?.today_orders ?? 0} টি`,
      sub: `মোট পেন্ডিং অর্ডার: ${stats?.pending_orders ?? 0} টি`,
      icon: ShoppingBag,
      color: 'text-blue-600',
      bg: 'bg-blue-50',
    },
    {
      title: 'আজকের গ্রস প্রফিট (Gross Profit)',
      value: formatBDT(stats?.gross_profit),
      sub: 'বিক্রয়মূল্য - ক্রয়মূল্য (COGS)',
      icon: TrendingUp,
      color: 'text-teal-600',
      bg: 'bg-teal-50',
    },
    {
      title: 'আজকের নিট লাভ (Net Profit)',
      value: formatBDT(stats?.net_profit),
      sub: `চলতি মাস নিট: ${formatBDT(stats?.monthly_net_profit)}`,
      icon: Clock,
      color: 'text-indigo-600',
      bg: 'bg-indigo-50',
    },
    {
      title: 'লো-স্টক পণ্য (Low Stock)',
      value: `${stats?.low_stock_items ?? 0} টি`,
      sub: 'মজুদ রিঅর্ডার সীমার নিচে',
      icon: AlertTriangle,
      color: 'text-rose-600',
      bg: 'bg-rose-50',
    },
    {
      title: 'নিবন্ধিত গ্রাহক (Customers)',
      value: `${stats?.total_customers ?? 0} জন`,
      sub: `সকালের বাজার সংগ্রহ বাকি: ${stats?.pending_sourcing ?? 0} টি`,
      icon: Users,
      color: 'text-purple-600',
      bg: 'bg-purple-50',
    },
  ];

  return (
    <div className="p-6 sm:p-8 space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {cards.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={idx}
              className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm flex items-center justify-between"
            >
              <div>
                <p className="text-xs font-semibold text-gray-500">{stat.title}</p>
                <h3 className="text-2xl font-black text-gray-900 mt-1 font-sans">{stat.value}</h3>
                <p className="text-[11px] text-gray-400 mt-1">{stat.sub}</p>
              </div>
              <div
                className={`w-12 h-12 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center flex-shrink-0`}
              >
                <Icon size={24} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Morning Bazaar Sourcing Queue */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                <Store size={18} className="text-amber-600" />
                <span>সকালের বাজার সংগ্রহ তালিকা (Local Sourcing)</span>
              </h3>
              <p className="text-xs text-gray-500">তাজা মাছ, মাংস ও সবজির পেন্ডিং সংগ্রহ</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sourcing')}
              className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 hover:bg-amber-200 transition flex items-center gap-1"
            >
              <span>{pendingSourcing.length}টি বাকি</span>
              <ArrowRight size={12} />
            </button>
          </div>

          {pendingSourcing.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">
              এই মুহূর্তে কোনো পেন্ডিং বাজার সংগ্রহ নেই।
            </p>
          ) : (
            <div className="space-y-3">
              {pendingSourcing.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="p-3 bg-gray-50 rounded-xl flex items-center justify-between text-xs"
                >
                  <div>
                    <strong className="block text-gray-900">
                      {item.product_name_bn} — {item.ordered_quantity} {item.unit}
                    </strong>
                    <span className="text-gray-500 font-sans">
                      অর্ডার #{item.order_number} ({item.customer_name})
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded bg-blue-100 text-blue-700 font-semibold text-[11px]">
                    {item.bazaar_location}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Orders Queue */}
        <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-gray-900 text-base flex items-center gap-2">
                <ShoppingBag size={18} className="text-emerald-600" />
                <span>সাম্প্রতিক অর্ডারসমূহ (Recent Orders)</span>
              </h3>
              <p className="text-xs text-gray-500">সর্বশেষ আসা কাস্টমার অর্ডার</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('orders')}
              className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 hover:bg-emerald-200 transition flex items-center gap-1"
            >
              <span>সব অর্ডার দেখুন</span>
              <ArrowRight size={12} />
            </button>
          </div>

          {recentOrders.length === 0 ? (
            <p className="text-xs text-gray-400 py-8 text-center">এখনো কোনো অর্ডার আসেনি।</p>
          ) : (
            <div className="space-y-3">
              {recentOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3 bg-gray-50 rounded-xl flex items-center justify-between text-xs"
                >
                  <div>
                    <strong className="block text-gray-900 font-sans">
                      #{ord.order_number} — {ord.customer_name}
                    </strong>
                    <span className="text-gray-500">{ord.zone_name_bn}</span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-gray-900 font-sans block">
                      {formatBDT(ord.final_adjusted_amount || ord.total_amount)}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-700 font-bold text-[10px]">
                      {ord.order_status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

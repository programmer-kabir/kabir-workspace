import { useState, useEffect } from 'react';
import { AdminAuthProvider, useAdminAuth } from './context/AdminAuthContext';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { LoginPage } from './pages/LoginPage';
import { Dashboard } from './pages/Dashboard';
import { OrdersPage } from './pages/OrdersPage';
import { ProductsPage } from './pages/ProductsPage';
import { SourcingPage } from './pages/SourcingPage';
import { InventoryPage } from './pages/InventoryPage';
import { DeliveryLogisticsPage } from './pages/DeliveryLogisticsPage';
import { FinancePage } from './pages/FinancePage';
import { SettingsPage } from './pages/SettingsPage';
import { RiderPortal } from './pages/RiderPortal';
import { adminFetch } from './services/api';

function AdminPortalShell() {
  const { user, isHydrated, logout } = useAdminAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [orderQuickSearch, setOrderQuickSearch] = useState('');
  const [badges, setBadges] = useState({ pendingOrders: 0, pendingSourcing: 0 });

  useEffect(() => {
    if (!user || Number(user.role_id) === 4) return;
    adminFetch('/admin/dashboard/stats').then((res) => {
      if (res.success && res.data) {
        setBadges({
          pendingOrders: Number(res.data.pending_orders || 0),
          pendingSourcing: Number(res.data.pending_sourcing || 0),
        });
      }
    });
  }, [user, refreshSignal]);

  if (!isHydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 text-sm text-gray-500">
        অ্যাডমিন পোর্টাল লোড হচ্ছে...
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  // Dedicated mobile-first Rider Portal for DELIVERY_STAFF (role_id = 4)
  if (Number(user.role_id) === 4) {
    return <RiderPortal user={user} onLogout={logout} />;
  }

  const tabTitles: Record<string, string> = {
    dashboard: 'অপারেশনস ড্যাশবোর্ড (Overview)',
    orders: 'লাইভ অর্ডার ও স্কেল ওজন ব্যবস্থাপনা (Orders)',
    products: 'পণ্য ক্যাটালগ ও ক্যাটাগরি (Catalog)',
    sourcing: 'লোকাল বাজার সংগ্রহ ও সাপ্লায়ার (Sourcing)',
    inventory: 'ইনভেন্টরি, স্টক অডিট ও ক্রয় (Inventory)',
    delivery: 'ডেলিভারি জোন, রাইডার ডিসপ্যাচ ও COD (Logistics)',
    finance: 'আয়-ব্যয় ও লাভ-ক্ষতি হিসাব (Finance & PnL)',
    settings: 'সিস্টেম সেটিংস ও অডিট লগ (Settings)',
  };

  return (
    <div className="flex min-h-screen bg-slate-100">
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        pendingOrdersCount={badges.pendingOrders}
        user={user}
        onLogout={logout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title={tabTitles[activeTab] || 'ড্যাশবোর্ড'}
          pendingSourcingCount={badges.pendingSourcing}
          onRefresh={() => setRefreshSignal((s) => s + 1)}
          onQuickSearch={(q) => {
            setOrderQuickSearch(q);
            setActiveTab('orders');
          }}
        />

        <main className="flex-1 overflow-y-auto">
          {activeTab === 'dashboard' && (
            <Dashboard refreshSignal={refreshSignal} onNavigate={setActiveTab} />
          )}
          {activeTab === 'orders' && (
            <OrdersPage initialSearch={orderQuickSearch} refreshSignal={refreshSignal} />
          )}
          {activeTab === 'products' && <ProductsPage refreshSignal={refreshSignal} />}
          {activeTab === 'sourcing' && <SourcingPage refreshSignal={refreshSignal} />}
          {activeTab === 'inventory' && <InventoryPage refreshSignal={refreshSignal} />}
          {activeTab === 'delivery' && <DeliveryLogisticsPage refreshSignal={refreshSignal} />}
          {activeTab === 'finance' && <FinancePage refreshSignal={refreshSignal} />}
          {activeTab === 'settings' && <SettingsPage refreshSignal={refreshSignal} />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AdminAuthProvider>
      <AdminPortalShell />
    </AdminAuthProvider>
  );
}

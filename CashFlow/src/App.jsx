import React, { useState, Suspense, lazy } from 'react';
import { useAuth } from './context/AuthContext';
import { useCashFlow } from './context/CashFlowContext';
import { useLock } from './context/LockContext';
import { useAlert } from './context/AlertContext';
import LoginPage from './pages/LoginPage';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import DashboardPage from './pages/DashboardPage';
import QuickEntryModal from './components/modals/QuickEntryModal';
import PinSetupModal from './components/modals/PinSetupModal';
import InDisplayLockScreen from './components/InDisplayLockScreen';
import MobileBottomNav from './components/MobileBottomNav';

const TransactionsPage = lazy(() => import('./pages/TransactionsPage'));
const CashInPage = lazy(() => import('./pages/CashInPage'));
const CashOutPage = lazy(() => import('./pages/CashOutPage'));
const LoanManagerPage = lazy(() => import('./pages/LoanManagerPage'));
const ShopCreditPage = lazy(() => import('./pages/ShopCreditPage'));
const PeoplePage = lazy(() => import('./pages/PeoplePage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const WalletManagerPage = lazy(() => import('./pages/WalletManagerPage'));

function App() {
  const { currentUser, loading, logout } = useAuth();
  const { activeTab } = useCashFlow();
  const { isPinLocked, unlockApp, lockNow, pendingPinReset, clearPendingPinReset, updatePin, hasPin } = useLock();
  const { showToast } = useAlert();

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [quickEntryOpen, setQuickEntryOpen] = useState(false);
  const [quickEntryType, setQuickEntryType] = useState('cash_out');
  const [quickEntryLocked, setQuickEntryLocked] = useState(false);

  const handleOpenQuickEntry = (type = 'cash_out', options = {}) => {
    setQuickEntryType(type);
    setQuickEntryLocked(!!options.locked);
    setQuickEntryOpen(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f17] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white text-2xl font-bold animate-pulse shadow-md">
            ৳
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Loading CashFlow...</p>
        </div>
      </div>
    );
  }

  // If not logged in, show Auth Login Screen
  if (!currentUser) {
    return <LoginPage />;
  }

  // If PIN or Biometric lock is active on this device
  if (isPinLocked) {
    return (
      <InDisplayLockScreen
        onUnlock={unlockApp}
        onLogout={logout}
      />
    );
  }

  // Render main application
  return (
    <div className="min-h-screen bg-[#f8fafc] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 flex transition-colors duration-200">
      {/* Sidebar */}
      <Sidebar
        mobileOpen={mobileSidebarOpen}
        setMobileOpen={setMobileSidebarOpen}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          setMobileOpen={setMobileSidebarOpen}
          onOpenQuickEntry={() => handleOpenQuickEntry('cash_out')}
          onLockApp={lockNow}
        />

        <main className="flex-1 p-3.5 sm:p-6 lg:p-8 pb-24 md:pb-8 w-full">
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-20">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-bold animate-pulse shadow-md">
                  ৳
                </div>
              </div>
            }
          >
            {activeTab === 'dashboard' && (
              <DashboardPage onOpenQuickEntry={handleOpenQuickEntry} />
            )}
            {activeTab === 'wallets' && (
              <WalletManagerPage />
            )}
            {activeTab === 'transactions' && (
              <TransactionsPage onOpenQuickEntry={handleOpenQuickEntry} />
            )}
            {activeTab === 'cash_in' && (
              <CashInPage onOpenQuickEntry={handleOpenQuickEntry} />
            )}
            {activeTab === 'cash_out' && (
              <CashOutPage onOpenQuickEntry={handleOpenQuickEntry} />
            )}
            {activeTab === 'loans' && (
              <LoanManagerPage onOpenQuickEntry={handleOpenQuickEntry} />
            )}
            {activeTab === 'shops' && (
              <ShopCreditPage />
            )}
            {activeTab === 'contacts' && (
              <PeoplePage />
            )}
            {activeTab === 'reports' && (
              <ReportsPage />
            )}
            {activeTab === 'categories' && (
              <CategoriesPage />
            )}
            {activeTab === 'settings' && (
              <SettingsPage />
            )}
          </Suspense>
        </main>
      </div>

      {/* Native Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        onOpenQuickEntry={handleOpenQuickEntry}
        onOpenMenu={() => setMobileSidebarOpen(true)}
      />

      {/* Global Quick Entry Modal */}
      <QuickEntryModal
        isOpen={quickEntryOpen}
        onClose={() => setQuickEntryOpen(false)}
        defaultType={quickEntryType}
        locked={quickEntryLocked}
      />

      {/* Post-Password-Login New PIN Setup Modal (when user clicked Forgot PIN) */}
      <PinSetupModal
        isOpen={pendingPinReset}
        hasExistingPin={hasPin}
        onClose={() => {
          clearPendingPinReset();
          showToast('আপনি চাইলে পরে Settings থেকেও নতুন পিন সেট করতে পারবেন।', 'info');
        }}
        onSavePin={(newPin) => {
          updatePin(newPin);
          showToast('নতুন ৪-ডিজিট পিন সফলভাবে সেট করা হয়েছে! 🔐', 'success');
        }}
      />
    </div>
  );
}

export default App;

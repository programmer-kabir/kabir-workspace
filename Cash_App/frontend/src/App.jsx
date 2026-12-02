import { useState } from 'react';
import AppShell from './components/layout/AppShell';
import OnboardingWizardModal from './components/modals/OnboardingWizardModal';
import PinLockModal from './components/modals/PinLockModal';
import QuickEntrySheet from './components/modals/QuickEntrySheet';
import ReconcileModal from './components/modals/ReconcileModal';
import TransactionModal from './components/modals/TransactionModal';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { PrivacyProvider } from './context/PrivacyContext';
import { ThemeProvider } from './context/ThemeContext';
import LoansAndBakiPage from './pages/LoansAndBakiPage';
import LoginRegisterPage from './pages/LoginRegisterPage';
import MonitorBoardPage from './pages/MonitorBoardPage';
import MoreHubPage from './pages/MoreHubPage';
import PartyDetailPage from './pages/PartyDetailPage';
import ReportsPage from './pages/ReportsPage';
import SettingsPage from './pages/SettingsPage';
import TransactionsPage from './pages/TransactionsPage';
import VaultsPage from './pages/VaultsPage';

function AppContent() {
  const { user, loading, pinUnlocked, needsOnboarding } = useAuth();
  const [activeTab, setActiveTab] = useState('monitor');
  const [selectedPartyId, setSelectedPartyId] = useState(null);
  const [moreInitialSubTab, setMoreInitialSubTab] = useState('vaults');
  const [quickOpen, setQuickOpen] = useState(false);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [txInitialMode, setTxInitialMode] = useState('expense');
  const [editingTx, setEditingTx] = useState(null);
  const [reconcileOpen, setReconcileOpen] = useState(false);
  const [reconcileWalletId, setReconcileWalletId] = useState(null);
  const [refreshTick, setRefreshTick] = useState(0);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F9] dark:bg-[#0B0F14] text-slate-600 dark:text-slate-300 flex items-center justify-center text-sm font-medium">
        My Cash লোড হচ্ছে...
      </div>
    );
  }

  if (!user) {
    return <LoginRegisterPage />;
  }

  const openTxModal = (mode = 'expense', txToEdit = null) => {
    setEditingTx(txToEdit);
    setTxInitialMode(mode);
    setTxModalOpen(true);
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab !== 'loans') {
      setSelectedPartyId(null);
    }
  };

  return (
    <>
      {user.has_pin && !pinUnlocked && <PinLockModal />}
      {needsOnboarding && <OnboardingWizardModal />}

      <AppShell
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onQuickAdd={() => setQuickOpen(true)}
      >
        {activeTab === 'monitor' && (
          <MonitorBoardPage
            refreshTrigger={refreshTick}
            onNavigate={(tab) => {
              if (tab === 'more') setMoreInitialSubTab('settings');
              handleTabChange(tab);
            }}
            onQuickAdd={() => setQuickOpen(true)}
            onOpenTxModal={(mode) => openTxModal(mode)}
            onOpenReconcile={(wid) => {
              setReconcileWalletId(wid || null);
              setReconcileOpen(true);
            }}
            onOpenParty={(pid) => {
              setSelectedPartyId(pid);
              setActiveTab('loans');
            }}
          />
        )}
        {activeTab === 'transactions' && (
          <TransactionsPage
            refreshTrigger={refreshTick}
            onOpenNew={(mode) => openTxModal(mode)}
            onEditTx={(tx) => openTxModal(tx.tx_type, tx)}
          />
        )}
        {activeTab === 'loans' && (
          selectedPartyId ? (
            <PartyDetailPage
              partyId={selectedPartyId}
              onBack={() => setSelectedPartyId(null)}
            />
          ) : (
            <LoansAndBakiPage
              onSelectParty={(id) => setSelectedPartyId(id)}
              onOpenVaults={() => {
                setMoreInitialSubTab('vaults');
                handleTabChange('vaults');
              }}
            />
          )
        )}
        {activeTab === 'vaults' && <VaultsPage />}
        {activeTab === 'reports' && <ReportsPage />}
        {activeTab === 'settings' && <SettingsPage />}
        {activeTab === 'more' && <MoreHubPage initialSubTab={moreInitialSubTab} />}
      </AppShell>

      <QuickEntrySheet
        open={quickOpen}
        onClose={() => setQuickOpen(false)}
        onNavigate={handleTabChange}
        onOpenTxModal={(mode) => openTxModal(mode)}
      />

      <TransactionModal
        open={txModalOpen}
        initialMode={txInitialMode}
        editingTx={editingTx}
        onClose={() => {
          setTxModalOpen(false);
          setEditingTx(null);
        }}
        onSaved={() => setRefreshTick((n) => n + 1)}
      />

      <ReconcileModal
        open={reconcileOpen}
        initialWalletId={reconcileWalletId}
        onClose={() => setReconcileOpen(false)}
        onSaved={() => setRefreshTick((n) => n + 1)}
      />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <PrivacyProvider>
          <AuthProvider>
            <AppContent />
          </AuthProvider>
        </PrivacyProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WorkspaceProvider, useWorkspace } from './context/WorkspaceContext';
import { WelcomePage } from './pages/WelcomePage';
import { AppShell } from './components/AppShell';
import { OverviewPage } from './pages/OverviewPage';
import { TransactionsPage } from './pages/TransactionsPage';
import { SubscriptionsPage } from './pages/SubscriptionsPage';
import { BudgetsPage } from './pages/BudgetsPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { WhatIfPage } from './pages/WhatIfPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { TransactionModal } from './components/modals/TransactionModal';
import { BankSimulationModal } from './components/modals/BankSimulationModal';
import { GuestImportModal } from './components/modals/GuestImportModal';
import { ToastStack } from './components/ToastStack';
import { RippleHost } from './components/ui/RippleHost';
import { AuthCelebrationOverlay } from './components/ui/AuthMascotScene';
import { usePrefersReducedMotion } from './components/ui/usePrefersReducedMotion';

const AppRouter: React.FC = () => {
  const {
    mode,
    user,
    activePage,
    quickAddOpen,
    setQuickAddOpen,
    editingTransaction,
    setEditingTransaction,
    bankModalOpen,
    setBankModalOpen,
  } = useWorkspace();

  const reducedMotion = usePrefersReducedMotion();
  const prevModeRef = useRef(mode);
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    const prev = prevModeRef.current;
    prevModeRef.current = mode;
    if (prev === 'welcome' && mode === 'cloud' && !reducedMotion) {
      setShowCelebration(true);
      const timer = window.setTimeout(() => setShowCelebration(false), 780);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [mode, reducedMotion]);

  if (mode === 'welcome') {
    return (
      <>
        <WelcomePage />
        <ToastStack />
      </>
    );
  }

  return (
    <>
      <AppShell>
        {activePage === 'overview' && <OverviewPage />}
        {activePage === 'transactions' && <TransactionsPage />}
        {activePage === 'subscriptions' && <SubscriptionsPage />}
        {activePage === 'budgets' && <BudgetsPage />}
        {activePage === 'analytics' && <AnalyticsPage />}
        {activePage === 'whatif' && <WhatIfPage />}
        {activePage === 'profile' && <ProfilePage />}
        {activePage === 'settings' && <SettingsPage />}
      </AppShell>

      <TransactionModal
        open={quickAddOpen}
        editing={editingTransaction}
        onClose={() => {
          setQuickAddOpen(false);
          setEditingTransaction(null);
        }}
      />

      <BankSimulationModal open={bankModalOpen} onClose={() => setBankModalOpen(false)} />
      <GuestImportModal />
      <ToastStack />
      {showCelebration && (
        <AuthCelebrationOverlay
          title={`You're in${user?.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}!`}
          subtitle="Syncing your money era..."
        />
      )}
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <WorkspaceProvider>
        <RippleHost />
        <AppRouter />
      </WorkspaceProvider>
    </ErrorBoundary>
  );
}

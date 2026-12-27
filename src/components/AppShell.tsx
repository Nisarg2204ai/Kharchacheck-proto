import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  CheckCircle2,
  Cloud,
  CloudOff,
  LayoutDashboard,
  ListOrdered,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  PiggyBank,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import { AppPage } from '../types/finance';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatDisplayDate } from '../lib/finance/dates';
import { formatINR } from '../lib/finance/currency';
import { readSidebarCollapsed, writeSidebarCollapsed } from '../lib/storage/localAdapter';
import { ProfileAvatar } from './ui/ProfileAvatar';

interface NavItem {
  id: AppPage;
  label: string;
  icon: React.FC<{ className?: string }>;
}

interface NavGroup {
  id: string;
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'main',
    label: 'Main',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'transactions', label: 'Transactions', icon: ListOrdered },
      { id: 'subscriptions', label: 'Subscriptions', icon: CalendarClock },
      { id: 'budgets', label: 'Budgets', icon: PiggyBank },
    ],
  },
  {
    id: 'insights',
    label: 'Insights',
    items: [
      { id: 'analytics', label: 'Analytics', icon: BarChart3 },
      { id: 'whatif', label: 'What-if', icon: SlidersHorizontal },
    ],
  },
  {
    id: 'account',
    label: 'Account',
    items: [
      { id: 'profile', label: 'Profile', icon: UserRound },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

const MORE_NAV_ITEMS: NavItem[] = [
  { id: 'subscriptions', label: 'Subscriptions', icon: CalendarClock },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'whatif', label: 'What-if', icon: SlidersHorizontal },
  { id: 'profile', label: 'Profile', icon: UserRound },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const PAGE_TITLES: Record<AppPage, string> = {
  overview: 'Overview',
  transactions: 'Transactions',
  subscriptions: 'Subscriptions',
  budgets: 'Budgets',
  analytics: 'Analytics',
  whatif: 'What-if Simulator',
  profile: 'Profile',
  settings: 'Settings',
};

interface NotificationItem {
  id: string;
  severity: 'danger' | 'warn' | 'info';
  title: string;
  detail: string;
  targetPage: AppPage;
}

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    mode,
    user,
    profile,
    activePage,
    setActivePage,
    workspaceLabel,
    today,
    isDateOverridden,
    resetDateOverride,
    reminderDaysBefore,
    budgetSnapshot,
    subscriptionMetrics,
    transactionSearch,
    setTransactionSearch,
    syncStatus,
    syncError,
    setQuickAddOpen,
    setEditingTransaction,
    setBankModalOpen,
    openWelcome,
    signOutAccount,
    signInWithGoogle,
  } = useWorkspace();

  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => readSidebarCollapsed());
  const [moreOpen, setMoreOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);

  const bellContainerRef = useRef<HTMLDivElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      writeSidebarCollapsed(next);
      return next;
    });
  };

  // Close notification popover on outside click or Escape
  useEffect(() => {
    if (!bellOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (bellContainerRef.current && !bellContainerRef.current.contains(e.target as Node)) {
        setBellOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setBellOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [bellOpen]);

  useEffect(() => {
    if (mobileSearchOpen) {
      window.requestAnimationFrame(() => mobileSearchRef.current?.focus());
    }
  }, [mobileSearchOpen]);

  // Live notifications: budget warnings + overdue + renewals due within user's reminderDaysBefore
  const notifications = useMemo<NotificationItem[]>(() => {
    const items: NotificationItem[] = [];

    for (const alert of budgetSnapshot.alerts) {
      items.push({
        id: `budget_${alert.id}`,
        severity: alert.severity,
        title: alert.title,
        detail: alert.detail,
        targetPage: 'budgets',
      });
    }

    for (const rec of subscriptionMetrics.overdue) {
      items.push({
        id: `overdue_${rec.id}`,
        severity: 'danger',
        title: `${rec.name} is overdue`,
        detail: `${formatINR(rec.amountPaise)} · ${rec.daysOverdue} ${rec.daysOverdue === 1 ? 'day' : 'days'} past ${formatDisplayDate(rec.nextRenewalDate)}`,
        targetPage: 'subscriptions',
      });
    }

    for (const rec of subscriptionMetrics.upcomingAll) {
      if (rec.daysUntil >= 0 && rec.daysUntil <= reminderDaysBefore) {
        items.push({
          id: `due_${rec.id}`,
          severity: rec.daysUntil <= 1 ? 'warn' : 'info',
          title: `${rec.name} due ${rec.daysUntil === 0 ? 'today' : `in ${rec.daysUntil} ${rec.daysUntil === 1 ? 'day' : 'days'}`}`,
          detail: `${formatINR(rec.amountPaise)} · ${formatDisplayDate(rec.nextRenewalDate)}`,
          targetPage: 'subscriptions',
        });
      }
    }

    const rank = { danger: 0, warn: 1, info: 2 };
    return items.sort((a, b) => rank[a.severity] - rank[b.severity]);
  }, [budgetSnapshot.alerts, subscriptionMetrics.overdue, subscriptionMetrics.upcomingAll, reminderDaysBefore]);

  const openAddModal = () => {
    setEditingTransaction(null);
    setQuickAddOpen(true);
  };

  const navigate = (page: AppPage) => {
    setActivePage(page);
    setMoreOpen(false);
    setBellOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleGlobalSearchChange = (value: string) => {
    setTransactionSearch(value);
    if (value.trim().length > 0 && activePage !== 'transactions') {
      setActivePage('transactions');
    }
  };

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (activePage !== 'transactions') {
      setActivePage('transactions');
    }
    setMobileSearchOpen(false);
  };

  const avatarName = profile.name || (mode === 'demo' ? 'Demo' : mode === 'guest' ? 'Guest' : user?.displayName ?? '');

  // Maps active route onto the 5-column mobile bottom bar (Overview=0, Txns=1, Add=2, Budgets=3, More=4)
  const mobileSlot =
    moreOpen
      ? 4
      : activePage === 'overview'
        ? 0
        : activePage === 'transactions'
          ? 1
          : activePage === 'budgets'
            ? 3
            : 4;

  return (
    <div className="min-h-screen text-[#0c0809] flex overflow-x-hidden">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-white border-r border-[#e6ddd0] py-4 ${
          sidebarCollapsed ? 'lg:w-[76px] px-2.5' : 'lg:w-[256px] px-4'
        }`}
        aria-label="Sidebar"
      >
        {/* Brand Row + Collapse Toggle */}
        <div
          className={`flex items-center mb-5 ${
            sidebarCollapsed ? 'flex-col gap-2.5' : 'justify-between gap-2'
          }`}
        >
          <button
            type="button"
            onClick={() => navigate('overview')}
            title="KharchaCheck Overview"
            className={`flex items-center gap-3 text-left rounded-xl hover:bg-[#f2e9d2]/60 transition-colors cursor-pointer min-w-0 ${
              sidebarCollapsed ? 'p-1.5 justify-center' : 'px-2 py-2 flex-1'
            }`}
          >
            <span
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#faf3e1] shrink-0"
              style={{
                background: 'linear-gradient(145deg, #5e34ae 0%, #47228c 55%, #2d1261 100%)',
                boxShadow: '0 6px 14px -6px rgba(71, 34, 140, 0.55)',
              }}
              aria-hidden="true"
            >
              <Wallet className="w-[18px] h-[18px]" />
            </span>
            {!sidebarCollapsed && (
              <span className="min-w-0">
                <span className="font-display text-[17px] font-extrabold tracking-tight text-[#47228c] block leading-tight whitespace-nowrap">
                  KharchaCheck
                </span>
                <span className="text-[11px] text-[#665b60] block mt-0.5 truncate">
                  {workspaceLabel}
                </span>
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center text-[#4a4044] hover:bg-[#eee7fa] hover:text-[#47228c] transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-[18px] h-[18px]" />
            ) : (
              <PanelLeftClose className="w-[18px] h-[18px]" />
            )}
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="flex-1 overflow-y-auto space-y-5 pr-0.5" aria-label="Primary navigation">
          {NAV_GROUPS.map((group) => (
            <div key={group.id} className="space-y-1">
              {!sidebarCollapsed ? (
                <p className="px-3.5 pb-1 text-[11px] font-semibold tracking-wide text-[#665b60]">
                  {group.label}
                </p>
              ) : (
                group.id !== 'main' && <div className="h-px bg-[#ece2ca] mx-2 my-2" aria-hidden="true" />
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    aria-label={sidebarCollapsed ? item.label : undefined}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`w-full h-[42px] rounded-xl flex items-center text-sm transition-colors cursor-pointer whitespace-nowrap ${
                      sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5'
                    } ${
                      active
                        ? 'text-[#faf3e1] font-semibold'
                        : 'text-[#4a4044] font-medium hover:bg-[#f2edf9]/75 hover:text-[#47228c]'
                    }`}
                    style={
                      active
                        ? {
                            background: 'linear-gradient(135deg, #56309f 0%, #47228c 100%)',
                            boxShadow: '0 8px 18px -10px rgba(71, 34, 140, 0.65)',
                          }
                        : undefined
                    }
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" />
                    {!sidebarCollapsed && <span>{item.label}</span>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="pt-4 mt-4 border-t border-[#ece2ca] space-y-1">
          <button
            type="button"
            onClick={() => setBankModalOpen(true)}
            title="Bank/UPI Preview (Simulated)"
            aria-label={sidebarCollapsed ? 'Bank/UPI Preview (Simulated)' : undefined}
            className={`w-full min-h-[42px] rounded-xl flex items-center text-xs font-medium text-[#4a4044] hover:bg-[#f2e9d2]/75 hover:text-[#0c0809] transition-colors cursor-pointer ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            }`}
          >
            <Building2 className="w-4 h-4 shrink-0 text-[#47228c]" />
            {!sidebarCollapsed && <span className="truncate">Bank/UPI Preview (Sim)</span>}
          </button>

          {mode === 'cloud' ? (
            <button
              type="button"
              onClick={() => void signOutAccount()}
              title="Sign Out"
              aria-label={sidebarCollapsed ? 'Sign Out' : undefined}
              className={`w-full min-h-[42px] rounded-xl flex items-center text-xs font-medium text-[#4a4044] hover:bg-[#fef2f2] hover:text-[#b91c1c] transition-colors cursor-pointer ${
                sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              }`}
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && <span>Sign Out</span>}
            </button>
          ) : (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                title="Sign In to Sync"
                aria-label={sidebarCollapsed ? 'Sign In to Sync' : undefined}
                className={`w-full min-h-[42px] rounded-xl flex items-center text-xs font-semibold text-[#47228c] hover:bg-[#f2edf9] transition-colors cursor-pointer ${
                  sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
                }`}
              >
                <Cloud className="w-4 h-4 shrink-0" />
                {!sidebarCollapsed && <span>Sign In to Sync</span>}
              </button>
              {!sidebarCollapsed && (
                <button
                  type="button"
                  onClick={openWelcome}
                  className="w-full min-h-[40px] px-3 rounded-xl text-left text-xs font-medium text-[#665b60] hover:text-[#0c0809] hover:bg-[#f2e9d2]/75 transition-colors cursor-pointer"
                >
                  Lock &amp; Sign In Screen
                </button>
              )}
            </div>
          )}
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Global Date Override Banner */}
        {isDateOverridden && (
          <div className="bg-[#e38933] text-[#0c0809] px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 border-b border-[#c9731e]/40">
            <span>
              Testing date override active: Today is set to{' '}
              <strong className="tabular">{formatDisplayDate(today)} ({today})</strong>.
            </span>
            <button
              type="button"
              onClick={() => void resetDateOverride()}
              className="inline-flex items-center gap-1.5 min-h-[34px] px-3 rounded-lg bg-[#0c0809] text-[#faf3e1] text-xs font-semibold hover:bg-[#241c1f] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Date
            </button>
          </div>
        )}

        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/92 backdrop-blur-md border-b border-[#e6ddd0] px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2.5">
            <h1 className="font-display text-lg sm:text-[21px] font-extrabold text-[#0c0809] truncate tracking-tight">
              {PAGE_TITLES[activePage]}
            </h1>
            {mode === 'demo' && (
              <span className="kc-sticker hidden xl:inline-flex whitespace-nowrap shrink-0">
                ✨ Demo
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {syncStatus === 'syncing' && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#47228c] font-medium whitespace-nowrap">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span className="hidden md:inline">Syncing</span>
              </span>
            )}
            {syncStatus === 'loading' && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#47228c] font-medium whitespace-nowrap">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span className="hidden md:inline">Loading</span>
              </span>
            )}
            {syncStatus === 'offline' && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#9a4d09] font-medium whitespace-nowrap">
                <CloudOff className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Offline</span>
              </span>
            )}

            {/* Desktop Transaction Search */}
            <form onSubmit={handleGlobalSearchSubmit} className="hidden md:block relative">
              <Search
                className="w-4 h-4 text-[#665b60] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={transactionSearch}
                onChange={(e) => handleGlobalSearchChange(e.target.value)}
                placeholder="Search transactions..."
                aria-label="Search transactions"
                className="h-10 w-44 xl:w-64 pl-9 pr-8 rounded-xl bg-[#faf8f4] border border-[#e6ddd0] text-xs sm:text-sm text-[#0c0809] placeholder:text-[#8b7f84] focus:bg-white focus:outline-none focus:border-[#47228c] focus:ring-2 focus:ring-[#47228c]/15 transition-colors"
              />
              {transactionSearch && (
                <button
                  type="button"
                  onClick={() => setTransactionSearch('')}
                  aria-label="Clear transaction search"
                  className="w-6 h-6 flex items-center justify-center rounded-md text-[#665b60] hover:text-[#0c0809] hover:bg-[#f2e9d2] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {/* Mobile Search Toggle */}
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label="Toggle transaction search"
              className="md:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2e9d2] hover:text-[#47228c] transition-colors cursor-pointer"
            >
              {mobileSearchOpen ? <X className="w-[18px] h-[18px]" /> : <Search className="w-[18px] h-[18px]" />}
            </button>

            {/* Notification Bell */}
            <div ref={bellContainerRef} className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((prev) => !prev)}
                aria-label={`Notifications (${notifications.length})`}
                aria-expanded={bellOpen}
                aria-haspopup="true"
                className="relative min-w-[40px] min-h-[40px] sm:min-w-[42px] sm:min-h-[42px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2e9d2] hover:text-[#47228c] transition-colors cursor-pointer"
              >
                <Bell className="w-[18px] h-[18px]" />
                {notifications.length > 0 && (
                  <span
                    className="absolute top-1 right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-[#e38933] text-[#0c0809] text-[10px] font-bold tabular leading-[16px] text-center"
                    aria-hidden="true"
                  >
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div
                  role="region"
                  aria-label="Notifications"
                  className="absolute right-0 mt-2 w-[310px] sm:w-[340px] bg-[#fffefa] border border-[#e5dac0] rounded-2xl overflow-hidden kc-card-reveal z-50"
                  style={{ boxShadow: 'var(--shadow-modal)' }}
                >
                  <div className="px-4 py-3 border-b border-[#ece2ca] flex items-center justify-between gap-2">
                    <div>
                      <p className="font-display text-sm font-bold text-[#0c0809]">Notifications</p>
                      <p className="text-[11px] text-[#665b60] tabular">
                        Budget alerts · Renewals due in {reminderDaysBefore}{' '}
                        {reminderDaysBefore === 1 ? 'day' : 'days'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate('profile')}
                      className="text-[11px] font-semibold text-[#47228c] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      Preferences
                    </button>
                  </div>

                  {notifications.length === 0 ? (
                    <div className="p-6 text-center space-y-1.5">
                      <CheckCircle2 className="w-6 h-6 text-[#15803d] mx-auto" />
                      <p className="text-sm font-semibold text-[#0c0809]">All caught up</p>
                      <p className="text-xs text-[#665b60]">
                        No budget warnings or renewals due in the next {reminderDaysBefore}{' '}
                        {reminderDaysBefore === 1 ? 'day' : 'days'}.
                      </p>
                    </div>
                  ) : (
                    <div className="max-h-[340px] overflow-y-auto divide-y divide-[#ece2ca]">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => navigate(n.targetPage)}
                          className="w-full text-left px-4 py-3 hover:bg-[#f2edf9]/55 transition-colors flex items-start gap-2.5 cursor-pointer"
                        >
                          {n.severity === 'danger' ? (
                            <AlertCircle className="w-4 h-4 text-[#b91c1c] shrink-0 mt-0.5" />
                          ) : n.severity === 'warn' ? (
                            <AlertTriangle className="w-4 h-4 text-[#9a4d09] shrink-0 mt-0.5" />
                          ) : (
                            <CalendarClock className="w-4 h-4 text-[#47228c] shrink-0 mt-0.5" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#0c0809] leading-snug">{n.title}</p>
                            <p className="text-[11px] text-[#665b60] mt-0.5 leading-snug tabular">
                              {n.detail}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Profile Avatar */}
            <button
              type="button"
              onClick={() => navigate('profile')}
              aria-label="Open profile"
              title={profile.name ? `Profile (${profile.name})` : 'Profile'}
              className={`rounded-full p-0.5 transition-all cursor-pointer shrink-0 ${
                activePage === 'profile'
                  ? 'ring-2 ring-[#47228c] ring-offset-2 ring-offset-white'
                  : 'hover:ring-2 hover:ring-[#d9cee9]'
              }`}
            >
              <ProfileAvatar name={avatarName} photoUrl={mode === 'cloud' ? user?.photoURL : null} size="sm" />
            </button>

            <button
              type="button"
              onClick={openAddModal}
              className="hidden sm:inline-flex kc-btn kc-btn-accent px-4"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Add Expense
            </button>
          </div>
        </header>

        {/* Expandable Mobile Search Row */}
        {mobileSearchOpen && (
          <form
            onSubmit={handleGlobalSearchSubmit}
            className="md:hidden bg-[#fffefa] border-b border-[#e5dac0] px-4 py-2.5 flex items-center gap-2"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#665b60] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={mobileSearchRef}
                type="search"
                value={transactionSearch}
                onChange={(e) => handleGlobalSearchChange(e.target.value)}
                placeholder="Search transactions..."
                aria-label="Search transactions"
                className="kc-input pl-9 pr-8"
              />
              {transactionSearch && (
                <button
                  type="button"
                  onClick={() => setTransactionSearch('')}
                  aria-label="Clear search"
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-[#665b60] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setMobileSearchOpen(false)}
              className="kc-btn kc-btn-neutral px-3 text-xs"
            >
              Done
            </button>
          </form>
        )}

        {/* Save error / offline alert bar */}
        {syncError && (
          <div
            role="alert"
            className="mx-4 sm:mx-6 lg:mx-8 mt-4 px-4 py-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c] text-xs font-medium"
          >
            {syncError}
          </div>
        )}

        {/* Mobile Demo Notice */}
        {mode === 'demo' && (
          <div className="sm:hidden px-4 pt-3 text-xs text-[#47228c] font-medium">
            Demo workspace · Local sample data
          </div>
        )}

        {/* Main Content Viewport */}
        <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 pb-24 lg:pb-10">
          <div key={activePage} className="kc-page-enter">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation (compact 62px with sliding active bar) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[62px] bg-white/95 backdrop-blur-md border-t border-[#e6ddd0] grid grid-cols-5 items-center px-1"
        aria-label="Mobile navigation"
        style={{ boxShadow: '0 -4px 18px -12px rgba(12, 8, 9, 0.14)' }}
      >
        <div
          aria-hidden="true"
          className="kc-nav-indicator absolute top-0 left-0 h-[2.5px] w-1/5 px-4 pointer-events-none"
          style={{ transform: `translate3d(${mobileSlot * 100}%, 0, 0)` }}
        >
          <span className="block w-full h-full rounded-b-full bg-[#47228c]" />
        </div>

        <MobileTab
          label="Overview"
          icon={LayoutDashboard}
          active={activePage === 'overview' && !moreOpen}
          onClick={() => navigate('overview')}
        />
        <MobileTab
          label="Txns"
          icon={ListOrdered}
          active={activePage === 'transactions' && !moreOpen}
          onClick={() => navigate('transactions')}
        />
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={openAddModal}
            aria-label="Add transaction"
            className="w-12 h-12 rounded-2xl bg-[#e38933] text-[#0c0809] border border-[#c9731e] flex items-center justify-center hover:bg-[#d47a24] active:scale-95 transition-transform cursor-pointer"
            style={{ boxShadow: '0 8px 18px -6px rgba(227, 137, 51, 0.6)' }}
          >
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </button>
        </div>
        <MobileTab
          label="Budgets"
          icon={PiggyBank}
          active={activePage === 'budgets' && !moreOpen}
          onClick={() => navigate('budgets')}
        />
        <MobileTab
          label="More"
          icon={Menu}
          active={
            moreOpen ||
            activePage === 'subscriptions' ||
            activePage === 'analytics' ||
            activePage === 'whatif' ||
            activePage === 'profile' ||
            activePage === 'settings'
          }
          onClick={() => setMoreOpen(true)}
        />
      </nav>

      {/* Mobile More Bottom Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-[#0c0809]/50 backdrop-blur-[2px] flex items-end"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMoreOpen(false);
          }}
        >
          <div
            className="w-full bg-[#fffefa] rounded-t-3xl border-t border-[#e5dac0] p-5 pb-7 kc-card-reveal"
            style={{ boxShadow: 'var(--shadow-modal)' }}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0c0809]">More pages</h2>
                <p className="text-xs text-[#665b60]">{workspaceLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2e9d2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-1.5">
              {MORE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#47228c] text-[#faf3e1]'
                        : 'text-[#0c0809] hover:bg-[#f2edf9] hover:text-[#47228c]'
                    }`}
                  >
                    <Icon className="w-5 h-5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <div className="h-px bg-[#ece2ca] my-2" />

              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setBankModalOpen(true);
                }}
                className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-medium text-[#4a4044] hover:bg-[#f2e9d2]/75 cursor-pointer"
              >
                <Building2 className="w-5 h-5 text-[#47228c]" />
                <span>Bank/UPI Preview (Simulated)</span>
              </button>

              {mode === 'cloud' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    void signOutAccount();
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold text-[#b91c1c] hover:bg-[#fef2f2] cursor-pointer"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Sign Out</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    openWelcome();
                  }}
                  className="w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-semibold text-[#47228c] hover:bg-[#f2edf9] cursor-pointer"
                >
                  <Cloud className="w-5 h-5" />
                  <span>Switch Workspace / Sign In</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const MobileTab: React.FC<{
  label: string;
  icon: React.FC<{ className?: string }>;
  active: boolean;
  onClick: () => void;
}> = ({ label, icon: Icon, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-current={active ? 'page' : undefined}
    className={`min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors cursor-pointer ${
      active ? 'text-[#47228c] font-semibold' : 'text-[#665b60] font-medium'
    }`}
  >
    <Icon className="w-5 h-5" />
    <span>{label}</span>
  </button>
);

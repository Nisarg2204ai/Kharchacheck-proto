import React, { useMemo, useRef } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  CreditCard,
  Plus,
  Repeat,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatINR, formatINRCompact } from '../lib/finance/currency';
import { formatMonthLabel, formatShortDate, getMonthKey } from '../lib/finance/dates';
import { computeAnalyticsSummary, isFutureScheduled } from '../lib/finance/engine';
import { AnimatedCurrency } from '../components/ui/AnimatedCurrency';
import { ChartTooltip } from '../components/ui/ChartTooltip';
import { DashboardSkeleton } from '../components/ui/LoadingSkeleton';
import { usePrefersReducedMotion } from '../components/ui/usePrefersReducedMotion';
import {
  CategoryBadge,
  CategoryIconDisc,
  getCategoryVisual,
} from '../components/ui/categoryVisuals';
import { EmptyStateArt } from '../components/ui/EmptyStateArt';

export const OverviewPage: React.FC = () => {
  const {
    transactions,
    recurring,
    budgets,
    today,
    syncStatus,
    budgetSnapshot,
    subscriptionMetrics,
    monthEndForecast,
    setActivePage,
    setQuickAddOpen,
    setEditingTransaction,
    loadDemoDataIntoDemoWorkspace,
    mode,
  } = useWorkspace();

  const reducedMotion = usePrefersReducedMotion();
  const tiltRef = useRef<HTMLDivElement>(null);

  const monthKey = getMonthKey(today);
  const analytics = useMemo(
    () => computeAnalyticsSummary(transactions, recurring, budgets, today, monthKey),
    [transactions, recurring, budgets, today, monthKey]
  );

  const recentTransactions = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
        .slice(0, 6),
    [transactions]
  );

  const upcomingPreview = useMemo(() => {
    const overdueItems = subscriptionMetrics.overdue.map((item) => ({
      ...item,
      label: `Overdue ${item.daysOverdue}d`,
      urgent: 'danger' as const,
    }));
    const soonItems = subscriptionMetrics.upcomingAll.slice(0, 4).map((item) => ({
      ...item,
      label: item.daysUntil === 0 ? 'Due today' : `In ${item.daysUntil}d`,
      urgent: item.daysUntil <= 7 ? ('warn' as const) : ('none' as const),
    }));
    return [...overdueItems, ...soonItems].slice(0, 5);
  }, [subscriptionMetrics]);

  // Subtle pointer-device-only depth tilt (never triggers on touch or reduced motion)
  const handleTiltMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !tiltRef.current || reducedMotion) return;
    const rect = tiltRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    tiltRef.current.style.transform = `perspective(960px) rotateX(${(-y * 2.5).toFixed(2)}deg) rotateY(${(x * 3).toFixed(2)}deg)`;
  };

  const handleTiltLeave = () => {
    if (tiltRef.current) {
      tiltRef.current.style.transform = 'perspective(960px) rotateX(0deg) rotateY(0deg)';
    }
  };

  const isCompletelyEmpty =
    transactions.length === 0 && recurring.length === 0 && !budgetSnapshot.hasBudget;

  if (syncStatus === 'loading' && isCompletelyEmpty) {
    return <DashboardSkeleton />;
  }

  if (isCompletelyEmpty) {
    return (
      <div className="kc-surface p-8 sm:p-12 text-center max-w-2xl mx-auto mt-4 space-y-4">
        <EmptyStateArt variant="wallet" className="w-36 h-28" />
        <div className="space-y-2">
          <span className="kc-sticker">✨ Ready to roll</span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0c0809]">
            Your money era starts here
          </h2>
          <p className="text-sm text-[#4a4044] leading-relaxed max-w-lg mx-auto">
            Add your first expense or set a monthly budget to unlock Safe-to-Spend, carry-over tracking, and month-end forecasting. You can also explore our separate 4-month demo workspace anytime.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setEditingTransaction(null);
              setQuickAddOpen(true);
            }}
            className="w-full sm:w-auto kc-btn kc-btn-accent px-5"
          >
            <Plus className="w-4 h-4" />
            Add First Transaction
          </button>
          <button
            type="button"
            onClick={() => setActivePage('budgets')}
            className="w-full sm:w-auto kc-btn kc-btn-primary px-5"
          >
            Set a Budget
          </button>
          {mode !== 'demo' && (
            <button
              type="button"
              onClick={loadDemoDataIntoDemoWorkspace}
              className="w-full sm:w-auto kc-btn kc-btn-neutral px-5"
            >
              Load Demo Workspace
            </button>
          )}
        </div>
      </div>
    );
  }

  const utilClamped = Math.min(100, Math.max(0, budgetSnapshot.utilizationPercent ?? 0));
  const forecastOver =
    monthEndForecast.diffFromBudgetPaise !== null && monthEndForecast.diffFromBudgetPaise < 0;

  const HeroStatusIcon =
    budgetSnapshot.alertLevel === 'danger'
      ? AlertCircle
      : budgetSnapshot.alertLevel === 'warn'
        ? AlertTriangle
        : CheckCircle2;

  const heroStatusLabel =
    budgetSnapshot.alertLevel === 'danger'
      ? 'Over budget'
      : budgetSnapshot.alertLevel === 'warn'
        ? 'Approaching limit'
        : 'On track';

  return (
    <div className="space-y-6">
      {/* Row 1: Hero Safe-to-Spend + Snapshot Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div
          ref={tiltRef}
          onPointerMove={handleTiltMove}
          onPointerLeave={handleTiltLeave}
          className="lg:col-span-5 kc-hero-purple p-6 sm:p-7 flex flex-col justify-between kc-tilt-card"
        >
          {/* Playful decorative floating dot accents */}
          <span
            aria-hidden="true"
            className="absolute -right-8 -top-8 w-32 h-32 rounded-full bg-[#e38933]/18 pointer-events-none"
          />
          <span
            aria-hidden="true"
            className="absolute right-8 bottom-14 w-12 h-12 rounded-full border border-[#eee7fa]/18 pointer-events-none"
          />
          <div className="relative z-10">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#faf3e1]/90 mb-3">
              <span className="font-semibold inline-flex items-center gap-1.5">
                <span aria-hidden="true">🎯</span> Safe to spend today
              </span>
              <span className="tabular inline-flex items-center gap-1.5 font-bold px-2.5 py-1 rounded-full bg-white/14 border border-white/18">
                <HeroStatusIcon className="w-3.5 h-3.5 shrink-0" />
                {budgetSnapshot.hasBudget ? heroStatusLabel : 'Budget not set'}
                <span aria-hidden="true" className="opacity-60">·</span>
                {formatMonthLabel(monthKey, 'short')}
              </span>
            </div>

            {budgetSnapshot.hasBudget ? (
              <>
                <p className="font-display text-[clamp(2.35rem,4.2vw,3.3rem)] font-extrabold tracking-tight leading-none text-white">
                  <AnimatedCurrency
                    valuePaise={budgetSnapshot.safeToSpendPaise ?? 0}
                    showDecimals="always"
                  />
                </p>

                <p className="text-xs sm:text-[13px] text-[#faf3e1]/90 mt-3 tabular leading-relaxed">
                  Money left:{' '}
                  <strong className="font-semibold text-white">
                    {formatINR(budgetSnapshot.remainingPaise ?? 0)}
                  </strong>{' '}
                  <span aria-hidden="true" className="opacity-60">·</span>{' '}
                  {budgetSnapshot.daysLeft}{' '}
                  {budgetSnapshot.daysLeft === 1 ? 'day' : 'days'} left (incl. today)
                </p>

                {budgetSnapshot.overspentPaise > 0 && (
                  <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold bg-[#b91c1c] border border-[#fecaca]/30 text-white px-3 py-1.5 rounded-lg">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    Overspent by {formatINR(budgetSnapshot.overspentPaise)}
                  </p>
                )}

                <p className="font-mono text-[11px] sm:text-xs text-[#faf3e1]/90 mt-4 leading-relaxed break-words bg-[#260f52]/40 border border-[#faf3e1]/12 rounded-xl px-3 py-2">
                  {budgetSnapshot.safeToSpendFormula}
                </p>
              </>
            ) : (
              <div className="space-y-3 py-2">
                <p className="font-display text-2xl font-bold">No overall budget set</p>
                <p className="text-xs text-[#faf3e1]/85 leading-relaxed">
                  Set an overall monthly budget to unlock Safe-to-Spend, carry-over tracking, and over-budget alerts.
                </p>
                <button
                  type="button"
                  onClick={() => setActivePage('budgets')}
                  className="kc-btn kc-btn-accent px-4"
                >
                  Set a Budget
                </button>
              </div>
            )}
          </div>

          {budgetSnapshot.hasBudget && (
            <div className="relative z-10 mt-6 pt-4 border-t border-[#faf3e1]/16 space-y-2">
              <div className="flex items-center justify-between text-xs text-[#faf3e1]/90">
                <span>Monthly budget used</span>
                <span className="tabular font-semibold">
                  {Math.round(budgetSnapshot.utilizationPercent ?? 0)}%
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#faf3e1]/18 overflow-hidden">
                <div
                  className={`h-full rounded-full kc-bar-fill ${
                    budgetSnapshot.alertLevel === 'danger'
                      ? 'bg-[#f87171]'
                      : budgetSnapshot.alertLevel === 'warn'
                        ? 'bg-[#fbbf24]'
                        : 'bg-[#e38933]'
                  }`}
                  style={{ width: '100%', transform: `scaleX(${utilClamped / 100})` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* 2x3 KPI Grid in priority order */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
          <MetricTile
            label="Money left"
            valuePaise={budgetSnapshot.remainingPaise}
            fallbackText="Not set"
            sub={
              budgetSnapshot.effectiveBudgetPaise !== null
                ? `of ${formatINR(budgetSnapshot.effectiveBudgetPaise)} budget`
                : 'Set a budget'
            }
            icon={Wallet}
            tone={
              budgetSnapshot.remainingPaise !== null && budgetSnapshot.remainingPaise < 0
                ? 'danger'
                : 'purple'
            }
          />
          <MetricTile
            label="Estimated spending"
            valuePaise={monthEndForecast.projectedTotalPaise}
            showDecimals="always"
            sub={
              monthEndForecast.isEarlyEstimate
                ? 'Early estimate, may swing.'
                : monthEndForecast.diffFromBudgetPaise !== null
                  ? forecastOver
                    ? `${formatINR(Math.abs(monthEndForecast.diffFromBudgetPaise))} over budget`
                    : `${formatINR(monthEndForecast.diffFromBudgetPaise)} under budget`
                  : 'Projected month-end'
            }
            icon={TrendingUp}
            tone={forecastOver ? 'danger' : 'purple'}
          />
          <MetricTile
            label="Income"
            valuePaise={budgetSnapshot.incomePaise}
            sub={formatMonthLabel(monthKey, 'short')}
            icon={ArrowUpRight}
            tone="ok"
          />
          <MetricTile
            label="Amount spent"
            valuePaise={budgetSnapshot.spentPaise}
            sub="Expenses up to today"
            icon={CreditCard}
            tone="neutral"
          />
          <MetricTile
            label="Monthly subscriptions"
            valuePaise={subscriptionMetrics.monthlyBurnPaise}
            showDecimals="always"
            sub={`${subscriptionMetrics.activeSubscriptionsCount} active · bills excluded`}
            icon={Repeat}
            tone="neutral"
          />
          <MetricTile
            label="Carry-over"
            valuePaise={budgetSnapshot.hasBudget ? budgetSnapshot.carryInPaise : null}
            fallbackText="—"
            signed
            sub={
              budgetSnapshot.hasBudget
                ? `Base ${formatINR(budgetSnapshot.baseBudgetPaise ?? 0)}`
                : 'Needs budget'
            }
            icon={CalendarClock}
            tone={
              budgetSnapshot.carryInPaise < 0
                ? 'danger'
                : budgetSnapshot.carryInPaise > 0
                  ? 'ok'
                  : 'neutral'
            }
          />
        </div>
      </div>

      {/* Row 2: Active Alerts (icon + text, never color alone) */}
      {budgetSnapshot.alerts.length > 0 && (
        <section className="space-y-2.5" aria-label="Budget alerts">
          {budgetSnapshot.alerts.slice(0, 4).map((alert) => {
            const isDanger = alert.severity === 'danger';
            return (
              <div
                key={alert.id}
                className={`flex items-start gap-3 px-4 py-3.5 rounded-2xl border text-sm ${
                  isDanger
                    ? 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]'
                    : 'bg-[#fffbeb] border-[#fde68a] text-[#9a4d09]'
                }`}
              >
                {isDanger ? (
                  <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-[18px] h-[18px] shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <span className="font-semibold">{alert.title}</span>
                  <span className="text-[#0c0809]/80 ml-2 text-xs sm:text-sm">{alert.detail}</span>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Row 3: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Category Spend Donut */}
        <div className="lg:col-span-5 kc-surface p-5 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-bold text-[#0c0809]">
              Category Breakdown
            </h2>
            <button
              type="button"
              onClick={() => setActivePage('analytics')}
              className="kc-btn kc-btn-tertiary min-h-[44px] px-2.5 text-xs"
            >
              Analytics <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {analytics.categoryTotals.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-6 text-center space-y-2">
              <EmptyStateArt variant="chart" className="w-24 h-20" />
              <p className="text-sm font-semibold text-[#4a4044]">No expenses recorded yet</p>
              <p className="text-xs text-[#665b60]">
                Log an expense to see how your monthly spending breaks down.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center flex-1">
              <div className="h-[196px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.categoryTotals.map((c) => ({
                        name: c.category,
                        value: Math.round(c.amountPaise / 100),
                      }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={52}
                      outerRadius={80}
                      paddingAngle={3}
                      cornerRadius={5}
                      stroke="#ffffff"
                      strokeWidth={2}
                      isAnimationActive={!reducedMotion}
                      animationDuration={480}
                    >
                      {analytics.categoryTotals.map((entry) => (
                        <Cell key={entry.category} fill={getCategoryVisual(entry.category).chartColor} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2.5">
                {analytics.topCategories.slice(0, 5).map((cat) => {
                  const vis = getCategoryVisual(cat.category);
                  return (
                    <div key={cat.category} className="flex items-center justify-between text-xs gap-2">
                      <span className="flex items-center gap-2 min-w-0 text-[#4a4044]">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: vis.chartColor }}
                          aria-hidden="true"
                        />
                        <span aria-hidden="true" className="text-xs">{vis.emoji}</span>
                        <span className="truncate font-semibold text-[#0c0809]">{cat.category}</span>
                      </span>
                      <span className="tabular font-bold text-[#0c0809] shrink-0">
                        {formatINR(cat.amountPaise)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Income vs Expenses Trend */}
        <div className="lg:col-span-7 kc-surface p-5 sm:p-6 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-base font-bold text-[#0c0809]">
                Income vs Expenses
              </h2>
              <p className="text-xs text-[#665b60] mt-0.5">
                Last 6 months · Actual recorded amounts
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs text-[#4a4044] font-medium">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#47228c]" aria-hidden="true" />
                Income
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-[3px] bg-[#e38933]" aria-hidden="true" />
                Expense
              </span>
            </div>
          </div>
          <div className="h-[212px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analytics.monthlySeries.map((m) => ({
                  label: formatMonthLabel(m.monthKey, 'short').split(' ')[0],
                  Income: m.incomeRupees,
                  Expense: m.expenseRupees,
                }))}
                margin={{ top: 8, right: 8, left: -10, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#ece2ca" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 12, fill: '#665b60' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatINRCompact(v * 100)}
                  tick={{ fontSize: 11, fill: '#665b60' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  content={<ChartTooltip />}
                  cursor={{ fill: 'rgba(71, 34, 140, 0.05)' }}
                />
                <Bar
                  dataKey="Income"
                  fill="#47228c"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={30}
                  isAnimationActive={!reducedMotion}
                  animationDuration={480}
                />
                <Bar
                  dataKey="Expense"
                  fill="#e38933"
                  radius={[6, 6, 0, 0]}
                  maxBarSize={30}
                  isAnimationActive={!reducedMotion}
                  animationDuration={480}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Row 4: Insights strip (soft lavender highlight) */}
      <div className="bg-[#eee7fa] border border-[#d6c7f2] rounded-[20px] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <h2 className="font-display text-sm font-extrabold text-[#47228c] flex items-center gap-1.5">
            <span aria-hidden="true">💡</span> Financial Insights
          </h2>
          <ul className="space-y-1 text-sm text-[#0c0809]">
            {analytics.insights.slice(0, 2).map((line, i) => (
              <li key={i} className="leading-snug">{line}</li>
            ))}
          </ul>
        </div>
        <button
          type="button"
          onClick={() => setActivePage('whatif')}
          className="kc-btn kc-btn-primary px-5 shrink-0"
        >
          Try What-if Simulator
        </button>
      </div>

      {/* Row 5: Upcoming Payments & Recent Transactions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 kc-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-bold text-[#0c0809] flex items-center gap-2">
              <CalendarClock className="w-[18px] h-[18px] text-[#47228c]" />
              Upcoming payments
            </h2>
            <button
              type="button"
              onClick={() => setActivePage('subscriptions')}
              className="kc-btn kc-btn-tertiary px-2.5 text-xs"
            >
              30-day timeline
            </button>
          </div>
          {upcomingPreview.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-medium text-[#4a4044]">No active renewals scheduled</p>
              <p className="text-xs text-[#665b60] mt-1">Add a subscription or bill to track upcoming dues.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#ece2ca]">
              {upcomingPreview.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-3 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#0c0809] truncate">{item.name}</p>
                    <p className="text-xs text-[#665b60] mt-0.5">
                      {item.kind} · {item.cycle} · {formatShortDate(item.nextRenewalDate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold tabular text-[#0c0809]">
                      {formatINR(item.amountPaise)}
                    </p>
                    <p
                      className={`text-xs font-semibold mt-0.5 ${
                        item.urgent === 'danger'
                          ? 'text-[#b91c1c]'
                          : item.urgent === 'warn'
                            ? 'text-[#9a4d09]'
                            : 'text-[#665b60]'
                      }`}
                    >
                      {item.label}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 kc-surface p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-bold text-[#0c0809]">Recent Transactions</h2>
            <button
              type="button"
              onClick={() => setActivePage('transactions')}
              className="kc-btn kc-btn-tertiary px-2.5 text-xs"
            >
              View all <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {recentTransactions.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <EmptyStateArt variant="receipt" className="w-24 h-20" />
              <p className="text-sm font-semibold text-[#4a4044]">No transactions logged yet</p>
              <p className="text-xs text-[#665b60]">Click Add Expense to record your first entry.</p>
            </div>
          ) : (
            <div className="divide-y divide-[#ece2ca]">
              {recentTransactions.map((tx) => {
                const scheduled = isFutureScheduled(tx, today);
                const isInc = tx.type === 'income';
                return (
                  <div
                    key={tx.id}
                    className="py-3 px-1.5 -mx-1.5 flex items-center justify-between gap-3 rounded-xl hover:bg-[#eee7fa]/40 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CategoryIconDisc category={tx.category} size="md" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0c0809] truncate">
                          {tx.note || tx.category}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <CategoryBadge category={tx.category} />
                          <span className="text-[11px] text-[#665b60]">
                            {formatShortDate(tx.date)}
                            {scheduled ? ' · Scheduled' : ''}
                            {tx.isRecurring ? ' · Recurring' : ''}
                          </span>
                        </div>
                      </div>
                    </div>
                    <p
                      className={`text-sm font-bold tabular shrink-0 ${
                        isInc ? 'text-[#15803d]' : 'text-[#0c0809]'
                      }`}
                    >
                      {isInc ? '+' : '−'}
                      {formatINR(tx.amountPaise)}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

const MetricTile: React.FC<{
  label: string;
  valuePaise: number | null;
  fallbackText?: string;
  showDecimals?: 'auto' | 'always' | 'never';
  signed?: boolean;
  sub: string;
  icon: React.FC<{ className?: string }>;
  tone: 'ok' | 'danger' | 'purple' | 'neutral';
}> = ({ label, valuePaise, fallbackText = '—', showDecimals = 'auto', signed = false, sub, icon: Icon, tone }) => {
  const valueClass =
    tone === 'ok'
      ? 'text-[#15803d]'
      : tone === 'danger'
        ? 'text-[#b91c1c]'
        : tone === 'purple'
          ? 'text-[#47228c]'
          : 'text-[#0c0809]';

  const iconWrapClass =
    tone === 'ok'
      ? 'bg-[#ecfdf3] text-[#15803d]'
      : tone === 'danger'
        ? 'bg-[#fef2f2] text-[#b91c1c]'
        : tone === 'purple'
          ? 'bg-[#f2edf9] text-[#47228c]'
          : 'bg-[#f2e9d2]/75 text-[#4a4044]';

  return (
    <div className="kc-surface-interactive p-4 flex flex-col justify-between min-w-0">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold text-[#665b60] leading-snug">{label}</p>
        <span
          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${iconWrapClass}`}
          aria-hidden="true"
        >
          <Icon className="w-4 h-4" />
        </span>
      </div>
      <p className={`font-display text-lg sm:text-[22px] font-extrabold tabular mt-2.5 break-words tracking-tight ${valueClass}`}>
        {valuePaise !== null ? (
          <AnimatedCurrency
            valuePaise={valuePaise}
            showDecimals={showDecimals}
            signed={signed}
          />
        ) : (
          fallbackText
        )}
      </p>
      <p className="text-[11px] text-[#665b60] mt-1 leading-snug">{sub}</p>
    </div>
  );
};

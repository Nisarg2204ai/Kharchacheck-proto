import React, { useMemo, useState } from 'react';
import { AlertTriangle, Info, TrendingUp } from 'lucide-react';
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
import { formatDisplayDate, formatMonthLabel, getMonthKey } from '../lib/finance/dates';
import { computeAnalyticsSummary, computeMonthEndForecast } from '../lib/finance/engine';
import { AnimatedCurrency } from '../components/ui/AnimatedCurrency';
import { ChartTooltip } from '../components/ui/ChartTooltip';
import { usePrefersReducedMotion } from '../components/ui/usePrefersReducedMotion';
import { getCategoryVisual } from '../components/ui/categoryVisuals';
import { EmptyStateArt } from '../components/ui/EmptyStateArt';

export const AnalyticsPage: React.FC = () => {
  const { transactions, recurring, budgets, today } = useWorkspace();
  const [selectedMonth, setSelectedMonth] = useState(getMonthKey(today));
  const reducedMotion = usePrefersReducedMotion();

  const analytics = useMemo(
    () => computeAnalyticsSummary(transactions, recurring, budgets, today, selectedMonth),
    [transactions, recurring, budgets, today, selectedMonth]
  );

  const forecast = useMemo(
    () => computeMonthEndForecast(transactions, recurring, budgets, today, selectedMonth),
    [transactions, recurring, budgets, today, selectedMonth]
  );

  return (
    <div className="space-y-6">
      {/* Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0c0809]">
            Insights for {formatMonthLabel(selectedMonth)}
          </h2>
          <p className="text-xs text-[#665b60] mt-0.5">
            Derived strictly from your recorded transactions, budgets, and active subscriptions.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="analytics-month" className="text-xs font-semibold text-[#4a4044]">
            Month
          </label>
          <input
            id="analytics-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              if (e.target.value) setSelectedMonth(e.target.value);
            }}
            className="kc-input w-auto px-3 font-medium tabular"
          />
        </div>
      </div>

      {/* Exact Month-End Forecast Breakdown */}
      <section className="kc-hero-purple p-5 sm:p-6 space-y-4">
        <div className="relative z-10 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs text-[#faf3e1]/85 font-medium">Estimated month-end spending</p>
            <p className="font-display text-3xl sm:text-4xl font-bold tabular mt-1 tracking-tight">
              <AnimatedCurrency valuePaise={forecast.projectedTotalPaise} showDecimals="always" />
            </p>
            {forecast.isEarlyEstimate && (
              <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-bold bg-[#e38933] text-[#0c0809] px-3 py-1 rounded-lg">
                <Info className="w-3.5 h-3.5" /> Early estimate, may swing.
              </p>
            )}
          </div>
          <div className="text-left sm:text-right text-xs text-[#faf3e1]/90 space-y-1 tabular">
            <p>
              Amount spent so far: <strong className="text-white">{formatINR(forecast.actualSpentPaise)}</strong>
            </p>
            {forecast.effectiveBudgetPaise !== null && forecast.diffFromBudgetPaise !== null && (
              <p>
                vs Budget ({formatINR(forecast.effectiveBudgetPaise)}):{' '}
                <strong className="text-white">
                  {forecast.diffFromBudgetPaise < 0
                    ? `${formatINR(Math.abs(forecast.diffFromBudgetPaise))} over`
                    : `${formatINR(forecast.diffFromBudgetPaise)} under`}
                </strong>
              </p>
            )}
          </div>
        </div>
        <div className="relative z-10 pt-3 border-t border-[#faf3e1]/16 font-mono text-[11px] sm:text-xs text-[#faf3e1]/90 leading-relaxed">
          Projected = ({formatINR(forecast.nonRecurringSoFarPaise)} ÷ {forecast.dayOfMonth} × {forecast.daysInMonth}) + {formatINR(forecast.recordedRecurringPaise)} recorded recurring + {formatINR(forecast.unpaidDueRecurringPaise)} unpaid active due/overdue
        </div>
      </section>

      {/* Three Recharts Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Chart 1: Category Breakdown */}
        <section className="kc-surface p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-[#0c0809] mb-1">
            1. Category-wise Spending Breakdown
          </h3>
          <p className="text-xs text-[#665b60] mb-4">
            Total actual expenses: <strong className="tabular text-[#0c0809]">{formatINR(analytics.totalMonthExpense)}</strong>
          </p>
          {analytics.categoryTotals.length === 0 ? (
            <div className="h-[240px] flex flex-col items-center justify-center text-center space-y-2 text-sm text-[#665b60]">
              <EmptyStateArt variant="chart" className="w-24 h-20" />
              <p>No expenses recorded for {formatMonthLabel(selectedMonth)}.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="h-[236px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.categoryTotals.map((c) => ({
                        name: c.category,
                        value: Math.round(c.amountPaise / 100),
                      }))}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={56}
                      outerRadius={92}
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
              <div className="flex flex-wrap gap-2 justify-center">
                {analytics.categoryTotals.map((cat) => {
                  const vis = getCategoryVisual(cat.category);
                  return (
                    <span
                      key={cat.category}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border"
                      style={{
                        backgroundColor: vis.softBg,
                        borderColor: vis.borderColor,
                        color: vis.inkColor,
                      }}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: vis.chartColor }}
                        aria-hidden="true"
                      />
                      <span aria-hidden="true">{vis.emoji}</span>
                      <span>{cat.category}</span>
                      <span className="tabular opacity-80">{formatINR(cat.amountPaise)}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* Chart 2: Top Spending Categories */}
        <section className="kc-surface p-5 sm:p-6">
          <h3 className="font-display text-base font-bold text-[#0c0809] mb-1">
            2. Top Spending Categories
          </h3>
          <p className="text-xs text-[#665b60] mb-4">
            Ranked from highest to lowest spend this month.
          </p>
          {analytics.topCategories.length === 0 ? (
            <div className="h-[240px] flex flex-col items-center justify-center text-center space-y-2 text-sm text-[#665b60]">
              <EmptyStateArt variant="chart" className="w-24 h-20" />
              <p>Insufficient expense data for this month.</p>
            </div>
          ) : (
            <div className="h-[264px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={analytics.topCategories.map((c) => ({
                    name: c.category,
                    amount: Math.round(c.amountPaise / 100),
                  }))}
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#ece2ca" horizontal={false} />
                  <XAxis
                    type="number"
                    tickFormatter={(v: number) => formatINRCompact(v * 100)}
                    tick={{ fontSize: 11, fill: '#665b60' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={76}
                    tick={{ fontSize: 12, fill: '#0c0809' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<ChartTooltip />}
                    cursor={{ fill: 'rgba(71, 34, 140, 0.05)' }}
                  />
                  <Bar
                    dataKey="amount"
                    name="Amount"
                    radius={[0, 8, 8, 0]}
                    maxBarSize={28}
                    isAnimationActive={!reducedMotion}
                    animationDuration={480}
                  >
                    {analytics.topCategories.map((entry) => (
                      <Cell key={entry.category} fill={getCategoryVisual(entry.category).chartColor} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Chart 3: Monthly Income vs Expenses */}
      <section className="kc-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="font-display text-base font-bold text-[#0c0809]">
              3. Monthly Income vs Expenses
            </h3>
            <p className="text-xs text-[#665b60] mt-0.5">
              Six-month window ending {formatMonthLabel(selectedMonth, 'short')}.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#4a4044] font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px] bg-[#47228c]" aria-hidden="true" /> Income
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px] bg-[#e38933]" aria-hidden="true" /> Expenses
            </span>
          </div>
        </div>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={analytics.monthlySeries.map((m) => ({
                month: formatMonthLabel(m.monthKey, 'short'),
                Income: m.incomeRupees,
                Expenses: m.expenseRupees,
              }))}
              margin={{ top: 10, right: 12, left: -6, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#ece2ca" vertical={false} />
              <XAxis
                dataKey="month"
                tick={{ fontSize: 12, fill: '#4a4044' }}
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
                maxBarSize={34}
                isAnimationActive={!reducedMotion}
                animationDuration={480}
              />
              <Bar
                dataKey="Expenses"
                fill="#e38933"
                radius={[6, 6, 0, 0]}
                maxBarSize={34}
                isAnimationActive={!reducedMotion}
                animationDuration={480}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Data-Based Insights & Unusual Spending */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 bg-[#eee7fa]/55 border border-[#d6c7f2] rounded-[20px] p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[#47228c] flex items-center gap-2">
            <TrendingUp className="w-[18px] h-[18px] text-[#47228c]" />
            Data-Based Insights
          </h3>
          <ul className="space-y-2.5">
            {analytics.insights.map((line, i) => (
              <li
                key={i}
                className="text-sm text-[#0c0809] bg-white border border-[#d6c7f2]/70 rounded-xl px-3.5 py-2.5 leading-relaxed"
              >
                {line}
              </li>
            ))}
          </ul>
        </section>

        <section className="lg:col-span-5 kc-surface p-5 sm:p-6 space-y-3">
          <h3 className="font-display text-base font-bold text-[#0c0809] flex items-center gap-2">
            <AlertTriangle className="w-[18px] h-[18px] text-[#9a4d09]" />
            Unusual Spending Check
          </h3>
          <p className="text-xs text-[#665b60] leading-relaxed">
            Flags any expense greater than 2× the median of at least 5 earlier expenses in the same category.
          </p>
          {analytics.unusualExpenses.length === 0 ? (
            <p className="text-sm text-[#4a4044] py-3">
              No unusual spikes detected for {formatMonthLabel(selectedMonth, 'short')}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {analytics.unusualExpenses.map((flag) => (
                <div
                  key={flag.tx.id}
                  className="p-3.5 rounded-xl bg-[#fffbeb] border border-[#fde68a] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0c0809]">
                      {flag.tx.note || flag.tx.category}
                    </span>
                    <span className="font-bold tabular text-[#9a4d09]">
                      {formatINR(flag.tx.amountPaise)}
                    </span>
                  </div>
                  <p className="text-[#4a4044]">
                    {flag.tx.category} · {formatDisplayDate(flag.tx.date)} · {flag.ratio.toFixed(1)}× median ({formatINR(flag.medianPaise)} across {flag.priorCount} earlier entries)
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

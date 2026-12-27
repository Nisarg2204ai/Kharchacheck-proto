import React, { useEffect, useState } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Save } from 'lucide-react';
import { EXPENSE_CATEGORIES, ExpenseCategory } from '../types/finance';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatINR, paiseToRupeeString, parseRupeesToPaise } from '../lib/finance/currency';
import { formatMonthLabel, getMonthKey } from '../lib/finance/dates';
import { computeBudgetSnapshot } from '../lib/finance/engine';
import { CategoryIconDisc, getCategoryVisual } from '../components/ui/categoryVisuals';

export const BudgetsPage: React.FC = () => {
  const {
    transactions,
    budgets,
    today,
    carryOverLedger,
    saveBudgetMonth,
    pushToast,
  } = useWorkspace();

  const currentMonth = getMonthKey(today);
  const [selectedMonth, setSelectedMonth] = useState(currentMonth);

  const snapshot = computeBudgetSnapshot(transactions, budgets, today, selectedMonth);
  const exactRecord = budgets.find((b) => b.monthKey === selectedMonth);

  const [overallInput, setOverallInput] = useState('');
  const [catInputs, setCatInputs] = useState<Record<ExpenseCategory, string>>({
    Food: '',
    Travel: '',
    Rent: '',
    Shopping: '',
    Bills: '',
    Other: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setOverallInput(
      exactRecord?.overallBudgetPaise ? paiseToRupeeString(exactRecord.overallBudgetPaise) : ''
    );
    const nextCats = {} as Record<ExpenseCategory, string>;
    for (const c of EXPENSE_CATEGORIES) {
      const val = exactRecord?.categoryBudgetsPaise?.[c];
      nextCats[c] = val && val > 0 ? paiseToRupeeString(val) : '';
    }
    setCatInputs(nextCats);
  }, [selectedMonth, exactRecord]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    let overallBudgetPaise: number | null = null;
    if (overallInput.trim()) {
      const parsed = parseRupeesToPaise(overallInput);
      if (parsed === null || parsed <= 0) {
        pushToast({ text: 'Overall budget must be a positive amount.', tone: 'error' });
        return;
      }
      overallBudgetPaise = parsed;
    }

    const categoryBudgetsPaise: Partial<Record<ExpenseCategory, number>> = {};
    for (const cat of EXPENSE_CATEGORIES) {
      const raw = catInputs[cat].trim();
      if (!raw) continue;
      const parsed = parseRupeesToPaise(raw);
      if (parsed === null || parsed <= 0) {
        pushToast({ text: `${cat} budget must be a positive amount or left empty.`, tone: 'error' });
        return;
      }
      categoryBudgetsPaise[cat] = parsed;
    }

    setSaving(true);
    const ok = await saveBudgetMonth({
      monthKey: selectedMonth,
      overallBudgetPaise,
      categoryBudgetsPaise,
    });
    setSaving(false);
    if (ok) {
      pushToast({
        text: `Budgets saved for ${formatMonthLabel(selectedMonth)}. Carry-over recalculated.`,
        tone: 'success',
      });
    }
  };

  const monthOptions = Array.from(
    new Set([currentMonth, ...carryOverLedger.map((r) => r.monthKey)])
  ).sort().reverse();

  return (
    <div className="space-y-6">
      {/* Month Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0c0809]">
            {formatMonthLabel(selectedMonth)} Budget Plan
          </h2>
          <p className="text-xs text-[#665b60] mt-0.5">
            Overall monthly budget carries over chronologically. Category budgets reset each month.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <label htmlFor="budget-month" className="text-xs font-semibold text-[#4a4044]">
            Month
          </label>
          <input
            id="budget-month"
            type="month"
            value={selectedMonth}
            onChange={(e) => {
              if (e.target.value) setSelectedMonth(e.target.value);
            }}
            className="kc-input w-auto px-3 font-medium tabular"
          />
          {monthOptions.length > 1 && selectedMonth !== currentMonth && (
            <button
              type="button"
              onClick={() => setSelectedMonth(currentMonth)}
              className="kc-btn kc-btn-secondary px-3.5 text-xs"
            >
              Current
            </button>
          )}
        </div>
      </div>

      {/* Overall Summary */}
      <div className="kc-surface p-5 sm:p-6 space-y-5">
        {!snapshot.hasBudget ? (
          <div className="flex items-start gap-3 text-sm text-[#4a4044]">
            <Info className="w-5 h-5 text-[#47228c] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-[#0c0809]">
                No overall budget applies to {formatMonthLabel(selectedMonth)}
              </p>
              <p className="text-xs mt-1 leading-relaxed">
                Set an overall monthly budget below. It applies from {formatMonthLabel(selectedMonth)} onward until you change it. Earlier months never invent a budget.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div>
                <p className="text-xs font-medium text-[#665b60]">Monthly budget</p>
                <p className="font-sans text-xl font-bold tabular text-[#0c0809] mt-1">
                  {formatINR(snapshot.baseBudgetPaise ?? 0)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#665b60]">Carry-in</p>
                <p
                  className={`font-sans text-xl font-bold tabular mt-1 ${
                    snapshot.carryInPaise < 0
                      ? 'text-[#b91c1c]'
                      : snapshot.carryInPaise > 0
                        ? 'text-[#15803d]'
                        : 'text-[#0c0809]'
                  }`}
                >
                  {formatINR(snapshot.carryInPaise, { signed: true })}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#665b60]">Effective budget</p>
                <p className="font-sans text-xl font-bold tabular text-[#47228c] mt-1">
                  {formatINR(snapshot.effectiveBudgetPaise ?? 0)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#665b60]">Money left</p>
                <p
                  className={`font-sans text-xl font-bold tabular mt-1 ${
                    (snapshot.remainingPaise ?? 0) < 0 ? 'text-[#b91c1c]' : 'text-[#0c0809]'
                  }`}
                >
                  {formatINR(snapshot.remainingPaise ?? 0)}
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-[#4a4044] tabular">
                  Amount spent <strong>{formatINR(snapshot.spentPaise)}</strong> of{' '}
                  <strong>{formatINR(snapshot.effectiveBudgetPaise ?? 0)}</strong>
                </span>
                <span className="kc-status-pill tabular">
                  {snapshot.alertLevel === 'danger' && (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-[#b91c1c]" />
                      <span className="text-[#b91c1c]">{Math.round(snapshot.utilizationPercent ?? 0)}% · Over budget</span>
                    </>
                  )}
                  {snapshot.alertLevel === 'warn' && (
                    <>
                      <AlertTriangle className="w-3.5 h-3.5 text-[#9a4d09]" />
                      <span className="text-[#9a4d09]">{Math.round(snapshot.utilizationPercent ?? 0)}% · Approaching limit</span>
                    </>
                  )}
                  {snapshot.alertLevel === 'none' && (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#15803d]" />
                      <span className="text-[#15803d]">{Math.round(snapshot.utilizationPercent ?? 0)}% · On track</span>
                    </>
                  )}
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="relative h-3.5 rounded-full bg-[#eee7fa] overflow-hidden">
                  <div
                    className={`h-full rounded-full kc-bar-fill ${
                      snapshot.alertLevel === 'danger'
                        ? 'bg-[#b91c1c]'
                        : snapshot.alertLevel === 'warn'
                          ? 'bg-[#e38933]'
                          : 'bg-[#47228c]'
                    }`}
                    style={{
                      width: '100%',
                      transform: `scaleX(${Math.min(1, Math.max(0, (snapshot.utilizationPercent ?? 0) / 100))})`,
                    }}
                  />
                  {/* Visual milestone ticks at 25%, 50%, 80% */}
                  {[25, 50, 80].map((mark) => (
                    <span
                      key={mark}
                      aria-hidden="true"
                      className="absolute top-0 bottom-0 w-px bg-white/80"
                      style={{ left: `${mark}%` }}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between text-[10px] font-semibold text-[#665b60] tabular">
                  <span>0%</span>
                  <span>25%</span>
                  <span>50%</span>
                  <span className="text-[#9a4d09]">80% warn</span>
                  <span className="text-[#b91c1c]">100% limit</span>
                </div>
              </div>
              <p className="font-mono text-[11px] text-[#47228c] bg-[#eee7fa]/70 border border-[#d6c7f2] rounded-xl px-3 py-2 pt-2">
                Safe to spend today: {snapshot.safeToSpendFormula}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Category Progress + Editor Form */}
      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 kc-surface p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-[#0c0809]">
            Edit Budgets for {formatMonthLabel(selectedMonth, 'short')}
          </h3>

          <div>
            <label htmlFor="overall-budget" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
              Overall Monthly Budget
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-[#47228c] pointer-events-none">
                ₹
              </span>
              <input
                id="overall-budget"
                type="text"
                inputMode="decimal"
                placeholder={
                  snapshot.baseBudgetPaise
                    ? `Inherits ${paiseToRupeeString(snapshot.baseBudgetPaise)}`
                    : 'e.g., 45000'
                }
                value={overallInput}
                onChange={(e) => setOverallInput(e.target.value)}
                className="kc-input min-h-[48px] pl-8 text-base tabular font-bold"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#ece2ca] space-y-3">
            <p className="text-xs text-[#665b60]">
              Optional category limits (do <strong>not</strong> carry over to the next month):
            </p>
            <div className="grid grid-cols-2 gap-3">
              {EXPENSE_CATEGORIES.map((cat) => (
                <div key={cat}>
                  <label className="block text-xs font-medium text-[#4a4044] mb-1">{cat}</label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#665b60] pointer-events-none">
                      ₹
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="No limit"
                      value={catInputs[cat]}
                      onChange={(e) => setCatInputs((prev) => ({ ...prev, [cat]: e.target.value }))}
                      className="kc-input pl-7 tabular"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full kc-btn kc-btn-accent"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Budget Settings'}
          </button>
        </div>

        {/* Category Utilization Bars */}
        <div className="lg:col-span-7 kc-surface p-5 sm:p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-[#0c0809]">
            Category Budget Usage
          </h3>
          <div className="space-y-4">
            {snapshot.categoryUsage.map((cu) => {
              const pct = cu.percentUsed ?? 0;
              const isWarn = cu.alertLevel === 'warn';
              const isDanger = cu.alertLevel === 'danger';
              const catRemaining = cu.budgetPaise !== null ? cu.budgetPaise - cu.spentPaise : null;
              const vis = getCategoryVisual(cu.category);
              return (
                <div
                  key={cu.category}
                  className={`p-3.5 rounded-2xl border space-y-2 transition-colors ${
                    isDanger
                      ? 'bg-[#fffafa] border-[#fecaca]'
                      : isWarn
                        ? 'bg-[#fffef6] border-[#fde68a]'
                        : 'bg-[#fdfcff] border-[#ece2ca]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <span className="inline-flex items-center gap-2 font-bold text-[#0c0809]">
                      <CategoryIconDisc category={cu.category} size="sm" />
                      <span aria-hidden="true">{vis.emoji}</span>
                      <span>{cu.category}</span>
                    </span>
                    <span className="tabular text-xs flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[#0c0809]">{formatINR(cu.spentPaise)}</span>
                      <span className="text-[#665b60]">
                        {cu.budgetPaise ? `of ${formatINR(cu.budgetPaise)}` : '· No limit'}
                      </span>
                      {isDanger && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] px-2 py-0.5 rounded-full text-[11px]">
                          <AlertCircle className="w-3 h-3" /> {Math.round(pct)}% Exceeded
                        </span>
                      )}
                      {isWarn && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#9a4d09] bg-[#fffbeb] border border-[#fde68a] px-2 py-0.5 rounded-full text-[11px]">
                          <AlertTriangle className="w-3 h-3" /> {Math.round(pct)}% Warning
                        </span>
                      )}
                      {!isDanger && !isWarn && cu.budgetPaise !== null && (
                        <span className="inline-flex items-center gap-1 font-bold text-[#15803d] bg-[#eafbf0] border border-[#b7ebc9] px-2 py-0.5 rounded-full text-[11px]">
                          <CheckCircle2 className="w-3 h-3" /> {Math.round(pct)}% On track
                        </span>
                      )}
                    </span>
                  </div>
                  {cu.budgetPaise !== null && (
                    <>
                      <div className="relative h-2.5 rounded-full bg-[#eee7fa] overflow-hidden">
                        <div
                          className={`h-full rounded-full kc-bar-fill ${
                            isDanger ? 'bg-[#b91c1c]' : isWarn ? 'bg-[#e38933]' : 'bg-[#47228c]'
                          }`}
                          style={{
                            width: '100%',
                            transform: `scaleX(${Math.min(1, Math.max(0, pct / 100))})`,
                          }}
                        />
                        <span
                          aria-hidden="true"
                          className="absolute top-0 bottom-0 w-px bg-white/85"
                          style={{ left: '80%' }}
                        />
                      </div>
                      <p className="text-[11px] tabular text-[#665b60]">
                        {catRemaining !== null && catRemaining < 0
                          ? `Over limit by ${formatINR(Math.abs(catRemaining))}`
                          : `${formatINR(catRemaining ?? 0)} left in ${cu.category}`}
                      </p>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </form>

      {/* Carry-Over Ledger */}
      <section className="kc-surface overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#e5dac0]">
          <h3 className="font-display text-base font-bold text-[#0c0809]">
            Month-by-Month Carry-Over Ledger
          </h3>
          <p className="text-xs text-[#665b60] mt-1 leading-relaxed">
            Effective Budget = Base Budget + Carry-In · Carry-Out = Effective Budget − Spending. Editing any past month recalculates every row below it live.
          </p>
        </div>

        {carryOverLedger.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#665b60]">
            No budget history yet. Set a budget or add transactions to populate the ledger.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-[#f7f1e3] border-b border-[#e5dac0] text-left text-xs font-semibold text-[#4a4044]">
                  <th className="py-3.5 px-4">Month</th>
                  <th className="py-3.5 px-4 text-right">Base Budget</th>
                  <th className="py-3.5 px-4 text-right">Carry-In</th>
                  <th className="py-3.5 px-4 text-right">Effective Budget</th>
                  <th className="py-3.5 px-4 text-right">Spending</th>
                  <th className="py-3.5 px-4 text-right">Carry-Out</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ece2ca]">
                {carryOverLedger.map((row) => (
                  <tr
                    key={row.monthKey}
                    className={`transition-colors ${
                      row.monthKey === currentMonth ? 'bg-[#f2edf9]/60 font-semibold' : 'hover:bg-[#f2edf9]/30'
                    }`}
                  >
                    <td className="py-3 px-4 whitespace-nowrap text-[#0c0809]">
                      {formatMonthLabel(row.monthKey, 'short')}
                      {!row.hasTransactions && row.baseBudgetPaise !== null && (
                        <span className="ml-1.5 text-[11px] font-normal text-[#665b60]">· Empty month</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right tabular text-[#4a4044]">
                      {row.baseBudgetPaise !== null ? formatINR(row.baseBudgetPaise) : '—'}
                    </td>
                    <td
                      className={`py-3 px-4 text-right tabular ${
                        row.baseBudgetPaise === null
                          ? 'text-[#665b60]'
                          : row.carryInPaise < 0
                            ? 'text-[#b91c1c]'
                            : row.carryInPaise > 0
                              ? 'text-[#15803d]'
                              : 'text-[#4a4044]'
                      }`}
                    >
                      {row.baseBudgetPaise !== null ? formatINR(row.carryInPaise, { signed: true }) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular font-semibold text-[#47228c]">
                      {row.effectiveBudgetPaise !== null ? formatINR(row.effectiveBudgetPaise) : '—'}
                    </td>
                    <td className="py-3 px-4 text-right tabular text-[#0c0809]">
                      {formatINR(row.spentPaise)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right tabular font-bold ${
                        row.carryOutPaise === null
                          ? 'text-[#665b60]'
                          : row.carryOutPaise < 0
                            ? 'text-[#b91c1c]'
                            : 'text-[#15803d]'
                      }`}
                    >
                      {row.carryOutPaise !== null ? formatINR(row.carryOutPaise, { signed: true }) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

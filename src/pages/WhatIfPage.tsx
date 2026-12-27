import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { EXPENSE_CATEGORIES, ExpenseCategory, TransactionRecord } from '../types/finance';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatINR, parseRupeesToPaise } from '../lib/finance/currency';
import { computeWhatIf } from '../lib/finance/engine';
import { ConfirmModal } from '../components/modals/ConfirmModal';

export const WhatIfPage: React.FC = () => {
  const {
    transactions,
    recurring,
    budgets,
    today,
    saveTransaction,
    pushToast,
    setActivePage,
  } = useWorkspace();

  const [amountInput, setAmountInput] = useState('2000');
  const [category, setCategory] = useState<ExpenseCategory>('Shopping');
  const [note, setNote] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const parsedPaise = useMemo(() => parseRupeesToPaise(amountInput) ?? 0, [amountInput]);

  const simulation = useMemo(() => {
    if (parsedPaise <= 0) return null;
    return computeWhatIf(
      transactions,
      recurring,
      budgets,
      today,
      parsedPaise,
      category,
      note.trim() || `Planned ${category} purchase`
    );
  }, [transactions, recurring, budgets, today, parsedPaise, category, note]);

  const handleConfirmAdd = async () => {
    if (parsedPaise <= 0) return;
    const tx: TransactionRecord = {
      id: `tx_wi_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      date: today,
      type: 'expense',
      category,
      amountPaise: parsedPaise,
      note: note.trim() || `Planned ${category} purchase`,
      isRecurring: false,
      subscriptionId: null,
    };
    const ok = await saveTransaction(tx, true);
    setConfirmOpen(false);
    if (ok) {
      pushToast({ text: 'Added simulated purchase as a real transaction.', tone: 'success' });
      setActivePage('transactions');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Input Form */}
        <section className="lg:col-span-5 kc-surface p-6 space-y-4">
          <div className="space-y-1.5">
            <span className="kc-sticker">🤔 Before you spend</span>
            <h2 className="font-display text-lg font-extrabold text-[#0c0809]">
              Test a Purchase Before Spending
            </h2>
            <p className="text-xs text-[#665b60] leading-relaxed">
              Simulations never create real transactions automatically. Review the impact first.
            </p>
          </div>

          <div>
            <label htmlFor="wi-amount" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
              Proposed Amount
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-[#47228c] pointer-events-none">
                ₹
              </span>
              <input
                id="wi-amount"
                type="text"
                inputMode="decimal"
                placeholder="e.g., 2000"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                className="kc-input min-h-[50px] pl-9 text-xl font-bold tabular text-[#0c0809]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="wi-category" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
              Category
            </label>
            <select
              id="wi-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="kc-input px-3.5 font-medium"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="wi-note" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
              Note (optional)
            </label>
            <input
              id="wi-note"
              type="text"
              placeholder="e.g., New headphones, weekend trip"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="kc-input"
            />
          </div>

          <button
            type="button"
            disabled={!simulation}
            onClick={() => setConfirmOpen(true)}
            className="w-full kc-btn kc-btn-accent min-h-[48px]"
          >
            <Plus className="w-4 h-4" />
            Add as Real Transaction
          </button>
        </section>

        {/* Verdict & Before/After Table */}
        <section className="lg:col-span-7 kc-surface p-6 flex flex-col justify-between space-y-5">
          {!simulation ? (
            <div className="flex-1 flex items-center justify-center text-sm text-[#665b60] py-12 text-center">
              Enter a positive rupee amount to preview its impact on today&apos;s budget and month-end forecast.
            </div>
          ) : (
            <>
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  simulation.verdict === 'Over budget'
                    ? 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]'
                    : simulation.verdict === 'Tight'
                      ? 'bg-[#fffbeb] border-[#fde68a] text-[#9a4d09]'
                      : 'bg-[#ecfdf3] border-[#bbf7d0] text-[#15803d]'
                }`}
              >
                {simulation.verdict === 'Over budget' ? (
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                ) : simulation.verdict === 'Tight' ? (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-display text-lg font-bold">
                    Verdict: {simulation.verdict}
                  </p>
                  <p className="text-sm text-[#0c0809]/85 mt-0.5">{simulation.verdictReason}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="border-b border-[#e5dac0] text-left text-xs font-semibold text-[#665b60]">
                      <th className="py-2.5 pr-3">Metric</th>
                      <th className="py-2.5 px-3 text-right">Before</th>
                      <th className="py-2.5 pl-3 text-right">After</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#ece2ca] tabular">
                    <tr>
                      <td className="py-3.5 pr-3 font-medium text-[#0c0809]">Money left</td>
                      <td className="py-3.5 px-3 text-right text-[#4a4044]">
                        {simulation.before.remainingPaise !== null
                          ? formatINR(simulation.before.remainingPaise)
                          : 'No budget'}
                      </td>
                      <td
                        className={`py-3.5 pl-3 text-right font-bold ${
                          simulation.after.remainingPaise !== null && simulation.after.remainingPaise < 0
                            ? 'text-[#b91c1c]'
                            : 'text-[#0c0809]'
                        }`}
                      >
                        {simulation.after.remainingPaise !== null
                          ? formatINR(simulation.after.remainingPaise)
                          : 'No budget'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-3 font-medium text-[#0c0809]">Safe to spend / day</td>
                      <td className="py-3.5 px-3 text-right text-[#4a4044]">
                        {simulation.before.safeToSpendPaise !== null
                          ? formatINR(simulation.before.safeToSpendPaise, { showDecimals: 'always' })
                          : '—'}
                      </td>
                      <td className="py-3.5 pl-3 text-right font-bold text-[#47228c]">
                        {simulation.after.safeToSpendPaise !== null
                          ? formatINR(simulation.after.safeToSpendPaise, { showDecimals: 'always' })
                          : '—'}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-3 font-medium text-[#0c0809]">{category} Spending</td>
                      <td className="py-3.5 px-3 text-right text-[#4a4044]">
                        {formatINR(simulation.before.categorySpentPaise)}
                        {simulation.before.categoryPercent !== null
                          ? ` (${Math.round(simulation.before.categoryPercent)}%)`
                          : ''}
                      </td>
                      <td className="py-3.5 pl-3 text-right font-bold text-[#0c0809]">
                        {formatINR(simulation.after.categorySpentPaise)}
                        {simulation.after.categoryPercent !== null
                          ? ` (${Math.round(simulation.after.categoryPercent)}%)`
                          : ''}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-3.5 pr-3 font-medium text-[#0c0809]">Estimated spending</td>
                      <td className="py-3.5 px-3 text-right text-[#4a4044]">
                        {formatINR(simulation.before.projectedTotalPaise, { showDecimals: 'always' })}
                      </td>
                      <td className="py-3.5 pl-3 text-right font-bold text-[#0c0809]">
                        {formatINR(simulation.after.projectedTotalPaise, { showDecimals: 'always' })}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {simulation.newAlerts.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-[#ece2ca]">
                  <p className="text-xs font-semibold text-[#9a4d09]">New alerts triggered:</p>
                  {simulation.newAlerts.map((a) => (
                    <p key={a.id} className="text-xs text-[#0c0809] flex items-center gap-2">
                      {a.severity === 'danger' ? (
                        <AlertCircle className="w-3.5 h-3.5 text-[#b91c1c] shrink-0" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-[#9a4d09] shrink-0" />
                      )}
                      <span>
                        <strong>{a.title}:</strong> {a.detail}
                      </span>
                    </p>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title="Add as real transaction?"
        description={`Save a real expense of ${formatINR(parsedPaise)} under ${category} dated ${today}?`}
        confirmLabel="Add Transaction"
        tone="primary"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => void handleConfirmAdd()}
      />
    </div>
  );
};

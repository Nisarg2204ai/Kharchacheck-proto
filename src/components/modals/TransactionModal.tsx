import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AlertTriangle, Calendar, CheckCircle2, Info, X } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  TransactionRecord,
  TransactionType,
  VALIDATION_LIMITS,
} from '../../types/finance';
import { formatINR, paiseToRupeeString, parseRupeesToPaise } from '../../lib/finance/currency';
import { isValidDateString } from '../../lib/finance/dates';
import { computeBeforeYouSpendPreview } from '../../lib/finance/engine';
import { readLastExpenseCategory, writeLastExpenseCategory } from '../../lib/storage/localAdapter';
import { useWorkspace } from '../../context/WorkspaceContext';
import { getCategoryVisual } from '../ui/categoryVisuals';

interface Props {
  open: boolean;
  onClose: () => void;
  editing: TransactionRecord | null;
}

export const TransactionModal: React.FC<Props> = ({ open, onClose, editing }) => {
  const {
    transactions,
    budgets,
    today,
    defaultExpenseCategory,
    saveTransaction,
    pushToast,
  } = useWorkspace();
  const [type, setType] = useState<TransactionType>('expense');
  const [date, setDate] = useState(today);
  const [category, setCategory] = useState<ExpenseCategory | 'Income'>('Food');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const amountInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setType(editing.type);
      setDate(editing.date);
      setCategory(editing.category);
      setAmount(paiseToRupeeString(editing.amountPaise));
      setNote(editing.note);
      setIsRecurring(editing.isRecurring);
    } else {
      setType('expense');
      setDate(today);
      setCategory(defaultExpenseCategory ?? readLastExpenseCategory());
      setAmount('');
      setNote('');
      setIsRecurring(false);
    }
    setError(null);

    const raf = window.requestAnimationFrame(() => {
      amountInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [open, editing, today, defaultExpenseCategory]);

  const parsedAmountPaise = useMemo(() => parseRupeesToPaise(amount), [amount]);

  // Real-time Before-You-Spend preview using shared finance engine (never saves temp tx)
  const preview = useMemo(() => {
    if (!open || type !== 'expense') return null;
    const cat: ExpenseCategory =
      category !== 'Income' && (EXPENSE_CATEGORIES as readonly string[]).includes(category)
        ? (category as ExpenseCategory)
        : 'Other';
    return computeBeforeYouSpendPreview(transactions, budgets, today, {
      amountPaise: parsedAmountPaise,
      category: cat,
      date,
      isRecurring,
      editingTransactionId: editing?.id ?? null,
    });
  }, [open, type, parsedAmountPaise, category, date, isRecurring, transactions, budgets, today, editing]);

  if (!open) return null;

  const isFuture = isValidDateString(date) && date > today;

  const handleTypeChange = (nextType: TransactionType) => {
    setType(nextType);
    if (nextType === 'income') {
      setCategory('Income');
      setIsRecurring(false);
    } else if (category === 'Income') {
      setCategory(defaultExpenseCategory ?? readLastExpenseCategory());
    }
  };

  const handleCategoryChange = (nextCat: ExpenseCategory) => {
    setCategory(nextCat);
    writeLastExpenseCategory(nextCat);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidDateString(date)) {
      setError('Please enter a valid local date in YYYY-MM-DD format.');
      return;
    }

    const amountPaise = parseRupeesToPaise(amount);
    if (amountPaise === null || amountPaise <= 0) {
      setError('Amount must be a positive number greater than ₹0 (up to 2 decimal places).');
      return;
    }

    const finalCategory = type === 'income' ? 'Income' : category;
    if (type === 'expense' && !EXPENSE_CATEGORIES.includes(finalCategory as ExpenseCategory)) {
      setError('Please select a valid expense category.');
      return;
    }

    if (type === 'expense') {
      writeLastExpenseCategory(finalCategory as ExpenseCategory);
    }

    const cleanNote = note.trim().slice(0, VALIDATION_LIMITS.MAX_NOTE_LENGTH);
    const tx: TransactionRecord = {
      id: editing?.id ?? `tx_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      date,
      type,
      category: finalCategory,
      amountPaise,
      note: cleanNote,
      isRecurring: type === 'expense' ? isRecurring : false,
      subscriptionId: editing?.subscriptionId ?? null,
    };

    setSubmitting(true);
    const ok = await saveTransaction(tx, !editing);
    setSubmitting(false);
    if (ok) {
      pushToast({
        text: editing
          ? 'Transaction updated.'
          : isFuture
            ? 'Scheduled transaction saved.'
            : 'Transaction added.',
        tone: 'success',
      });
      onClose();
    }
  };

  const previewToneClass =
    preview?.severity === 'danger'
      ? 'bg-[#fef2f2] border-[#fecaca] text-[#b91c1c]'
      : preview?.severity === 'warn'
        ? 'bg-[#fffbeb] border-[#fde68a] text-[#9a4d09]'
        : preview?.severity === 'none'
          ? 'bg-[#ecfdf3] border-[#bbf7d0] text-[#15803d]'
          : 'bg-[#f2edf9] border-[#d9cee9] text-[#47228c]';

  const PreviewIcon =
    preview?.severity === 'danger'
      ? AlertCircle
      : preview?.severity === 'warn'
        ? AlertTriangle
        : preview?.severity === 'none'
          ? CheckCircle2
          : Info;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0c0809]/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-lg bg-[#fffefa] rounded-t-2xl sm:rounded-[18px] border border-[#e5dac0] p-5 sm:p-6 max-h-[92vh] overflow-y-auto kc-card-reveal"
        style={{ boxShadow: 'var(--shadow-modal)' }}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 id="tx-modal-title" className="font-display text-xl font-bold text-[#0c0809]">
            {editing ? 'Edit transaction' : 'Add transaction'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2e9d2] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Type Switch */}
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f2e9d2]">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                type === 'expense'
                  ? 'bg-[#47228c] text-[#faf3e1] shadow-sm'
                  : 'text-[#4a4044] hover:text-[#0c0809]'
              }`}
            >
              Expense
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                type === 'income'
                  ? 'bg-[#15803d] text-white shadow-sm'
                  : 'text-[#4a4044] hover:text-[#0c0809]'
              }`}
            >
              Income
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-amount" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                Amount
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-[#47228c] pointer-events-none">
                  ₹
                </span>
                <input
                  ref={amountInputRef}
                  id="tx-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    if (error) setError(null);
                  }}
                  required
                  className="kc-input pl-8 text-base tabular font-bold text-[#0c0809]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="tx-date" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                Date (YYYY-MM-DD)
              </label>
              <input
                id="tx-date"
                type="date"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  if (error) setError(null);
                }}
                required
                className="kc-input px-3 tabular"
              />
            </div>
          </div>

          {isFuture && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[#f2edf9] border border-[#d9cee9] text-[#47228c] text-xs font-medium">
              <Calendar className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                This date is after {today}. It will be labeled <strong>Scheduled</strong> and excluded from actual spending totals until that day arrives.
              </span>
            </div>
          )}

          <div>
            <label htmlFor="tx-category" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
              Category
            </label>
            {type === 'income' ? (
              <input
                id="tx-category"
                type="text"
                value="Income"
                disabled
                className="kc-input font-medium"
              />
            ) : (
              <select
                id="tx-category"
                value={category}
                onChange={(e) => handleCategoryChange(e.target.value as ExpenseCategory)}
                className="kc-input px-3 font-medium"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {getCategoryVisual(cat).emoji} {cat}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Real-time Before-You-Spend Preview (informational only; never blocks save) */}
          {type === 'expense' && preview && (
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 text-xs ${previewToneClass}`}
              aria-live="polite"
            >
              <div className="flex items-start gap-2">
                <PreviewIcon className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-bold leading-snug">{preview.message}</p>
                  {preview.detailMessages.map((line, i) => (
                    <p key={i} className="text-[#0c0809]/85 mt-0.5 leading-snug">
                      {line}
                    </p>
                  ))}
                </div>
              </div>

              {(preview.status === 'ok' || preview.status === 'past_month') && (
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-current/15 text-[#0c0809] tabular">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-semibold text-[#665b60]">Current position</p>
                    <p>
                      Left:{' '}
                      <strong>
                        {preview.current.remainingPaise !== null
                          ? formatINR(preview.current.remainingPaise)
                          : '—'}
                      </strong>
                    </p>
                    <p>
                      Safe:{' '}
                      <strong>
                        {preview.current.safeToSpendPaise !== null
                          ? `${formatINR(preview.current.safeToSpendPaise, { showDecimals: 'always' })}/d`
                          : '—'}
                      </strong>
                    </p>
                    <p>
                      {category}:{' '}
                      <strong>
                        {formatINR(preview.current.categorySpentPaise)}
                        {preview.current.categoryPercent !== null
                          ? ` (${Math.round(preview.current.categoryPercent)}%)`
                          : ''}
                      </strong>
                    </p>
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-semibold text-[#665b60]">After this expense</p>
                    <p>
                      Left:{' '}
                      <strong>
                        {preview.after.remainingPaise !== null
                          ? formatINR(preview.after.remainingPaise)
                          : '—'}
                      </strong>
                      {preview.after.utilizationPercent !== null && (
                        <span className="text-[#665b60]">
                          {' '}
                          ({Math.round(preview.after.utilizationPercent)}%)
                        </span>
                      )}
                    </p>
                    <p>
                      Safe:{' '}
                      <strong>
                        {preview.after.safeToSpendPaise !== null
                          ? `${formatINR(preview.after.safeToSpendPaise, { showDecimals: 'always' })}/d`
                          : '—'}
                      </strong>
                    </p>
                    <p>
                      {category}:{' '}
                      <strong>
                        {formatINR(preview.after.categorySpentPaise)}
                        {preview.after.categoryPercent !== null
                          ? ` (${Math.round(preview.after.categoryPercent)}%)`
                          : ''}
                      </strong>
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div>
            <label htmlFor="tx-note" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
              Note (optional)
            </label>
            <input
              id="tx-note"
              type="text"
              maxLength={VALIDATION_LIMITS.MAX_NOTE_LENGTH}
              placeholder="e.g., Weekly groceries, Metro pass"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="kc-input"
            />
          </div>

          {type === 'expense' && (
            <label className="flex items-center gap-3 p-3 rounded-xl bg-[#f2e9d2]/45 border border-[#e5dac0] cursor-pointer min-h-[44px]">
              <input
                type="checkbox"
                checked={isRecurring}
                onChange={(e) => setIsRecurring(e.target.checked)}
                className="w-4 h-4 accent-[#47228c]"
              />
              <span className="text-sm text-[#0c0809]">
                Mark as recurring expense{' '}
                <span className="text-[#665b60] text-xs">(e.g., rent or fixed bill)</span>
              </span>
            </label>
          )}

          {error && (
            <p
              className="text-sm text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3.5 py-2.5"
              role="alert"
            >
              {error}
            </p>
          )}

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 kc-btn kc-btn-neutral"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 kc-btn kc-btn-accent"
            >
              {submitting ? 'Saving...' : editing ? 'Save changes' : 'Add transaction'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

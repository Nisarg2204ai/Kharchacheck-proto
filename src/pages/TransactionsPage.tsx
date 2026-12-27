import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Download,
  Pencil,
  Plus,
  Search,
  Trash2,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import {
  CsvImportReport,
  EXPENSE_CATEGORIES,
  TransactionRecord,
} from '../types/finance';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatINR } from '../lib/finance/currency';
import { formatDisplayDate } from '../lib/finance/dates';
import { isFutureScheduled } from '../lib/finance/engine';
import {
  exportTransactionsToCsv,
  getSampleTransactionsCsv,
  importTransactionsFromCsv,
  triggerCsvDownload,
} from '../lib/finance/csv';
import { ConfirmModal } from '../components/modals/ConfirmModal';
import { CategoryBadge, CategoryIconDisc } from '../components/ui/categoryVisuals';
import { EmptyStateArt } from '../components/ui/EmptyStateArt';

export const TransactionsPage: React.FC = () => {
  const {
    transactions,
    today,
    setQuickAddOpen,
    setEditingTransaction,
    deleteTransaction,
    undoLastDelete,
    hasUndoableDelete,
    importTransactions,
    transactionSearch: search,
    setTransactionSearch: setSearch,
    pushToast,
  } = useWorkspace();

  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'income'>('all');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [pendingDelete, setPendingDelete] = useState<TransactionRecord | null>(null);
  const [importReport, setImportReport] = useState<CsvImportReport | null>(null);
  const [csvModalOpen, setCsvModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...transactions]
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
        if (fromDate && tx.date < fromDate) return false;
        if (toDate && tx.date > toDate) return false;
        if (q) {
          const hay = `${tx.note} ${tx.category} ${tx.date} ${tx.type}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [transactions, search, categoryFilter, typeFilter, fromDate, toDate]);

  const actualFilteredExpenses = useMemo(
    () =>
      filtered
        .filter((tx) => tx.type === 'expense' && !isFutureScheduled(tx, today))
        .reduce((s, t) => s + t.amountPaise, 0),
    [filtered, today]
  );

  const actualFilteredIncome = useMemo(
    () =>
      filtered
        .filter((tx) => tx.type === 'income' && !isFutureScheduled(tx, today))
        .reduce((s, t) => s + t.amountPaise, 0),
    [filtered, today]
  );

  const hasFilters = Boolean(search || categoryFilter !== 'all' || typeFilter !== 'all' || fromDate || toDate);

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setTypeFilter('all');
    setFromDate('');
    setToDate('');
  };

  const handleExportCsv = () => {
    const csv = exportTransactionsToCsv(transactions);
    triggerCsvDownload(`kharchacheck-transactions-${today}.csv`, csv);
    pushToast({ text: `Exported ${transactions.length} transactions to CSV.`, tone: 'success' });
  };

  const handleSampleCsv = () => {
    const sample = getSampleTransactionsCsv(today);
    triggerCsvDownload('kharchacheck-sample-transactions.csv', sample);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const report = importTransactionsFromCsv(text, transactions);
    setImportReport(report);
    if (report.imported.length > 0) {
      await importTransactions(report.imported);
      pushToast({
        text: `Imported ${report.imported.length} transactions (${report.skippedCount} skipped, ${report.rejected.length} rejected).`,
        tone: 'success',
      });
    } else {
      pushToast({
        text: `No new rows imported (${report.skippedCount} skipped, ${report.rejected.length} rejected).`,
        tone: 'info',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-sm text-[#4a4044] tabular">
          <strong className="text-[#0c0809]">{filtered.length}</strong> entries
          <span aria-hidden="true" className="mx-1.5 text-[#a3969b]">·</span>
          Income <strong className="text-[#15803d]">+{formatINR(actualFilteredIncome)}</strong>
          <span aria-hidden="true" className="mx-1.5 text-[#a3969b]">·</span>
          Expenses <strong className="text-[#0c0809]">−{formatINR(actualFilteredExpenses)}</strong>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasUndoableDelete && (
            <button
              type="button"
              onClick={() => void undoLastDelete()}
              className="kc-btn kc-btn-secondary px-3.5 text-xs"
            >
              <Undo2 className="w-3.5 h-3.5" /> Undo delete
            </button>
          )}
          <button
            type="button"
            onClick={() => setCsvModalOpen(true)}
            className="kc-btn kc-btn-neutral px-3.5 text-xs"
          >
            <Upload className="w-3.5 h-3.5" /> Import CSV
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={transactions.length === 0}
            className="kc-btn kc-btn-neutral px-3.5 text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingTransaction(null);
              setQuickAddOpen(true);
            }}
            className="kc-btn kc-btn-accent px-4 text-xs"
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="kc-surface p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#665b60] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search note, category, or date..."
              aria-label="Search transactions"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="kc-input pl-10 pr-3"
            />
          </div>

          <select
            aria-label="Filter by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'expense' | 'income')}
            className="kc-input px-3"
          >
            <option value="all">All types</option>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="kc-input px-3"
          >
            <option value="all">All categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
            <option value="Income">Income</option>
          </select>

          <div className="grid grid-cols-2 gap-2 lg:col-span-1">
            <input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="kc-input min-w-0 px-2 text-xs tabular"
            />
            <input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="kc-input min-w-0 px-2 text-xs tabular"
            />
          </div>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between text-xs pt-1 border-t border-[#ece2ca]">
            <span className="text-[#665b60]">Multiple filters applied together.</span>
            <button
              type="button"
              onClick={clearFilters}
              className="kc-btn kc-btn-tertiary min-h-[44px] px-2.5 text-xs"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block kc-surface overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            hasTransactions={transactions.length > 0}
            onAdd={() => {
              setEditingTransaction(null);
              setQuickAddOpen(true);
            }}
            onClear={clearFilters}
          />
        ) : (
          <div className="overflow-x-auto max-h-[68vh]">
            <table className="w-full text-sm border-collapse">
              <thead className="sticky top-0 z-10 bg-[#f7f1e3] border-b border-[#e5dac0]">
                <tr className="text-left text-xs font-semibold text-[#4a4044]">
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Note</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Type</th>
                  <th className="py-3.5 px-4 text-right">Amount</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ece2ca]">
                {filtered.map((tx) => {
                  const scheduled = isFutureScheduled(tx, today);
                  const isInc = tx.type === 'income';
                  return (
                    <tr
                      key={tx.id}
                      className="hover:bg-[#f2edf9]/45 transition-colors"
                    >
                      <td className="py-3 px-4 whitespace-nowrap tabular text-[#4a4044]">
                        {formatDisplayDate(tx.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <CategoryIconDisc category={tx.category} size="sm" />
                          <div>
                            <span className="font-semibold text-[#0c0809]">{tx.note || tx.category}</span>
                            {scheduled && (
                              <span className="ml-2 inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#eee7fa] text-[#47228c]">
                                <Calendar className="w-3 h-3" /> Scheduled
                              </span>
                            )}
                            {tx.isRecurring && (
                              <span className="ml-1.5 text-[11px] font-medium text-[#665b60]">· 🔁 Recurring</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <CategoryBadge category={tx.category} />
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                            isInc
                              ? 'bg-[#eafbf0] text-[#15803d]'
                              : 'bg-[#f5f0e6] text-[#4a4044]'
                          }`}
                        >
                          {tx.type}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-bold tabular whitespace-nowrap ${
                          isInc ? 'text-[#15803d]' : 'text-[#0c0809]'
                        }`}
                      >
                        {isInc ? '+' : '−'}
                        {formatINR(tx.amountPaise)}
                      </td>
                      <td className="py-2 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTransaction(tx);
                              setQuickAddOpen(true);
                            }}
                            aria-label={`Edit ${tx.note || tx.category}`}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2edf9] hover:text-[#47228c] transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDelete(tx)}
                            aria-label={`Delete ${tx.note || tx.category}`}
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-2.5">
        {filtered.length === 0 ? (
          <div className="kc-surface">
            <EmptyState
              hasTransactions={transactions.length > 0}
              onAdd={() => {
                setEditingTransaction(null);
                setQuickAddOpen(true);
              }}
              onClear={clearFilters}
            />
          </div>
        ) : (
          filtered.map((tx) => {
            const scheduled = isFutureScheduled(tx, today);
            const isInc = tx.type === 'income';
            return (
              <div key={tx.id} className="kc-surface-interactive p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <CategoryIconDisc category={tx.category} size="md" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0c0809] break-words">
                        {tx.note || tx.category}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <CategoryBadge category={tx.category} />
                        <span className="text-[11px] text-[#665b60]">
                          {formatDisplayDate(tx.date)}
                          {scheduled ? ' · Scheduled' : ''}
                          {tx.isRecurring ? ' · 🔁' : ''}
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
                <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#ece2ca]">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTransaction(tx);
                      setQuickAddOpen(true);
                    }}
                    className="kc-btn kc-btn-tertiary px-3 text-xs text-[#4a4044]"
                  >
                    <Pencil className="w-3.5 h-3.5" /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(tx)}
                    className="kc-btn kc-btn-destructive-soft px-3 text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* CSV Import Modal */}
      {csvModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0c0809]/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="csv-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCsvModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-lg bg-[#fffefa] rounded-[18px] border border-[#e5dac0] p-6 max-h-[88vh] overflow-y-auto space-y-4 kc-card-reveal"
            style={{ boxShadow: 'var(--shadow-modal)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="csv-modal-title" className="font-display text-lg font-bold text-[#0c0809]">
                Import Transactions CSV
              </h2>
              <button
                type="button"
                onClick={() => setCsvModalOpen(false)}
                aria-label="Close CSV dialog"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2e9d2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#4a4044] leading-relaxed">
              Expected columns:{' '}
              <code className="font-mono bg-[#f2e9d2] px-1.5 py-0.5 rounded">
                date,type,category,amount,note
              </code>
              . Handles quoted commas, UTF-8 BOM, and CRLF. Exact duplicates (matching date, type, category, amount, and trimmed note) are skipped automatically.
            </p>
            <div className="flex flex-wrap gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void handleFileSelected(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="kc-btn kc-btn-accent px-4"
              >
                <Upload className="w-4 h-4" /> Choose CSV File
              </button>
              <button
                type="button"
                onClick={handleSampleCsv}
                className="kc-btn kc-btn-neutral px-4"
              >
                <Download className="w-4 h-4" /> Sample CSV
              </button>
            </div>

            {importReport && (
              <div className="space-y-3 pt-3 border-t border-[#e5dac0]">
                <div className="grid grid-cols-3 gap-2.5 text-center">
                  <div className="p-3 rounded-xl bg-[#ecfdf3] border border-[#bbf7d0] text-[#15803d]">
                    <p className="text-lg font-bold tabular">{importReport.imported.length}</p>
                    <p className="text-[11px] font-semibold">Imported</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#f2edf9] border border-[#d9cee9] text-[#47228c]">
                    <p className="text-lg font-bold tabular">{importReport.skippedCount}</p>
                    <p className="text-[11px] font-semibold">Skipped</p>
                  </div>
                  <div className="p-3 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c]">
                    <p className="text-lg font-bold tabular">{importReport.rejected.length}</p>
                    <p className="text-[11px] font-semibold">Rejected</p>
                  </div>
                </div>

                {importReport.rejected.length > 0 && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    <p className="text-xs font-semibold text-[#b91c1c] flex items-center gap-1.5">
                      <AlertCircle className="w-3.5 h-3.5" /> Rejected rows
                    </p>
                    {importReport.rejected.map((rej, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-xs text-[#0c0809]"
                      >
                        <span className="font-semibold text-[#b91c1c]">Row {rej.rowNumber}:</span>{' '}
                        {rej.reason}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete transaction?"
        description={
          pendingDelete
            ? `Delete "${pendingDelete.note || pendingDelete.category}" (${formatINR(pendingDelete.amountPaise)} on ${pendingDelete.date})? All affected months and carry-over balances will recalculate immediately. You can undo right after.`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) {
            void deleteTransaction(pendingDelete);
          }
          setPendingDelete(null);
        }}
      />
    </div>
  );
};

const EmptyState: React.FC<{
  hasTransactions: boolean;
  onAdd: () => void;
  onClear: () => void;
}> = ({ hasTransactions, onAdd, onClear }) => (
  <div className="p-10 text-center space-y-3">
    <EmptyStateArt variant="receipt" className="w-28 h-24" />
    <div>
      <p className="font-display text-base font-bold text-[#0c0809]">
        {hasTransactions ? 'No matching transactions' : 'No transactions yet'}
      </p>
      <p className="text-xs text-[#665b60] mt-1">
        {hasTransactions
          ? 'Try adjusting or clearing your search and date filters.'
          : 'Add your first income or expense entry to start tracking.'}
      </p>
    </div>
    <div>
      {hasTransactions ? (
        <button type="button" onClick={onClear} className="kc-btn kc-btn-secondary px-4 text-xs">
          Clear filters
        </button>
      ) : (
        <button type="button" onClick={onAdd} className="kc-btn kc-btn-accent px-4 text-xs">
          <Plus className="w-4 h-4" /> Add transaction
        </button>
      )}
    </div>
  </div>
);

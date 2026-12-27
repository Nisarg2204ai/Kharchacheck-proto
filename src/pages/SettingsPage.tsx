import React, { useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Database,
  Download,
  FlaskConical,
  RotateCcw,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { SelfTestCaseResult } from '../types/finance';
import { useWorkspace } from '../context/WorkspaceContext';
import { runFinancialSelfTest } from '../lib/finance/selfTest';
import {
  exportSubscriptionsToCsv,
  exportTransactionsToCsv,
  triggerCsvDownload,
} from '../lib/finance/csv';
import { ConfirmModal } from '../components/modals/ConfirmModal';
import { getActualLocalToday } from '../lib/finance/dates';

export const SettingsPage: React.FC = () => {
  const {
    mode,
    workspaceLabel,
    today,
    isDateOverridden,
    settings,
    transactions,
    recurring,
    setDateOverride,
    resetDateOverride,
    loadDemoDataIntoDemoWorkspace,
    clearActiveWorkspace,
    setBankModalOpen,
    pushToast,
  } = useWorkspace();

  const [dateInput, setDateInput] = useState(settings.dateOverride ?? today);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [testResults, setTestResults] = useState<SelfTestCaseResult[] | null>(null);

  const handleRunSelfTest = () => {
    const results = runFinancialSelfTest();
    setTestResults(results);
    const passed = results.filter((r) => r.passed).length;
    pushToast({
      text: `Self-Test completed: ${passed}/${results.length} passed.`,
      tone: passed === results.length ? 'success' : 'error',
    });
  };

  const passedCount = testResults ? testResults.filter((r) => r.passed).length : 0;
  const failedCount = testResults ? testResults.filter((r) => !r.passed).length : 0;

  return (
    <div className="space-y-6">
      {/* Row 1: Date Override + Workspace Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="kc-surface p-6 space-y-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#eee7fa] border border-[#d6c7f2] text-[#47228c] inline-flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4" />
            </span>
            <h2 className="font-display text-base font-extrabold text-[#0c0809]">
              Today&apos;s Date Override (Testing)
            </h2>
          </div>
          <p className="text-xs text-[#4a4044] leading-relaxed">
            Every calculation in KharchaCheck uses one central{' '}
            <code className="font-mono bg-[#eee7fa] text-[#47228c] px-1.5 py-0.5 rounded">getToday()</code> helper.
            Override the date to test month-end forecasts, days 1–5 warnings, leap years, or renewals. Actual local date:{' '}
            <strong className="tabular">{getActualLocalToday()}</strong>.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <input
              type="date"
              aria-label="Date override"
              value={dateInput}
              onChange={(e) => setDateInput(e.target.value)}
              className="kc-input flex-1 min-w-[160px] tabular"
            />
            <button
              type="button"
              onClick={() => void setDateOverride(dateInput)}
              className="kc-btn kc-btn-primary px-4"
            >
              Apply Date
            </button>
            {isDateOverridden && (
              <button
                type="button"
                onClick={() => {
                  void resetDateOverride();
                  setDateInput(getActualLocalToday());
                }}
                className="kc-btn kc-btn-neutral px-3.5"
              >
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
            )}
          </div>
        </section>

        <section className="kc-surface p-6 space-y-4">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-[#eee7fa] border border-[#d6c7f2] text-[#47228c] inline-flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </span>
            <h2 className="font-display text-base font-extrabold text-[#0c0809]">
              Workspace &amp; Data Controls
            </h2>
          </div>
          <p className="text-xs text-[#4a4044] leading-relaxed">
            Active workspace: <strong className="text-[#0c0809]">{workspaceLabel}</strong>. Loading demo data always opens the separate Demo workspace and never overwrites signed-in or Guest records.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={loadDemoDataIntoDemoWorkspace}
              className="kc-btn kc-btn-accent px-4"
            >
              Load Demo Data
            </button>
            <button
              type="button"
              disabled={transactions.length === 0}
              onClick={() => {
                triggerCsvDownload(`kharchacheck-transactions-${today}.csv`, exportTransactionsToCsv(transactions));
                pushToast({ text: 'Transactions CSV exported.', tone: 'success' });
              }}
              className="kc-btn kc-btn-neutral px-3.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" /> Export Txns
            </button>
            <button
              type="button"
              disabled={recurring.length === 0}
              onClick={() => {
                triggerCsvDownload(`kharchacheck-subscriptions-${today}.csv`, exportSubscriptionsToCsv(recurring));
                pushToast({ text: 'Subscriptions CSV exported.', tone: 'success' });
              }}
              className="kc-btn kc-btn-neutral px-3.5 text-xs"
            >
              <Download className="w-3.5 h-3.5" /> Export Subs
            </button>
            <button
              type="button"
              onClick={() => setClearConfirmOpen(true)}
              className="kc-btn kc-btn-destructive-soft px-3.5 text-xs"
            >
              <Trash2 className="w-3.5 h-3.5" /> Clear All Data
            </button>
          </div>
        </section>
      </div>

      {/* Row 2: Self-Test Runner */}
      <section className="kc-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <FlaskConical className="w-5 h-5 text-[#47228c] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-base font-bold text-[#0c0809]">
                Financial Engine Self-Test (14 Official Fixtures + Extra Feature Tests)
              </h2>
              <p className="text-xs text-[#665b60] mt-0.5 leading-relaxed">
                Runs entirely in memory against temporary fixtures (official carry-over/forecast suite plus Before-You-Spend, 30-day timeline, and .ics reminder tests). Never touches your data.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRunSelfTest}
            className="kc-btn kc-btn-primary px-5 shrink-0"
          >
            Run Self-Test
          </button>
        </div>

        {testResults && (
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap items-center gap-4 text-sm font-semibold">
              <span className="text-[#0c0809]">Total: {testResults.length}</span>
              <span className="text-[#15803d] inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Passed: {passedCount}
              </span>
              <span className={failedCount > 0 ? 'text-[#b91c1c] inline-flex items-center gap-1.5' : 'text-[#665b60]'}>
                {failedCount > 0 && <XCircle className="w-4 h-4" />} Failed: {failedCount}
              </span>
            </div>

            <div className="overflow-x-auto border border-[#e5dac0] rounded-xl">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-[#f7f1e3] border-b border-[#e5dac0] text-left text-xs font-semibold text-[#4a4044]">
                    <th className="py-2.5 px-3">#</th>
                    <th className="py-2.5 px-3">Test</th>
                    <th className="py-2.5 px-3">Expected</th>
                    <th className="py-2.5 px-3">Actual</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ece2ca] font-mono text-[11px] sm:text-xs">
                  {testResults.map((t) => (
                    <tr key={t.id} className="hover:bg-[#f2edf9]/30 transition-colors">
                      <td className="py-2.5 px-3 text-[#665b60] tabular">{t.id}</td>
                      <td className="py-2.5 px-3 font-sans font-medium text-[#0c0809]">{t.name}</td>
                      <td className="py-2.5 px-3 text-[#4a4044]">{t.expected}</td>
                      <td className="py-2.5 px-3 text-[#0c0809]">{t.actual}</td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {t.passed ? (
                          <span className="inline-flex items-center gap-1 font-sans font-bold text-[#15803d]">
                            <CheckCircle2 className="w-3.5 h-3.5" /> PASS
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-sans font-bold text-[#b91c1c]">
                            <XCircle className="w-3.5 h-3.5" /> FAIL
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Row 3: Privacy & Simulated Bank Flow */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <section className="kc-surface p-6 space-y-2.5">
          <h2 className="font-display text-base font-bold text-[#0c0809] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#15803d]" />
            Privacy &amp; Security
          </h2>
          <p className="text-xs text-[#4a4044] leading-relaxed">
            Guest and Demo records stay exclusively inside your browser&apos;s versioned localStorage. Signed-in accounts sync directly to private per-user Firestore collections (<code className="font-mono">users/{'{uid}'}/...</code>) protected by owner-only security rules. We never collect bank credentials, UPI PINs, or OTPs.
          </p>
        </section>

        <section className="kc-surface p-6 space-y-3">
          <h2 className="font-display text-base font-bold text-[#0c0809] flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#47228c]" />
            Bank / UPI Link Preview (Simulated)
          </h2>
          <p className="text-xs text-[#4a4044] leading-relaxed">
            Optional UI preview demonstrating consent &amp; linking states. Permanently labeled <strong>SIMULATED — no real bank is connected</strong>.
          </p>
          <button
            type="button"
            onClick={() => setBankModalOpen(true)}
            className="kc-btn kc-btn-secondary px-4 text-xs"
          >
            Open Simulated Flow
          </button>
        </section>
      </div>

      <ConfirmModal
        open={clearConfirmOpen}
        title={`Clear all data in ${workspaceLabel}?`}
        description={`This will permanently delete all transactions, recurring items, budgets, settings, profile details, preferences, and saved items inside the ${
          mode === 'cloud'
            ? `signed-in Cloud Account (${workspaceLabel})`
            : mode === 'demo'
              ? 'Demo Workspace (local browser storage)'
              : 'Guest Workspace (local browser storage)'
        }. Other workspaces will not be affected.`}
        confirmLabel="Clear Workspace"
        onCancel={() => setClearConfirmOpen(false)}
        onConfirm={() => {
          void clearActiveWorkspace();
          setClearConfirmOpen(false);
        }}
      />
    </div>
  );
};

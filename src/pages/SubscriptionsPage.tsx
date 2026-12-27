import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Download,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  RecurringCycle,
  RecurringKind,
  RecurringRecord,
  VALIDATION_LIMITS,
} from '../types/finance';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatINR, paiseToRupeeString, parseRupeesToPaise } from '../lib/finance/currency';
import { formatDisplayDate, isValidDateString, parseLocalDate } from '../lib/finance/dates';
import { exportSubscriptionsToCsv, triggerCsvDownload } from '../lib/finance/csv';
import { computeNext30DaysTimeline } from '../lib/finance/engine';
import { triggerIcsDownload } from '../lib/finance/calendar';
import { ConfirmModal } from '../components/modals/ConfirmModal';
import { AnimatedCurrency } from '../components/ui/AnimatedCurrency';
import { CategoryBadge, CategoryIconDisc } from '../components/ui/categoryVisuals';
import { EmptyStateArt } from '../components/ui/EmptyStateArt';

type SubsTab = 'manage' | 'timeline';

export const SubscriptionsPage: React.FC = () => {
  const {
    recurring,
    transactions,
    today,
    reminderDaysBefore,
    subscriptionMetrics,
    saveRecurring,
    deleteRecurring,
    toggleRecurringStatus,
    markRecurringPaid,
    pushToast,
  } = useWorkspace();

  const [tab, setTab] = useState<SubsTab>('manage');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RecurringRecord | null>(null);
  const [pendingDelete, setPendingDelete] = useState<RecurringRecord | null>(null);

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cycle, setCycle] = useState<RecurringCycle>('Monthly');
  const [kind, setKind] = useState<RecurringKind>('Subscription');
  const [category, setCategory] = useState<ExpenseCategory>('Bills');
  const [nextRenewalDate, setNextRenewalDate] = useState(today);
  const [formError, setFormError] = useState<string | null>(null);

  const timeline30 = useMemo(
    () => computeNext30DaysTimeline(recurring, transactions, today),
    [recurring, transactions, today]
  );

  const handleDownloadCalendar = (item: RecurringRecord, dueDate: string) => {
    const res = triggerIcsDownload(item, dueDate, today, reminderDaysBefore);
    if (!res.ok) {
      pushToast({
        text: `Could not generate calendar reminder for "${item.name}" (invalid date).`,
        tone: 'error',
      });
      return;
    }
    pushToast({
      text: `Downloaded .ics reminder for ${res.reminderDate}. Import it into your calendar app — nothing was added automatically.`,
      tone: 'success',
    });
  };

  const openAdd = (defaultKind: RecurringKind = 'Subscription') => {
    setEditing(null);
    setName('');
    setAmount('');
    setCycle('Monthly');
    setKind(defaultKind);
    setCategory(defaultKind === 'Bill' ? 'Rent' : 'Bills');
    setNextRenewalDate(today);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (rec: RecurringRecord) => {
    setEditing(rec);
    setName(rec.name);
    setAmount(paiseToRupeeString(rec.amountPaise));
    setCycle(rec.cycle);
    setKind(rec.kind);
    setCategory(rec.category);
    setNextRenewalDate(rec.nextRenewalDate);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const cleanName = name.trim().slice(0, VALIDATION_LIMITS.MAX_NAME_LENGTH);
    if (!cleanName) {
      setFormError('Please enter a name.');
      return;
    }
    const amountPaise = parseRupeesToPaise(amount);
    if (amountPaise === null || amountPaise <= 0) {
      setFormError('Amount must be greater than ₹0.');
      return;
    }
    if (!isValidDateString(nextRenewalDate)) {
      setFormError('Please enter a valid renewal date (YYYY-MM-DD).');
      return;
    }

    const anchorDay =
      editing && editing.nextRenewalDate === nextRenewalDate
        ? editing.anchorDay
        : parseLocalDate(nextRenewalDate).day;

    const record: RecurringRecord = {
      id: editing?.id ?? `rec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      name: cleanName,
      amountPaise,
      cycle,
      kind,
      category,
      nextRenewalDate,
      anchorDay,
      status: editing?.status ?? 'Active',
    };

    const ok = await saveRecurring(record, !editing);
    if (ok) {
      pushToast({
        text: editing ? 'Recurring payment updated.' : 'Recurring payment added.',
        tone: 'success',
      });
      setFormOpen(false);
    }
  };

  const pausedItems = recurring
    .filter((r) => r.status === 'Paused')
    .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));

  const renderItemCard = (
    item: RecurringRecord,
    urgency?: 'overdue' | 'soon' | 'paused',
    daysBadge?: string
  ) => (
    <div
      key={item.id}
      className={`kc-surface-interactive p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        urgency === 'overdue'
          ? 'border-[#fecaca] bg-[#fffafa]'
          : urgency === 'soon'
            ? 'border-[#fde68a] bg-[#fffef8]'
            : ''
      }`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <CategoryIconDisc category={item.category} size="lg" />
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <p className="text-sm font-bold text-[#0c0809]">{item.name}</p>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                item.status === 'Active'
                  ? 'bg-[#eafbf0] border-[#b7ebc9] text-[#15803d]'
                  : 'bg-[#f5f0e6] border-[#e3dac8] text-[#665b60]'
              }`}
            >
              {item.status === 'Active' ? '● Active' : '⏸ Paused'}
            </span>
            <CategoryBadge category={item.category} />
          </div>
          <p className="text-xs text-[#4a4044] flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>
              {item.kind} · {item.cycle}
            </span>
            <span className="tabular">· Next: {formatDisplayDate(item.nextRenewalDate)}</span>
            {daysBadge && (
              <span
                className={`font-bold inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] ${
                  urgency === 'overdue'
                    ? 'bg-[#fef2f2] text-[#b91c1c] border border-[#fecaca]'
                    : urgency === 'soon'
                      ? 'bg-[#fffbeb] text-[#9a4d09] border border-[#fde68a]'
                      : 'bg-[#eee7fa] text-[#47228c] border border-[#d6c7f2]'
                }`}
              >
                {urgency === 'overdue' && <AlertCircle className="w-3 h-3" />}
                {urgency === 'soon' && <CalendarClock className="w-3 h-3" />}
                {daysBadge}
              </span>
            )}
            {item.status === 'Paused' && (
              <span className="text-[#665b60] text-[11px]">Excluded from burn &amp; forecasts</span>
            )}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
        <span className="font-sans text-base font-bold tabular text-[#0c0809] mr-1">
          {formatINR(item.amountPaise)}
          <span className="text-xs font-normal text-[#665b60]">
            /{item.cycle === 'Monthly' ? 'mo' : 'yr'}
          </span>
        </span>
        {item.status === 'Active' && (
          <>
            <button
              type="button"
              onClick={() => void markRecurringPaid(item)}
              className="kc-btn kc-btn-accent px-3 text-xs"
            >
              <CheckCircle2 className="w-4 h-4" /> Mark Paid
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCalendar(item, item.nextRenewalDate)}
              title={`Download .ics calendar reminder (${reminderDaysBefore} ${reminderDaysBefore === 1 ? 'day' : 'days'} before renewal)`}
              aria-label={`Add ${item.name} reminder to calendar`}
              className="kc-btn kc-btn-secondary min-w-[44px] px-2.5 text-xs"
            >
              <CalendarPlus className="w-4 h-4" />
              <span className="hidden xl:inline">Add to Calendar</span>
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => void toggleRecurringStatus(item)}
          className="kc-btn kc-btn-neutral px-3 text-xs"
        >
          {item.status === 'Active' ? (
            <>
              <Pause className="w-4 h-4" /> Pause
            </>
          ) : (
            <>
              <Play className="w-4 h-4" /> Resume
            </>
          )}
        </button>
        <button
          type="button"
          onClick={() => openEdit(item)}
          aria-label={`Edit ${item.name}`}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2edf9] hover:text-[#47228c] transition-colors cursor-pointer"
        >
          <Pencil className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => setPendingDelete(item)}
          aria-label={`Delete ${item.name}`}
          className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Burn Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="kc-hero-purple p-5">
          <div className="relative z-10">
            <p className="text-xs text-[#faf3e1]/85 font-medium">Monthly Subscription Burn</p>
            <p className="font-display text-3xl font-bold tabular mt-1.5 tracking-tight">
              <AnimatedCurrency valuePaise={subscriptionMetrics.monthlyBurnPaise} showDecimals="always" />
            </p>
            <p className="text-[11px] text-[#faf3e1]/80 mt-2 leading-snug">
              Active monthly subs + (yearly subs ÷ 12). Bills &amp; paused excluded.
            </p>
          </div>
        </div>
        <div className="kc-surface p-5 flex flex-col justify-between">
          <p className="text-xs text-[#665b60] font-medium">Annual Subscription Commitment</p>
          <p className="font-sans text-2xl sm:text-[28px] font-bold tabular text-[#0c0809] mt-1.5 tracking-tight">
            <AnimatedCurrency valuePaise={subscriptionMetrics.annualCommitmentPaise} />
          </p>
          <p className="text-[11px] text-[#665b60] mt-2">
            {subscriptionMetrics.activeSubscriptionsCount} active · {subscriptionMetrics.pausedSubscriptionsCount} paused
          </p>
        </div>
        <div className="kc-surface p-5 flex flex-col justify-between">
          <p className="text-xs text-[#665b60] font-medium">Next 30 Days Committed</p>
          <p className="font-sans text-2xl sm:text-[28px] font-bold tabular text-[#47228c] mt-1.5 tracking-tight">
            <AnimatedCurrency valuePaise={timeline30.totalCommittedPaise} />
          </p>
          <p className="text-[11px] text-[#665b60] mt-2">
            {timeline30.upcoming.length} upcoming · {subscriptionMetrics.activeBillsCount} active bills
          </p>
        </div>
      </div>

      {/* View Switcher & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#f2e9d2]">
          <button
            type="button"
            onClick={() => setTab('manage')}
            className={`min-h-[44px] px-4 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
              tab === 'manage'
                ? 'bg-[#47228c] text-[#faf3e1] shadow-sm'
                : 'text-[#4a4044] hover:text-[#0c0809]'
            }`}
          >
            Schedule &amp; Manage
          </button>
          <button
            type="button"
            onClick={() => setTab('timeline')}
            className={`min-h-[44px] px-4 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
              tab === 'timeline'
                ? 'bg-[#47228c] text-[#faf3e1] shadow-sm'
                : 'text-[#4a4044] hover:text-[#0c0809]'
            }`}
          >
            Next 30 Days ({timeline30.upcoming.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={recurring.length === 0}
            onClick={() => {
              triggerCsvDownload(`kharchacheck-subscriptions-${today}.csv`, exportSubscriptionsToCsv(recurring));
              pushToast({ text: `Exported ${recurring.length} recurring items.`, tone: 'success' });
            }}
            className="kc-btn kc-btn-neutral px-3.5 text-xs"
          >
            <Download className="w-4 h-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => openAdd('Subscription')}
            className="kc-btn kc-btn-accent px-4 text-xs"
          >
            <Plus className="w-4 h-4" /> Add Recurring
          </button>
        </div>
      </div>

      {tab === 'manage' ? (
        <div className="space-y-6">
          <p className="text-xs text-[#665b60] leading-relaxed">
            Marking paid creates one idempotent expense and preserves the anchor renewal day (e.g., 31 Jan → 28 Feb → 31 Mar). Add to Calendar downloads a local <code className="font-mono">.ics</code> reminder set {reminderDaysBefore} {reminderDaysBefore === 1 ? 'day' : 'days'} before renewal (adjustable in Profile).
          </p>

          {/* Overdue Section */}
          {subscriptionMetrics.overdue.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#b91c1c] flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Overdue Payments ({subscriptionMetrics.overdue.length})
              </h2>
              <div className="space-y-2.5">
                {subscriptionMetrics.overdue.map((item) =>
                  renderItemCard(item, 'overdue', `Overdue by ${item.daysOverdue} ${item.daysOverdue === 1 ? 'day' : 'days'}`)
                )}
              </div>
            </section>
          )}

          {/* Upcoming within 7 Days */}
          {subscriptionMetrics.upcomingWithin7Days.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#9a4d09] flex items-center gap-2">
                <CalendarClock className="w-4 h-4" />
                Renewing Within 7 Days ({subscriptionMetrics.upcomingWithin7Days.length})
              </h2>
              <div className="space-y-2.5">
                {subscriptionMetrics.upcomingWithin7Days.map((item) =>
                  renderItemCard(
                    item,
                    'soon',
                    item.daysUntil === 0 ? 'Due today' : `Due in ${item.daysUntil} ${item.daysUntil === 1 ? 'day' : 'days'}`
                  )
                )}
              </div>
            </section>
          )}

          {/* All Later Active Upcoming */}
          <section className="space-y-2.5">
            <h2 className="font-display text-base font-bold text-[#0c0809]">
              Upcoming Active Schedule
            </h2>
            {subscriptionMetrics.upcomingAll.filter((i) => i.daysUntil > 7).length === 0 ? (
              <div className="kc-surface p-8 text-center space-y-2.5">
                <EmptyStateArt variant="calendar" className="w-28 h-24" />
                <p className="text-sm font-bold text-[#0c0809]">
                  {recurring.length === 0
                    ? 'No subscriptions or bills tracked yet'
                    : 'No renewals scheduled beyond 7 days'}
                </p>
                <p className="text-xs text-[#665b60]">
                  {recurring.length === 0
                    ? 'Add a recurring subscription or bill to track renewals and burn rate.'
                    : 'Active renewals further out will appear here in date order.'}
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {subscriptionMetrics.upcomingAll
                  .filter((i) => i.daysUntil > 7)
                  .map((item) => renderItemCard(item, undefined, `In ${item.daysUntil} days`))}
              </div>
            )}
          </section>

          {/* Paused Items */}
          {pausedItems.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="font-display text-base font-bold text-[#665b60]">
                Paused ({pausedItems.length})
              </h2>
              <div className="space-y-2.5 opacity-90">
                {pausedItems.map((item) => renderItemCard(item, 'paused'))}
              </div>
            </section>
          )}
        </div>
      ) : (
        /* Next 30 Days Payment Timeline */
        <div className="space-y-5">
          <div className="kc-surface p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-[#0c0809]">
                Next 30 Days Payment Timeline
              </h2>
              <p className="text-xs text-[#665b60] mt-0.5 tabular">
                {formatDisplayDate(timeline30.rangeStart)} through {formatDisplayDate(timeline30.rangeEnd)} · Active unpaid items only (paused &amp; already paid excluded)
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-[#665b60]">Total upcoming committed</p>
              <p className="font-sans text-2xl font-bold tabular text-[#47228c]">
                {formatINR(timeline30.totalCommittedPaise)}
              </p>
            </div>
          </div>

          {timeline30.overdue.length > 0 && (
            <section className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#b91c1c] flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" />
                  Overdue (separate from next 30 days)
                </h3>
                <span className="text-xs font-bold tabular text-[#b91c1c]">
                  {formatINR(timeline30.totalOverduePaise)}
                </span>
              </div>
              <div className="space-y-2">
                {timeline30.overdue.map((item) => (
                  <div
                    key={item.occurrenceKey}
                    className="bg-[#fef2f2] border border-[#fecaca] rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#0c0809]">{item.name}</p>
                      <p className="text-xs text-[#b91c1c] font-semibold mt-0.5">
                        Overdue {Math.abs(item.daysUntil)}d · {formatDisplayDate(item.dueDate)} · {item.kind} · {item.cycle} · {item.category}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <span className="font-sans text-base font-bold tabular text-[#0c0809]">
                        {formatINR(item.amountPaise)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadCalendar(item.record, item.dueDate)}
                        className="kc-btn kc-btn-secondary px-3 text-xs"
                      >
                        <CalendarPlus className="w-4 h-4" /> Add to Calendar
                      </button>
                      <button
                        type="button"
                        onClick={() => void markRecurringPaid(item.record)}
                        className="kc-btn kc-btn-accent px-3 text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Mark Paid
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {timeline30.upcoming.length === 0 ? (
            <div className="kc-surface p-8 text-center text-sm text-[#665b60]">
              No active unpaid payments are due between {formatDisplayDate(timeline30.rangeStart)} and {formatDisplayDate(timeline30.rangeEnd)}.
            </div>
          ) : (
            <section className="space-y-2.5" aria-label="Upcoming 30 day commitments">
              {timeline30.upcoming.map((item) => {
                const isToday = item.daysUntil === 0;
                const isSoon = item.daysUntil <= 7;
                return (
                  <div
                    key={item.occurrenceKey}
                    className={`kc-surface p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isToday || isSoon ? 'border-[#fde68a] bg-[#fffef8]' : ''
                    }`}
                  >
                    <div className="min-w-0 flex items-start gap-3">
                      <div className="min-w-[60px] text-center py-2 px-2 rounded-xl bg-[#f2e9d2] shrink-0">
                        <p className="text-[11px] font-semibold text-[#4a4044] tabular">
                          {item.dueDate.slice(5)}
                        </p>
                        <p
                          className={`text-[11px] font-bold mt-0.5 ${
                            isToday ? 'text-[#b91c1c]' : isSoon ? 'text-[#9a4d09]' : 'text-[#47228c]'
                          }`}
                        >
                          {isToday ? 'Today' : `${item.daysUntil}d`}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#0c0809]">{item.name}</p>
                        <p className="text-xs text-[#665b60] mt-0.5">
                          {item.kind} · {item.cycle} · {item.category} · {formatDisplayDate(item.dueDate)}
                        </p>
                        {item.dueDate !== item.record.nextRenewalDate && (
                          <p className="text-[11px] text-[#47228c] mt-0.5 font-medium">
                            Projected next occurrence (not yet billed)
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0">
                      <span className="font-sans text-base font-bold tabular text-[#0c0809]">
                        {formatINR(item.amountPaise)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadCalendar(item.record, item.dueDate)}
                        className="kc-btn kc-btn-secondary px-3 text-xs"
                      >
                        <CalendarPlus className="w-4 h-4" /> Add to Calendar
                      </button>
                      {item.dueDate === item.record.nextRenewalDate && (
                        <button
                          type="button"
                          onClick={() => void markRecurringPaid(item.record)}
                          className="kc-btn kc-btn-accent px-3 text-xs"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Mark Paid
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          )}
        </div>
      )}

      {/* Add/Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0c0809]/50 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFormOpen(false);
          }}
        >
          <div
            className="w-full sm:max-w-md bg-[#fffefa] rounded-t-2xl sm:rounded-[18px] border border-[#e5dac0] p-6 max-h-[92vh] overflow-y-auto kc-card-reveal"
            style={{ boxShadow: 'var(--shadow-modal)' }}
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-bold text-[#0c0809]">
                {editing ? 'Edit recurring payment' : 'Add recurring payment'}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2e9d2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#f2e9d2]">
                {(['Subscription', 'Bill'] as RecurringKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setKind(k)}
                    className={`min-h-[44px] rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                      kind === k ? 'bg-[#47228c] text-[#faf3e1] shadow-sm' : 'text-[#4a4044]'
                    }`}
                  >
                    {k}
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4a4044] mb-1.5">Name</label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.MAX_NAME_LENGTH}
                  placeholder="e.g., StreamBox HD, Apartment Rent"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  className="kc-input"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4a4044] mb-1.5">Amount</label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#665b60] pointer-events-none">
                      ₹
                    </span>
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      required
                      className="kc-input pl-8 tabular font-semibold"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a4044] mb-1.5">Billing Cycle</label>
                  <select
                    value={cycle}
                    onChange={(e) => setCycle(e.target.value as RecurringCycle)}
                    className="kc-input px-3"
                  >
                    <option value="Monthly">Monthly</option>
                    <option value="Yearly">Yearly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#4a4044] mb-1.5">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className="kc-input px-3"
                  >
                    {EXPENSE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#4a4044] mb-1.5">Next Renewal</label>
                  <input
                    type="date"
                    value={nextRenewalDate}
                    onChange={(e) => setNextRenewalDate(e.target.value)}
                    required
                    className="kc-input px-3 tabular"
                  />
                </div>
              </div>

              {formError && (
                <p
                  role="alert"
                  className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3 py-2.5"
                >
                  {formError}
                </p>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="flex-1 kc-btn kc-btn-neutral"
                >
                  Cancel
                </button>
                <button type="submit" className="flex-1 kc-btn kc-btn-accent">
                  {editing ? 'Save Changes' : 'Add Payment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete recurring payment?"
        description={
          pendingDelete
            ? `Remove "${pendingDelete.name}" from tracking? Previously marked-as-paid transactions remain in your history.`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) void deleteRecurring(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </div>
  );
};

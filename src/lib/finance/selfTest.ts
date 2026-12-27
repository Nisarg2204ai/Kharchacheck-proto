import {
  BudgetMonthRecord,
  RecurringRecord,
  SelfTestCaseResult,
  TransactionRecord,
} from '../../types/finance';
import { buildRecurringIcsContent, computeReminderDate } from './calendar';
import { exportTransactionsToCsv, importTransactionsFromCsv } from './csv';
import { formatINR } from './currency';
import { getDaysInMonth, getMonthBounds, parseLocalDate } from './dates';
import {
  computeBeforeYouSpendPreview,
  computeBudgetSnapshot,
  computeCarryOverLedger,
  computeMonthEndForecast,
  computeNext30DaysTimeline,
  computeSubscriptionMetrics,
  computeWhatIf,
  getRecurringPaymentId,
} from './engine';

/**
 * Runs all 14 mandatory official Self-Test fixtures plus extra feature checks
 * (Before-You-Spend, Next 30 Days Timeline, and .ics Calendar Reminders)
 * strictly in memory against the real financial calculation engine.
 * Never mutates user workspace data.
 */
export function runFinancialSelfTest(): SelfTestCaseResult[] {
  const today = '2026-12-15';

  const baseBudgets: BudgetMonthRecord[] = [
    {
      monthKey: '2026-10',
      overallBudgetPaise: 3000000, // ₹30,000
      categoryBudgetsPaise: {},
    },
  ];

  const baseTransactions: TransactionRecord[] = [
    {
      id: 'st_oct_shop',
      date: '2026-10-10',
      type: 'expense',
      category: 'Shopping',
      amountPaise: 2500000, // ₹25,000
      note: 'October shopping',
      isRecurring: false,
    },
    {
      id: 'st_nov_shop',
      date: '2026-11-10',
      type: 'expense',
      category: 'Shopping',
      amountPaise: 4000000, // ₹40,000
      note: 'November shopping',
      isRecurring: false,
    },
    {
      id: 'st_dec_food',
      date: '2026-12-05',
      type: 'expense',
      category: 'Food',
      amountPaise: 900000, // ₹9,000
      note: 'December groceries',
      isRecurring: false,
    },
    {
      id: 'st_dec_rent',
      date: '2026-12-01',
      type: 'expense',
      category: 'Rent',
      amountPaise: 600000, // ₹6,000
      note: 'December rent',
      isRecurring: true,
    },
  ];

  const baseRecurring: RecurringRecord[] = [
    {
      id: 'st_sub_monthly',
      name: 'Monthly Plan',
      amountPaise: 64900, // ₹649
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-20',
      anchorDay: 20,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'st_sub_yearly',
      name: 'Yearly Plan',
      amountPaise: 149900, // ₹1,499
      cycle: 'Yearly',
      category: 'Other',
      nextRenewalDate: '2027-03-10',
      anchorDay: 10,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'st_sub_paused',
      name: 'Paused Plan',
      amountPaise: 29900, // ₹299
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-18',
      anchorDay: 18,
      status: 'Paused',
      kind: 'Subscription',
    },
  ];

  const ledger = computeCarryOverLedger(baseTransactions, baseBudgets, today, '2026-12');
  const novRow = ledger.find((r) => r.monthKey === '2026-11');
  const decRow = ledger.find((r) => r.monthKey === '2026-12');

  const decSnap = computeBudgetSnapshot(baseTransactions, baseBudgets, today, '2026-12');
  const subMetrics = computeSubscriptionMetrics(baseRecurring, today);
  const forecast = computeMonthEndForecast(baseTransactions, baseRecurring, baseBudgets, today, '2026-12');
  const whatIf = computeWhatIf(
    baseTransactions,
    baseRecurring,
    baseBudgets,
    today,
    200000, // ₹2,000
    'Shopping',
    'What-if shopping'
  );

  // Fixture 11: Change Oct shopping ₹25,000 -> ₹28,000
  const modifiedTx = baseTransactions.map((tx) =>
    tx.id === 'st_oct_shop' ? { ...tx, amountPaise: 2800000 } : tx
  );
  const modDecSnap = computeBudgetSnapshot(modifiedTx, baseBudgets, today, '2026-12');

  // Fixture 12: Feb 2028 days
  const feb2028Days = getDaysInMonth(2028, 2);

  // Fixture 13: Last day of month daysLeft === 1
  const sampleMonthEnds = ['2026-01-31', '2026-02-28', '2028-02-29', '2026-04-30', '2026-12-31'];
  const allDaysLeftOne = sampleMonthEnds.every((d) => {
    const mk = d.slice(0, 7);
    const { daysInMonth } = getMonthBounds(mk);
    const { day } = parseLocalDate(d);
    return daysInMonth - day + 1 === 1;
  });

  // Fixture 14: Export & re-import CSV -> 0 imported, all skipped
  const exportedCsv = exportTransactionsToCsv(baseTransactions);
  const reimport = importTransactionsFromCsv(exportedCsv, baseTransactions);

  const due7Names = subMetrics.upcomingWithin7Days.map((s) => `${s.name} (${formatINR(s.amountPaise)})`).join(', ');

  return [
    {
      id: 1,
      name: 'November effective budget',
      expected: '₹35,000',
      actual: novRow?.effectiveBudgetPaise != null ? formatINR(novRow.effectiveBudgetPaise) : '—',
      passed: novRow?.effectiveBudgetPaise === 3500000,
    },
    {
      id: 2,
      name: 'November carry-out',
      expected: '−₹5,000',
      actual: novRow?.carryOutPaise != null ? formatINR(novRow.carryOutPaise) : '—',
      passed: novRow?.carryOutPaise === -500000,
    },
    {
      id: 3,
      name: 'December effective budget',
      expected: '₹25,000',
      actual: decRow?.effectiveBudgetPaise != null ? formatINR(decRow.effectiveBudgetPaise) : '—',
      passed: decRow?.effectiveBudgetPaise === 2500000,
    },
    {
      id: 4,
      name: 'December remaining budget',
      expected: '₹10,000',
      actual: decSnap.remainingPaise != null ? formatINR(decSnap.remainingPaise) : '—',
      passed: decSnap.remainingPaise === 1000000,
    },
    {
      id: 5,
      name: 'December days left (incl. today)',
      expected: '17',
      actual: String(decSnap.daysLeft),
      passed: decSnap.daysLeft === 17,
    },
    {
      id: 6,
      name: 'Safe-to-Spend per day',
      expected: '₹588.24',
      actual: decSnap.safeToSpendPaise != null ? formatINR(decSnap.safeToSpendPaise, { showDecimals: 'always' }) : '—',
      passed: decSnap.safeToSpendPaise === 58824,
    },
    {
      id: 7,
      name: 'Monthly subscription burn',
      expected: '₹773.92',
      actual: formatINR(subMetrics.monthlyBurnPaise, { showDecimals: 'always' }),
      passed: subMetrics.monthlyBurnPaise === 77392,
    },
    {
      id: 8,
      name: 'Renewals due within 7 days',
      expected: 'Only ₹649 subscription',
      actual: due7Names || 'None',
      passed:
        subMetrics.upcomingWithin7Days.length === 1 &&
        subMetrics.upcomingWithin7Days[0].amountPaise === 64900,
    },
    {
      id: 9,
      name: 'Projected month-end spending',
      expected: '₹25,249.00',
      actual: formatINR(forecast.projectedTotalPaise, { showDecimals: 'always' }),
      passed: forecast.projectedTotalPaise === 2524900,
    },
    {
      id: 10,
      name: 'What-if Shopping ₹2,000',
      expected: 'Rem ₹8,000 · STS ₹470.59 · Proj ₹29,382.33',
      actual: `Rem ${formatINR(whatIf.after.remainingPaise ?? 0)} · STS ${formatINR(whatIf.after.safeToSpendPaise ?? 0, { showDecimals: 'always' })} · Proj ${formatINR(whatIf.after.projectedTotalPaise, { showDecimals: 'always' })}`,
      passed:
        whatIf.after.remainingPaise === 800000 &&
        whatIf.after.safeToSpendPaise === 47059 &&
        whatIf.after.projectedTotalPaise === 2938233,
    },
    {
      id: 11,
      name: 'Historical edit Oct ₹25k → ₹28k',
      expected: 'Dec Rem ₹7,000 · STS ₹411.76',
      actual: `Dec Rem ${formatINR(modDecSnap.remainingPaise ?? 0)} · STS ${formatINR(modDecSnap.safeToSpendPaise ?? 0, { showDecimals: 'always' })}`,
      passed:
        modDecSnap.remainingPaise === 700000 &&
        modDecSnap.safeToSpendPaise === 41176,
    },
    {
      id: 12,
      name: 'Leap year February 2028 days',
      expected: '29',
      actual: String(feb2028Days),
      passed: feb2028Days === 29,
    },
    {
      id: 13,
      name: 'Last day of month daysLeft',
      expected: '1 (all test months)',
      actual: allDaysLeftOne ? '1 (all test months)' : 'Mismatch',
      passed: allDaysLeftOne,
    },
    {
      id: 14,
      name: 'CSV export → re-import idempotency',
      expected: `Imported 0 · Skipped ${baseTransactions.length}`,
      actual: `Imported ${reimport.imported.length} · Skipped ${reimport.skippedCount} · Rejected ${reimport.rejected.length}`,
      passed:
        reimport.imported.length === 0 &&
        reimport.skippedCount === baseTransactions.length &&
        reimport.rejected.length === 0,
    },
    ...runExtraFeatureSelfTests(),
  ];
}

function runExtraFeatureSelfTests(): SelfTestCaseResult[] {
  const today = '2026-12-15';
  const budgets: BudgetMonthRecord[] = [
    {
      monthKey: '2026-12',
      overallBudgetPaise: 1000000, // ₹10,000
      categoryBudgetsPaise: { Food: 300000 }, // ₹3,000
    },
  ];
  const txs: TransactionRecord[] = [
    {
      id: 'ext_dec_food',
      date: '2026-12-05',
      type: 'expense',
      category: 'Food',
      amountPaise: 200000, // ₹2,000 (20% overall, 66.7% Food)
      note: 'Groceries',
      isRecurring: false,
    },
    {
      id: 'ext_dec_rent',
      date: '2026-12-01',
      type: 'expense',
      category: 'Rent',
      amountPaise: 500000, // ₹5,000 (70% overall total)
      note: 'Rent',
      isRecurring: true,
    },
  ];

  // Extra 1: Before-You-Spend Preview
  const previewUnder80 = computeBeforeYouSpendPreview(txs, budgets, today, {
    amountPaise: 50000, // ₹500 -> 75%
    category: 'Other',
    date: today,
  });
  const previewCross80 = computeBeforeYouSpendPreview(txs, budgets, today, {
    amountPaise: 150000, // ₹1,500 -> 85%
    category: 'Other',
    date: today,
  });
  const previewCross100 = computeBeforeYouSpendPreview(txs, budgets, today, {
    amountPaise: 300000, // ₹3,000 -> 100%
    category: 'Other',
    date: today,
  });
  const previewExceed = computeBeforeYouSpendPreview(txs, budgets, today, {
    amountPaise: 400000, // ₹4,000 -> 110%, remaining -₹1,000
    category: 'Other',
    date: today,
  });
  const previewCatCross = computeBeforeYouSpendPreview(txs, budgets, today, {
    amountPaise: 50000, // Food 2000 -> 2500 / 3000 = 83.3%
    category: 'Food',
    date: today,
  });
  const previewInvalid = computeBeforeYouSpendPreview(txs, budgets, today, {
    amountPaise: 0,
    category: 'Food',
    date: today,
  });
  const previewFuture = computeBeforeYouSpendPreview(txs, budgets, today, {
    amountPaise: 500000,
    category: 'Other',
    date: '2026-12-25',
  });
  const previewNoBudget = computeBeforeYouSpendPreview(txs, [], today, {
    amountPaise: 100000,
    category: 'Food',
    date: today,
  });

  // Extra 2: Next 30 Days Payment Timeline (window 2026-12-15 .. 2027-01-14 inclusive)
  const timelineRecurring: RecurringRecord[] = [
    {
      id: 'tl_today',
      name: 'Due Today Sub',
      amountPaise: 19900,
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-15',
      anchorDay: 15,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'tl_day7',
      name: 'Day 7 Bill',
      amountPaise: 50000,
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-22',
      anchorDay: 22,
      status: 'Active',
      kind: 'Bill',
    },
    {
      id: 'tl_day30',
      name: 'Day 30 Yearly',
      amountPaise: 120000,
      cycle: 'Yearly',
      category: 'Other',
      nextRenewalDate: '2027-01-14',
      anchorDay: 14,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'tl_day31',
      name: 'Day 31 Outside',
      amountPaise: 99900,
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2027-01-15',
      anchorDay: 15,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'tl_paused',
      name: 'Paused Sub',
      amountPaise: 29900,
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-16',
      anchorDay: 16,
      status: 'Paused',
      kind: 'Subscription',
    },
    {
      id: 'tl_paid',
      name: 'Already Paid',
      amountPaise: 39900,
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-17',
      anchorDay: 17,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'tl_overdue',
      name: 'Overdue Utility',
      amountPaise: 85000,
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: '2026-12-10',
      anchorDay: 10,
      status: 'Active',
      kind: 'Bill',
    },
    {
      id: 'tl_same_b',
      name: 'Beta Same Day',
      amountPaise: 10000,
      cycle: 'Yearly',
      category: 'Other',
      nextRenewalDate: '2026-12-20',
      anchorDay: 20,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'tl_same_a',
      name: 'Alpha Same Day',
      amountPaise: 10000,
      cycle: 'Yearly',
      category: 'Other',
      nextRenewalDate: '2026-12-20',
      anchorDay: 20,
      status: 'Active',
      kind: 'Subscription',
    },
  ];
  const timelinePaidTxs: TransactionRecord[] = [
    {
      id: getRecurringPaymentId('tl_paid', '2026-12-17'),
      date: '2026-12-17',
      type: 'expense',
      category: 'Bills',
      amountPaise: 39900,
      note: 'Paid tl_paid',
      isRecurring: true,
      subscriptionId: 'tl_paid',
    },
  ];
  const timeline = computeNext30DaysTimeline(timelineRecurring, timelinePaidTxs, today);
  const upcomingIds = timeline.upcoming.map((i) => `${i.recurringId}@${i.dueDate}`);

  // Monthly double-occurrence inside Feb 30-day window (2026-02-01 .. 2026-03-03)
  const febTimeline = computeNext30DaysTimeline(
    [
      {
        id: 'tl_feb',
        name: 'Feb Monthly',
        amountPaise: 40000,
        cycle: 'Monthly',
        category: 'Bills',
        nextRenewalDate: '2026-02-02',
        anchorDay: 2,
        status: 'Active',
        kind: 'Subscription',
      },
    ],
    [],
    '2026-02-01'
  );

  // Duplicate prevention when paid via subscriptionId + date (non-deterministic tx ID)
  const dupTimeline = computeNext30DaysTimeline(
    [
      {
        id: 'tl_dup',
        name: 'Linked Paid',
        amountPaise: 45000,
        cycle: 'Monthly',
        category: 'Bills',
        nextRenewalDate: '2026-12-20',
        anchorDay: 20,
        status: 'Active',
        kind: 'Subscription',
      },
    ],
    [
      {
        id: 'custom_manual_tx_id',
        date: '2026-12-20',
        type: 'expense',
        category: 'Bills',
        amountPaise: 45000,
        note: 'Manual link',
        isRecurring: true,
        subscriptionId: 'tl_dup',
      },
    ],
    today
  );

  // Extra 3: Calendar Reminder .ics
  const remMore3 = computeReminderDate('2026-12-25', today);
  const remExact3 = computeReminderDate('2026-12-18', today);
  const rem2Days = computeReminderDate('2026-12-17', today);
  const remToday = computeReminderDate('2026-12-15', today);
  const remOverdue = computeReminderDate('2026-12-10', today);
  const remInvalid = computeReminderDate('2026-02-30', today);
  const icsText = buildRecurringIcsContent(
    {
      id: 'ics_1',
      name: 'Cloud, Backup; Pro\\Max',
      amountPaise: 49900,
      cycle: 'Monthly',
      kind: 'Subscription',
      category: 'Bills',
    },
    '2026-12-25',
    today
  );
  const icsValid =
    icsText !== null &&
    icsText.includes('\r\n') &&
    !icsText.replace(/\r\n/g, '').includes('\n') &&
    icsText.includes('BEGIN:VCALENDAR\r\n') &&
    icsText.includes('END:VCALENDAR\r\n') &&
    icsText.includes('UID:kharchacheck-ics_1-20261225@kharchacheck.local\r\n') &&
    icsText.includes('DTSTART;VALUE=DATE:20261222\r\n') &&
    icsText.includes('DTEND;VALUE=DATE:20261223\r\n') &&
    icsText.includes('Cloud\\, Backup\\; Pro\\\\Max');

  return [
    {
      id: 15,
      name: 'Before-You-Spend: under 80%',
      expected: 'severity none · 75%',
      actual: `severity ${previewUnder80.severity} · ${Math.round(previewUnder80.after.utilizationPercent ?? 0)}%`,
      passed:
        previewUnder80.severity === 'none' &&
        !previewUnder80.crossedOverall80 &&
        previewUnder80.after.remainingPaise === 250000,
    },
    {
      id: 16,
      name: 'Before-You-Spend: crosses 80%',
      expected: 'severity warn · crossedOverall80',
      actual: `severity ${previewCross80.severity} · crossed=${previewCross80.crossedOverall80}`,
      passed:
        previewCross80.severity === 'warn' &&
        previewCross80.crossedOverall80 &&
        previewCross80.after.remainingPaise === 150000,
    },
    {
      id: 17,
      name: 'Before-You-Spend: crosses 100%',
      expected: 'severity danger · crossedOverall100',
      actual: `severity ${previewCross100.severity} · crossed=${previewCross100.crossedOverall100}`,
      passed:
        previewCross100.severity === 'danger' &&
        previewCross100.crossedOverall100 &&
        previewCross100.after.remainingPaise === 0,
    },
    {
      id: 18,
      name: 'Before-You-Spend: exceeds remaining',
      expected: 'Rem −₹1,000 · STS ₹0.00',
      actual: `Rem ${formatINR(previewExceed.after.remainingPaise ?? 0)} · STS ${formatINR(previewExceed.after.safeToSpendPaise ?? 0, { showDecimals: 'always' })}`,
      passed:
        previewExceed.severity === 'danger' &&
        previewExceed.after.remainingPaise === -100000 &&
        previewExceed.after.safeToSpendPaise === 0,
    },
    {
      id: 19,
      name: 'Before-You-Spend: category crosses 80%',
      expected: 'warn · crossedCategory80',
      actual: `${previewCatCross.severity} · crossedCat80=${previewCatCross.crossedCategory80}`,
      passed: previewCatCross.severity === 'warn' && previewCatCross.crossedCategory80,
    },
    {
      id: 20,
      name: 'Before-You-Spend: invalid amount',
      expected: 'status invalid_amount',
      actual: `status ${previewInvalid.status}`,
      passed: previewInvalid.status === 'invalid_amount',
    },
    {
      id: 21,
      name: 'Before-You-Spend: future-dated excluded',
      expected: 'status future_dated · Rem unchanged',
      actual: `status ${previewFuture.status} · Rem ${formatINR(previewFuture.after.remainingPaise ?? 0)}`,
      passed:
        previewFuture.status === 'future_dated' &&
        previewFuture.after.remainingPaise === previewFuture.current.remainingPaise,
    },
    {
      id: 22,
      name: 'Before-You-Spend: missing overall budget',
      expected: 'status no_budget',
      actual: `status ${previewNoBudget.status}`,
      passed: previewNoBudget.status === 'no_budget',
    },
    {
      id: 23,
      name: 'Timeline: today/7d/30d/overdue & exclusions',
      expected: 'Overdue 1 · Includes today,7d,30d · Excl 31d,paused,paid',
      actual: `Overdue ${timeline.overdue.length} · Upcoming ${timeline.upcoming.length}`,
      passed:
        timeline.overdue.length === 1 &&
        timeline.overdue[0].recurringId === 'tl_overdue' &&
        upcomingIds.includes('tl_today@2026-12-15') &&
        upcomingIds.includes('tl_day7@2026-12-22') &&
        upcomingIds.includes('tl_day30@2027-01-14') &&
        !upcomingIds.some((k) => k.startsWith('tl_day31')) &&
        !upcomingIds.some((k) => k.startsWith('tl_paused')) &&
        !upcomingIds.some((k) => k.startsWith('tl_paid')),
    },
    {
      id: 24,
      name: 'Timeline: same-date deterministic sort',
      expected: 'Alpha before Beta on 2026-12-20',
      actual: timeline.upcoming
        .filter((i) => i.dueDate === '2026-12-20')
        .map((i) => i.recurringId)
        .join(' -> '),
      passed: (() => {
        const same = timeline.upcoming.filter((i) => i.dueDate === '2026-12-20');
        return same.length === 2 && same[0].recurringId === 'tl_same_a' && same[1].recurringId === 'tl_same_b';
      })(),
    },
    {
      id: 25,
      name: 'Timeline: monthly recurrence inside Feb window',
      expected: '2026-02-02 & 2026-03-02 (2 items)',
      actual: febTimeline.upcoming.map((i) => i.dueDate).join(', '),
      passed:
        febTimeline.upcoming.length === 2 &&
        febTimeline.upcoming[0].dueDate === '2026-02-02' &&
        febTimeline.upcoming[1].dueDate === '2026-03-02',
    },
    {
      id: 26,
      name: 'Timeline: duplicate prevention via linked tx',
      expected: '0 unpaid items',
      actual: `${dupTimeline.upcoming.length} unpaid`,
      passed: dupTimeline.upcoming.length === 0,
    },
    {
      id: 27,
      name: 'Calendar: reminder >3 days & =3 days',
      expected: '2026-12-22, 2026-12-15',
      actual: `${remMore3}, ${remExact3}`,
      passed: remMore3 === '2026-12-22' && remExact3 === '2026-12-15',
    },
    {
      id: 28,
      name: 'Calendar: clamp <=2d, today & overdue to today',
      expected: 'All 2026-12-15',
      actual: `${rem2Days}, ${remToday}, ${remOverdue}`,
      passed: rem2Days === today && remToday === today && remOverdue === today,
    },
    {
      id: 29,
      name: 'Calendar: invalid renewal date rejected',
      expected: 'null',
      actual: String(remInvalid),
      passed: remInvalid === null,
    },
    {
      id: 30,
      name: 'Calendar: valid RFC-5545 .ics output',
      expected: 'CRLF, UID, DTSTART/DTEND, escaped text',
      actual: icsValid ? 'Valid RFC-5545' : 'Invalid',
      passed: icsValid,
    },
  ];
}

import {
  AlertItem,
  BeforeYouSpendPreview,
  BudgetMonthRecord,
  BudgetSnapshot,
  CarryOverRow,
  CategoryBudgetUsage,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  MonthEndForecast,
  Next30DaysTimeline,
  RecurringRecord,
  SubscriptionMetrics,
  TransactionRecord,
  UpcomingTimelineItem,
  WhatIfResult,
  WhatIfVerdict,
} from '../../types/finance';
import {
  addLocalDays,
  advanceRenewalDate,
  diffLocalDays,
  enumerateMonths,
  getDaysInMonth,
  getMonthBounds,
  getMonthKey,
  isValidDateString,
  parseLocalDate,
  shiftMonthKey,
} from './dates';
import { formatINR } from './currency';

export function isFutureScheduled(tx: TransactionRecord, today: string): boolean {
  return tx.date > today;
}

export function getActualMonthTransactions(
  transactions: TransactionRecord[],
  monthKey: string,
  today: string
): TransactionRecord[] {
  return transactions.filter(
    (tx) => getMonthKey(tx.date) === monthKey && tx.date <= today
  );
}

export function getRecurringPaymentId(recurringId: string, dueDate: string): string {
  return `recpay_${recurringId}_${dueDate}`;
}

export function getValidBudgetForMonth(
  budgets: BudgetMonthRecord[],
  targetMonth: string
): {
  overallBudgetPaise: number | null;
  categoryBudgetsPaise: Partial<Record<ExpenseCategory, number>>;
  hasExplicitBudget: boolean;
} {
  const sorted = [...budgets].sort((a, b) => a.monthKey.localeCompare(b.monthKey));
  let overallBudgetPaise: number | null = null;
  const exact = sorted.find((b) => b.monthKey === targetMonth);

  for (const b of sorted) {
    if (b.monthKey > targetMonth) break;
    if (typeof b.overallBudgetPaise === 'number' && b.overallBudgetPaise > 0) {
      overallBudgetPaise = b.overallBudgetPaise;
    }
  }

  return {
    overallBudgetPaise,
    categoryBudgetsPaise: exact?.categoryBudgetsPaise ?? {},
    hasExplicitBudget: typeof exact?.overallBudgetPaise === 'number' && exact.overallBudgetPaise > 0,
  };
}

/**
 * Computes chronological month-by-month carry-over ledger.
 * - Months earlier than the first budget entry never invent a budget.
 * - First budgeted month has carryIn = 0.
 * - effectiveBudget = baseBudget + carryIn.
 * - carryOut = effectiveBudget - monthExpenses (actual expenses <= today).
 * - Empty months between first month and current month are explicitly processed.
 */
export function computeCarryOverLedger(
  transactions: TransactionRecord[],
  budgets: BudgetMonthRecord[],
  today: string,
  throughMonth?: string
): CarryOverRow[] {
  const currentMonth = throughMonth ?? getMonthKey(today);
  const actualTx = transactions.filter((tx) => tx.date <= today);

  const budgetedMonths = budgets
    .filter((b) => typeof b.overallBudgetPaise === 'number' && b.overallBudgetPaise > 0)
    .map((b) => b.monthKey)
    .sort();

  const txMonths = actualTx.map((tx) => getMonthKey(tx.date)).sort();

  const allCandidates = [...budgetedMonths, ...txMonths].sort();
  if (allCandidates.length === 0) {
    return [];
  }

  const startMonth = allCandidates[0];
  const endMonth = currentMonth >= allCandidates[allCandidates.length - 1]
    ? currentMonth
    : allCandidates[allCandidates.length - 1];

  const months = enumerateMonths(startMonth, endMonth);
  const firstBudgetMonth = budgetedMonths[0] ?? null;

  const budgetMap = new Map<string, BudgetMonthRecord>();
  for (const b of budgets) {
    budgetMap.set(b.monthKey, b);
  }

  let runningBaseBudget: number | null = null;
  let runningCarryIn = 0;

  return months.map((monthKey) => {
    const monthTxs = actualTx.filter((tx) => getMonthKey(tx.date) === monthKey);
    const spentPaise = monthTxs
      .filter((tx) => tx.type === 'expense')
      .reduce((sum, tx) => sum + tx.amountPaise, 0);
    const incomePaise = monthTxs
      .filter((tx) => tx.type === 'income')
      .reduce((sum, tx) => sum + tx.amountPaise, 0);

    const record = budgetMap.get(monthKey);
    const hasExplicitBudget =
      typeof record?.overallBudgetPaise === 'number' && record.overallBudgetPaise > 0;

    if (!firstBudgetMonth || monthKey < firstBudgetMonth) {
      return {
        monthKey,
        baseBudgetPaise: null,
        carryInPaise: 0,
        effectiveBudgetPaise: null,
        spentPaise,
        incomePaise,
        carryOutPaise: null,
        hasExplicitBudget: false,
        hasTransactions: monthTxs.length > 0,
      };
    }

    if (hasExplicitBudget && record?.overallBudgetPaise) {
      runningBaseBudget = record.overallBudgetPaise;
    }

    const baseBudgetPaise = runningBaseBudget;
    const carryInPaise = monthKey === firstBudgetMonth ? 0 : runningCarryIn;
    const effectiveBudgetPaise = baseBudgetPaise !== null ? baseBudgetPaise + carryInPaise : null;
    const carryOutPaise = effectiveBudgetPaise !== null ? effectiveBudgetPaise - spentPaise : null;

    runningCarryIn = carryOutPaise ?? 0;

    return {
      monthKey,
      baseBudgetPaise,
      carryInPaise,
      effectiveBudgetPaise,
      spentPaise,
      incomePaise,
      carryOutPaise,
      hasExplicitBudget,
      hasTransactions: monthTxs.length > 0,
    };
  });
}

function getAlertLevel(percentUsed: number | null): 'none' | 'warn' | 'danger' {
  if (percentUsed === null || !Number.isFinite(percentUsed)) return 'none';
  if (percentUsed >= 100) return 'danger';
  if (percentUsed >= 80) return 'warn';
  return 'none';
}

export function computeBudgetSnapshot(
  transactions: TransactionRecord[],
  budgets: BudgetMonthRecord[],
  today: string,
  targetMonth?: string
): BudgetSnapshot {
  const monthKey = targetMonth ?? getMonthKey(today);
  const currentMonth = getMonthKey(today);
  const ledger = computeCarryOverLedger(transactions, budgets, today, monthKey);
  const row = ledger.find((r) => r.monthKey === monthKey);

  const monthActualTx = getActualMonthTransactions(transactions, monthKey, today);
  const spentPaise = monthActualTx
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amountPaise, 0);
  const incomePaise = monthActualTx
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amountPaise, 0);

  const { year, month, day } = parseLocalDate(today);
  const { daysInMonth } = getMonthBounds(monthKey);
  const dayOfMonth = monthKey === currentMonth
    ? day
    : monthKey < currentMonth
      ? daysInMonth
      : 0;
  const daysLeft = monthKey === currentMonth
    ? Math.max(1, daysInMonth - day + 1)
    : monthKey < currentMonth
      ? 1
      : daysInMonth;

  const hasBudget = row?.effectiveBudgetPaise !== null && row?.effectiveBudgetPaise !== undefined;
  const baseBudgetPaise = row?.baseBudgetPaise ?? null;
  const carryInPaise = row?.carryInPaise ?? 0;
  const effectiveBudgetPaise = row?.effectiveBudgetPaise ?? null;

  const remainingPaise = hasBudget && effectiveBudgetPaise !== null
    ? effectiveBudgetPaise - spentPaise
    : null;
  const overspentPaise = remainingPaise !== null && remainingPaise < 0 ? Math.abs(remainingPaise) : 0;

  const utilizationPercent =
    hasBudget && effectiveBudgetPaise !== null && effectiveBudgetPaise > 0
      ? (spentPaise / effectiveBudgetPaise) * 100
      : hasBudget && effectiveBudgetPaise !== null && effectiveBudgetPaise <= 0 && spentPaise > 0
        ? 100
        : null;

  const alertLevel = getAlertLevel(utilizationPercent);

  let safeToSpendPaise: number | null = null;
  let safeToSpendFormula = 'Set an overall monthly budget to calculate Safe-to-Spend.';

  if (hasBudget && effectiveBudgetPaise !== null && remainingPaise !== null) {
    if (remainingPaise <= 0) {
      safeToSpendPaise = 0;
      safeToSpendFormula = `Remaining ${formatINR(remainingPaise, { showDecimals: 'auto' })} ÷ ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left → ₹0/day (overspent by ${formatINR(overspentPaise, { showDecimals: 'auto' })})`;
    } else {
      safeToSpendPaise = Math.round(remainingPaise / daysLeft);
      safeToSpendFormula = `(${formatINR(effectiveBudgetPaise, { showDecimals: 'auto' })} − ${formatINR(spentPaise, { showDecimals: 'auto' })}) ÷ ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left = ${formatINR(safeToSpendPaise, { showDecimals: 'always' })}/day`;
    }
  }

  // Category budgets do NOT carry over. Read strictly for this monthKey.
  const exactBudgetRecord = budgets.find((b) => b.monthKey === monthKey);
  const categoryUsage: CategoryBudgetUsage[] = EXPENSE_CATEGORIES.map((category) => {
    const budgetVal = exactBudgetRecord?.categoryBudgetsPaise?.[category];
    const budgetPaise = typeof budgetVal === 'number' && budgetVal > 0 ? budgetVal : null;
    const catSpent = monthActualTx
      .filter((tx) => tx.type === 'expense' && tx.category === category)
      .reduce((sum, tx) => sum + tx.amountPaise, 0);
    const catRemaining = budgetPaise !== null ? budgetPaise - catSpent : null;
    const percentUsed = budgetPaise !== null && budgetPaise > 0 ? (catSpent / budgetPaise) * 100 : null;
    return {
      category,
      budgetPaise,
      spentPaise: catSpent,
      remainingPaise: catRemaining,
      percentUsed,
      alertLevel: getAlertLevel(percentUsed),
    };
  });

  const alerts: AlertItem[] = [];
  if (alertLevel === 'danger' && utilizationPercent !== null && effectiveBudgetPaise !== null) {
    alerts.push({
      id: `overall-danger-${monthKey}`,
      severity: 'danger',
      title: 'Overall monthly budget exceeded',
      detail: `Spent ${formatINR(spentPaise)} of ${formatINR(effectiveBudgetPaise)} (${Math.round(utilizationPercent)}%). Overspent by ${formatINR(overspentPaise)}.`,
      category: 'Overall',
      percent: utilizationPercent,
    });
  } else if (alertLevel === 'warn' && utilizationPercent !== null && effectiveBudgetPaise !== null) {
    alerts.push({
      id: `overall-warn-${monthKey}`,
      severity: 'warn',
      title: 'Approaching overall budget limit',
      detail: `Spent ${formatINR(spentPaise)} of ${formatINR(effectiveBudgetPaise)} (${Math.round(utilizationPercent)}%). ${formatINR(remainingPaise ?? 0)} remaining.`,
      category: 'Overall',
      percent: utilizationPercent,
    });
  }

  for (const cu of categoryUsage) {
    if (cu.alertLevel === 'danger' && cu.budgetPaise !== null && cu.percentUsed !== null) {
      alerts.push({
        id: `cat-danger-${cu.category}-${monthKey}`,
        severity: 'danger',
        title: `${cu.category} budget exceeded`,
        detail: `${formatINR(cu.spentPaise)} spent of ${formatINR(cu.budgetPaise)} (${Math.round(cu.percentUsed)}%).`,
        category: cu.category,
        percent: cu.percentUsed,
      });
    } else if (cu.alertLevel === 'warn' && cu.budgetPaise !== null && cu.percentUsed !== null) {
      alerts.push({
        id: `cat-warn-${cu.category}-${monthKey}`,
        severity: 'warn',
        title: `${cu.category} nearing budget limit`,
        detail: `${formatINR(cu.spentPaise)} spent of ${formatINR(cu.budgetPaise)} (${Math.round(cu.percentUsed)}%).`,
        category: cu.category,
        percent: cu.percentUsed,
      });
    }
  }

  return {
    monthKey,
    hasBudget,
    baseBudgetPaise,
    carryInPaise,
    effectiveBudgetPaise,
    spentPaise,
    incomePaise,
    remainingPaise,
    overspentPaise,
    utilizationPercent,
    alertLevel,
    dayOfMonth,
    daysInMonth: monthKey === currentMonth ? getDaysInMonth(year, month) : daysInMonth,
    daysLeft,
    safeToSpendPaise,
    safeToSpendFormula,
    categoryUsage,
    alerts,
  };
}

/**
 * Subscription burn strictly counts Active items where kind === 'Subscription'.
 * Bills (e.g. Rent) and Paused items are excluded from subscription burn.
 */
export function computeSubscriptionMetrics(
  recurring: RecurringRecord[],
  today: string
): SubscriptionMetrics {
  const activeSubs = recurring.filter((r) => r.status === 'Active' && r.kind === 'Subscription');
  const pausedSubs = recurring.filter((r) => r.status === 'Paused' && r.kind === 'Subscription');
  const activeBills = recurring.filter((r) => r.status === 'Active' && r.kind === 'Bill');

  const monthlyBurnExact = activeSubs.reduce((sum, sub) => {
    return sum + (sub.cycle === 'Monthly' ? sub.amountPaise : sub.amountPaise / 12);
  }, 0);

  const annualCommitmentPaise = activeSubs.reduce((sum, sub) => {
    return sum + (sub.cycle === 'Yearly' ? sub.amountPaise : sub.amountPaise * 12);
  }, 0);

  const activeAll = recurring.filter((r) => r.status === 'Active');

  const overdue = activeAll
    .map((item) => ({ ...item, daysOverdue: diffLocalDays(item.nextRenewalDate, today) }))
    .filter((item) => item.daysOverdue > 0)
    .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));

  const upcomingAll = activeAll
    .map((item) => ({ ...item, daysUntil: diffLocalDays(today, item.nextRenewalDate) }))
    .filter((item) => item.daysUntil >= 0)
    .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));

  const upcomingWithin7Days = upcomingAll.filter((item) => item.daysUntil <= 7);

  return {
    monthlyBurnPaise: Math.round(monthlyBurnExact),
    annualCommitmentPaise: Math.round(annualCommitmentPaise),
    activeSubscriptionsCount: activeSubs.length,
    pausedSubscriptionsCount: pausedSubs.length,
    activeBillsCount: activeBills.length,
    upcomingWithin7Days,
    overdue,
    upcomingAll,
  };
}

/**
 * Marks a recurring payment as paid idempotently.
 * Returns the deterministic transaction record and the updated recurring item.
 */
export function buildMarkAsPaidResult(
  item: RecurringRecord,
  existingTransactions: TransactionRecord[]
): { transaction: TransactionRecord | null; updatedRecurring: RecurringRecord; alreadyPaid: boolean } {
  const paymentId = getRecurringPaymentId(item.id, item.nextRenewalDate);
  const alreadyPaid = existingTransactions.some((tx) => tx.id === paymentId);

  const updatedRecurring: RecurringRecord = {
    ...item,
    nextRenewalDate: advanceRenewalDate(item.nextRenewalDate, item.cycle, item.anchorDay),
  };

  if (alreadyPaid) {
    return { transaction: null, updatedRecurring, alreadyPaid: true };
  }

  const transaction: TransactionRecord = {
    id: paymentId,
    date: item.nextRenewalDate,
    type: 'expense',
    category: item.category,
    amountPaise: item.amountPaise,
    note: `${item.name} (${item.cycle} ${item.kind})`,
    isRecurring: true,
    subscriptionId: item.id,
  };

  return { transaction, updatedRecurring, alreadyPaid: false };
}

/**
 * EXACT official Month-End Forecast formula:
 * Month-End Spend = (Non-recurring spend so far / Day of month × Days in month)
 *                 + All recurring expenses and subscriptions for that month.
 */
export function computeMonthEndForecast(
  transactions: TransactionRecord[],
  recurring: RecurringRecord[],
  budgets: BudgetMonthRecord[],
  today: string,
  targetMonth?: string
): MonthEndForecast {
  const monthKey = targetMonth ?? getMonthKey(today);
  const currentMonth = getMonthKey(today);
  const { end: endOfMonth, daysInMonth } = getMonthBounds(monthKey);
  const { day } = parseLocalDate(today);
  const dayOfMonth = monthKey === currentMonth ? day : monthKey < currentMonth ? daysInMonth : 1;

  // Non-recurring spend so far: expenses in monthKey, date <= today, not recurring, no subscriptionId
  const nonRecurringSoFarPaise = transactions
    .filter(
      (tx) =>
        tx.type === 'expense' &&
        getMonthKey(tx.date) === monthKey &&
        tx.date <= today &&
        !tx.isRecurring &&
        !tx.subscriptionId
    )
    .reduce((sum, tx) => sum + tx.amountPaise, 0);

  const projectedVariableExact = dayOfMonth > 0
    ? (nonRecurringSoFarPaise / dayOfMonth) * daysInMonth
    : 0;

  // Recorded recurring expenses in the month (including future-dated recurring expenses in this month)
  const recordedRecurringTxs = transactions.filter(
    (tx) =>
      tx.type === 'expense' &&
      getMonthKey(tx.date) === monthKey &&
      (tx.isRecurring || Boolean(tx.subscriptionId))
  );

  const recordedRecurringPaise = recordedRecurringTxs.reduce(
    (sum, tx) => sum + tx.amountPaise,
    0
  );

  // Active unpaid subscriptions or bills due in this month or overdue (<= endOfMonth)
  const txIdSet = new Set(transactions.map((t) => t.id));
  const includedUnpaidItems: MonthEndForecast['includedUnpaidItems'] = [];
  let unpaidDueRecurringPaise = 0;

  for (const rec of recurring) {
    if (rec.status !== 'Active') continue;
    if (rec.nextRenewalDate > endOfMonth) continue;

    const paymentId = getRecurringPaymentId(rec.id, rec.nextRenewalDate);
    if (txIdSet.has(paymentId)) continue;

    // Prevent double counting if already recorded for this due cycle
    const alreadyInMonth = recordedRecurringTxs.some(
      (tx) =>
        tx.subscriptionId === rec.id &&
        tx.date === rec.nextRenewalDate
    );
    if (alreadyInMonth) continue;

    unpaidDueRecurringPaise += rec.amountPaise;
    includedUnpaidItems.push({
      id: rec.id,
      name: rec.name,
      amountPaise: rec.amountPaise,
      nextRenewalDate: rec.nextRenewalDate,
      kind: rec.kind,
      cycle: rec.cycle,
      isOverdue: rec.nextRenewalDate < today,
    });
  }

  const projectedTotalExact = projectedVariableExact + recordedRecurringPaise + unpaidDueRecurringPaise;
  const projectedTotalPaise = Number.isFinite(projectedTotalExact) ? Math.round(projectedTotalExact) : 0;

  const snapshot = computeBudgetSnapshot(transactions, budgets, today, monthKey);
  const diffFromBudgetPaise =
    snapshot.effectiveBudgetPaise !== null
      ? snapshot.effectiveBudgetPaise - projectedTotalPaise
      : null;

  return {
    monthKey,
    dayOfMonth,
    daysInMonth,
    nonRecurringSoFarPaise,
    projectedVariablePaise: Number.isFinite(projectedVariableExact) ? Math.round(projectedVariableExact) : 0,
    recordedRecurringPaise,
    unpaidDueRecurringPaise,
    actualSpentPaise: snapshot.spentPaise,
    projectedTotalPaise,
    effectiveBudgetPaise: snapshot.effectiveBudgetPaise,
    diffFromBudgetPaise,
    isEarlyEstimate: monthKey === currentMonth && dayOfMonth >= 1 && dayOfMonth <= 5,
    includedUnpaidItems,
  };
}

export function computeWhatIf(
  transactions: TransactionRecord[],
  recurring: RecurringRecord[],
  budgets: BudgetMonthRecord[],
  today: string,
  proposedAmountPaise: number,
  category: ExpenseCategory,
  note = 'Proposed expense'
): WhatIfResult {
  const beforeSnap = computeBudgetSnapshot(transactions, budgets, today);
  const beforeForecast = computeMonthEndForecast(transactions, recurring, budgets, today);
  const beforeCat = beforeSnap.categoryUsage.find((c) => c.category === category);

  const hypotheticalTx: TransactionRecord = {
    id: '__whatif_temp__',
    date: today,
    type: 'expense',
    category,
    amountPaise: Math.max(0, Math.round(proposedAmountPaise)),
    note,
    isRecurring: false,
    subscriptionId: null,
  };

  const afterList = [...transactions, hypotheticalTx];
  const afterSnap = computeBudgetSnapshot(afterList, budgets, today);
  const afterForecast = computeMonthEndForecast(afterList, recurring, budgets, today);
  const afterCat = afterSnap.categoryUsage.find((c) => c.category === category);

  const beforeAlertIds = new Set(beforeSnap.alerts.map((a) => a.id));
  const newAlerts = afterSnap.alerts.filter((a) => !beforeAlertIds.has(a.id));

  let verdict: WhatIfVerdict = 'Comfortable';
  let verdictReason = 'Fits smoothly within your remaining monthly and category budget.';

  const overOverall = afterSnap.remainingPaise !== null && afterSnap.remainingPaise < 0;
  const overForecast = afterForecast.effectiveBudgetPaise !== null &&
    afterForecast.projectedTotalPaise > afterForecast.effectiveBudgetPaise;
  const overCategory = afterCat?.alertLevel === 'danger';
  const warnOverall = afterSnap.alertLevel === 'warn';
  const warnCategory = afterCat?.alertLevel === 'warn';

  if (overOverall || overCategory) {
    verdict = 'Over budget';
    verdictReason = overOverall
      ? `Pushes your monthly budget over by ${formatINR(Math.abs(afterSnap.remainingPaise ?? 0))}.`
      : `Pushes your ${category} category budget past 100%.`;
  } else if (overForecast || warnOverall || warnCategory) {
    verdict = 'Tight';
    verdictReason = overForecast
      ? `Still within today's remaining budget, but month-end projection exceeds budget by ${formatINR(Math.abs(afterForecast.diffFromBudgetPaise ?? 0))}.`
      : `Uses 80%+ of your ${warnOverall ? 'overall monthly' : category} budget limit.`;
  } else if (!afterSnap.hasBudget) {
    verdict = 'Tight';
    verdictReason = 'No overall monthly budget is set yet; set one for full risk checks.';
  }

  return {
    amountPaise: hypotheticalTx.amountPaise,
    category,
    before: {
      remainingPaise: beforeSnap.remainingPaise,
      safeToSpendPaise: beforeSnap.safeToSpendPaise,
      categorySpentPaise: beforeCat?.spentPaise ?? 0,
      categoryPercent: beforeCat?.percentUsed ?? null,
      projectedTotalPaise: beforeForecast.projectedTotalPaise,
      alerts: beforeSnap.alerts,
    },
    after: {
      remainingPaise: afterSnap.remainingPaise,
      safeToSpendPaise: afterSnap.safeToSpendPaise,
      categorySpentPaise: afterCat?.spentPaise ?? 0,
      categoryPercent: afterCat?.percentUsed ?? null,
      projectedTotalPaise: afterForecast.projectedTotalPaise,
      alerts: afterSnap.alerts,
    },
    newAlerts,
    verdict,
    verdictReason,
  };
}

export interface UnusualExpenseFlag {
  tx: TransactionRecord;
  medianPaise: number;
  ratio: number;
  priorCount: number;
}

/**
 * Flags an expense if it is strictly > 2× the median of at least 5 earlier expenses
 * in the same category.
 */
export function detectUnusualExpenses(
  transactions: TransactionRecord[],
  today: string
): UnusualExpenseFlag[] {
  const expenses = transactions
    .filter((tx) => tx.type === 'expense' && tx.date <= today)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  const historyByCat = new Map<ExpenseCategory, number[]>();
  const flags: UnusualExpenseFlag[] = [];

  for (const tx of expenses) {
    const cat = tx.category as ExpenseCategory;
    const prior = historyByCat.get(cat) ?? [];
    if (prior.length >= 5) {
      const sorted = [...prior].sort((a, b) => a - b);
      const mid = Math.floor(sorted.length / 2);
      const median = sorted.length % 2 === 0
        ? (sorted[mid - 1] + sorted[mid]) / 2
        : sorted[mid];
      if (median > 0 && tx.amountPaise > median * 2) {
        flags.push({
          tx,
          medianPaise: Math.round(median),
          ratio: tx.amountPaise / median,
          priorCount: prior.length,
        });
      }
    }
    prior.push(tx.amountPaise);
    historyByCat.set(cat, prior);
  }

  return flags.reverse();
}

export function computeAnalyticsSummary(
  transactions: TransactionRecord[],
  recurring: RecurringRecord[],
  budgets: BudgetMonthRecord[],
  today: string,
  selectedMonth: string
) {
  const actualTx = transactions.filter((tx) => tx.date <= today);
  const monthTx = actualTx.filter((tx) => getMonthKey(tx.date) === selectedMonth);

  const categoryTotals = EXPENSE_CATEGORIES.map((category) => ({
    category,
    amountPaise: monthTx
      .filter((tx) => tx.type === 'expense' && tx.category === category)
      .reduce((sum, tx) => sum + tx.amountPaise, 0),
  })).filter((c) => c.amountPaise > 0);

  const topCategories = [...categoryTotals].sort((a, b) => b.amountPaise - a.amountPaise);
  const totalMonthExpense = categoryTotals.reduce((sum, c) => sum + c.amountPaise, 0);

  // Build up to 6 months ending at selectedMonth
  const monthlySeries = Array.from({ length: 6 }, (_, i) => {
    const mk = shiftMonthKey(selectedMonth, i - 5);
    const txs = actualTx.filter((tx) => getMonthKey(tx.date) === mk);
    const incomePaise = txs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amountPaise, 0);
    const expensePaise = txs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amountPaise, 0);
    return {
      monthKey: mk,
      incomePaise,
      expensePaise,
      incomeRupees: Math.round(incomePaise / 100),
      expenseRupees: Math.round(expensePaise / 100),
      netPaise: incomePaise - expensePaise,
    };
  });

  // Same-day-range comparison vs previous month
  const currentMonth = getMonthKey(today);
  const { daysInMonth: selDays } = getMonthBounds(selectedMonth);
  const cutoffDay = selectedMonth === currentMonth ? parseLocalDate(today).day : selDays;
  const prevMonthKey = shiftMonthKey(selectedMonth, -1);
  const { daysInMonth: prevDays } = getMonthBounds(prevMonthKey);
  const prevCutoffDay = Math.min(cutoffDay, prevDays);

  const prevMonthTxSameRange = actualTx.filter((tx) => {
    if (getMonthKey(tx.date) !== prevMonthKey || tx.type !== 'expense') return false;
    return parseLocalDate(tx.date).day <= prevCutoffDay;
  });

  const curMonthTxSameRange = monthTx.filter((tx) => {
    if (tx.type !== 'expense') return false;
    return parseLocalDate(tx.date).day <= cutoffDay;
  });

  const curRangeTotal = curMonthTxSameRange.reduce((s, t) => s + t.amountPaise, 0);
  const prevRangeTotal = prevMonthTxSameRange.reduce((s, t) => s + t.amountPaise, 0);

  const subMetrics = computeSubscriptionMetrics(recurring, today);
  const snapshot = computeBudgetSnapshot(transactions, budgets, today, selectedMonth);

  const insights: string[] = [];
  if (monthTx.length === 0) {
    insights.push('Not enough transactions in this month yet to generate spending insights.');
  } else {
    if (snapshot.hasBudget && snapshot.utilizationPercent !== null) {
      insights.push(
        `You have spent ${Math.round(snapshot.utilizationPercent)}% of your ${formatINR(snapshot.effectiveBudgetPaise ?? 0)} effective monthly budget.`
      );
    }

    if (subMetrics.monthlyBurnPaise > 0) {
      insights.push(
        `Your active subscriptions cost ${formatINR(subMetrics.monthlyBurnPaise, { showDecimals: 'always' })} per month (${formatINR(subMetrics.annualCommitmentPaise)}/year).`
      );
    }

    if (topCategories.length > 0 && totalMonthExpense > 0) {
      const top = topCategories[0];
      const share = Math.round((top.amountPaise / totalMonthExpense) * 100);
      insights.push(
        `${top.category} is your largest expense category at ${formatINR(top.amountPaise)} (${share}% of spending).`
      );
    }

    if (prevRangeTotal > 0) {
      const deltaPct = Math.round(((curRangeTotal - prevRangeTotal) / prevRangeTotal) * 100);
      const direction = deltaPct > 0 ? 'higher' : deltaPct < 0 ? 'lower' : 'unchanged';
      if (direction === 'unchanged') {
        insights.push(
          `Spending through day ${cutoffDay} matches the same period in the previous month.`
        );
      } else {
        insights.push(
          `Total spending through day ${cutoffDay} is ${Math.abs(deltaPct)}% ${direction} than the same period last month.`
        );
      }
    } else {
      insights.push('Add at least one prior month of expenses to unlock month-over-month comparisons.');
    }

    // Category-level same-day-range comparison
    for (const cat of EXPENSE_CATEGORIES) {
      const curCat = curMonthTxSameRange
        .filter((t) => t.category === cat)
        .reduce((s, t) => s + t.amountPaise, 0);
      const prevCat = prevMonthTxSameRange
        .filter((t) => t.category === cat)
        .reduce((s, t) => s + t.amountPaise, 0);
      if (prevCat >= 50000 && curCat > 0) {
        const pct = Math.round(((curCat - prevCat) / prevCat) * 100);
        if (Math.abs(pct) >= 15) {
          insights.push(
            `${cat} spending is ${Math.abs(pct)}% ${pct > 0 ? 'higher' : 'lower'} than the same period last month.`
          );
          break;
        }
      }
    }
  }

  return {
    categoryTotals,
    topCategories,
    totalMonthExpense,
    monthlySeries,
    insights,
    unusualExpenses: detectUnusualExpenses(transactions, today).filter(
      (u) => getMonthKey(u.tx.date) === selectedMonth
    ),
    periodComparison: {
      cutoffDay,
      currentTotalPaise: curRangeTotal,
      previousTotalPaise: prevRangeTotal,
      deltaPercent: prevRangeTotal > 0 ? Math.round(((curRangeTotal - prevRangeTotal) / prevRangeTotal) * 100) : null,
    },
  };
}

/**
 * Pure real-time preview for the Add/Edit Expense form.
 * Reuses computeBudgetSnapshot strictly with a temporary unsaved transaction.
 * Never mutates stored records and never changes official formulas.
 */
export function computeBeforeYouSpendPreview(
  transactions: TransactionRecord[],
  budgets: BudgetMonthRecord[],
  today: string,
  input: {
    amountPaise: number | null;
    category: ExpenseCategory;
    date: string;
    isRecurring?: boolean;
    editingTransactionId?: string | null;
  }
): BeforeYouSpendPreview {
  const baseList = input.editingTransactionId
    ? transactions.filter((tx) => tx.id !== input.editingTransactionId)
    : transactions;

  const currentSnap = computeBudgetSnapshot(baseList, budgets, today);
  const currentCat = currentSnap.categoryUsage.find((c) => c.category === input.category);

  const currentMetrics = {
    remainingPaise: currentSnap.remainingPaise,
    utilizationPercent: currentSnap.utilizationPercent,
    safeToSpendPaise: currentSnap.safeToSpendPaise,
    categorySpentPaise: currentCat?.spentPaise ?? 0,
    categoryBudgetPaise: currentCat?.budgetPaise ?? null,
    categoryPercent: currentCat?.percentUsed ?? null,
  };

  if (input.amountPaise === null || !Number.isFinite(input.amountPaise) || input.amountPaise <= 0) {
    return {
      status: 'invalid_amount',
      message: 'Enter a valid positive amount to preview its impact.',
      detailMessages: [],
      severity: 'info',
      current: currentMetrics,
      after: currentMetrics,
      crossedOverall80: false,
      crossedOverall100: false,
      crossedCategory80: false,
      crossedCategory100: false,
    };
  }

  if (!isValidDateString(input.date)) {
    return {
      status: 'invalid_amount',
      message: 'Enter a valid YYYY-MM-DD date to preview its impact.',
      detailMessages: [],
      severity: 'info',
      current: currentMetrics,
      after: currentMetrics,
      crossedOverall80: false,
      crossedOverall100: false,
      crossedCategory80: false,
      crossedCategory100: false,
    };
  }

  // Future-dated transactions are Scheduled and excluded from today's actual totals.
  if (input.date > today) {
    return {
      status: 'future_dated',
      message: `Scheduled for ${input.date}: this will not affect today's actual Safe-to-Spend or budget usage until that date arrives.`,
      detailMessages: [
        currentSnap.hasBudget
          ? `Today's remaining budget stays ${formatINR(currentSnap.remainingPaise ?? 0)} and Safe-to-Spend stays ${formatINR(currentSnap.safeToSpendPaise ?? 0, { showDecimals: 'always' })} per day.`
          : 'No overall budget is set yet for this month.',
      ],
      severity: 'info',
      current: currentMetrics,
      after: currentMetrics,
      crossedOverall80: false,
      crossedOverall100: false,
      crossedCategory80: false,
      crossedCategory100: false,
    };
  }

  const tempTx: TransactionRecord = {
    id: '__preview_unsaved__',
    date: input.date,
    type: 'expense',
    category: input.category,
    amountPaise: Math.round(input.amountPaise),
    note: 'Preview',
    isRecurring: Boolean(input.isRecurring),
    subscriptionId: null,
  };

  const afterList = [...baseList, tempTx];
  const afterSnap = computeBudgetSnapshot(afterList, budgets, today);
  const afterCat = afterSnap.categoryUsage.find((c) => c.category === input.category);

  const afterMetrics = {
    remainingPaise: afterSnap.remainingPaise,
    utilizationPercent: afterSnap.utilizationPercent,
    safeToSpendPaise: afterSnap.safeToSpendPaise,
    categorySpentPaise: afterCat?.spentPaise ?? 0,
    categoryBudgetPaise: afterCat?.budgetPaise ?? null,
    categoryPercent: afterCat?.percentUsed ?? null,
  };

  const txMonth = getMonthKey(input.date);
  const curMonth = getMonthKey(today);

  if (!afterSnap.hasBudget) {
    const crossedCat80 =
      (currentMetrics.categoryPercent ?? 0) < 80 && (afterMetrics.categoryPercent ?? 0) >= 80;
    const crossedCat100 =
      (currentMetrics.categoryPercent ?? 0) < 100 && (afterMetrics.categoryPercent ?? 0) >= 100;
    return {
      status: 'no_budget',
      message: 'No overall monthly budget is set yet, so overall Safe-to-Spend cannot be computed.',
      detailMessages:
        afterMetrics.categoryBudgetPaise !== null && afterMetrics.categoryPercent !== null
          ? [
              `${input.category} usage will move from ${Math.round(currentMetrics.categoryPercent ?? 0)}% to ${Math.round(afterMetrics.categoryPercent)}%.`,
            ]
          : [],
      severity: crossedCat100 ? 'danger' : crossedCat80 ? 'warn' : 'info',
      current: currentMetrics,
      after: afterMetrics,
      crossedOverall80: false,
      crossedOverall100: false,
      crossedCategory80: crossedCat80,
      crossedCategory100: crossedCat100,
    };
  }

  const curUtil = currentMetrics.utilizationPercent ?? 0;
  const aftUtil = afterMetrics.utilizationPercent ?? 0;
  const crossedOverall80 = curUtil < 80 && aftUtil >= 80 && aftUtil < 100;
  const crossedOverall100 =
    (curUtil < 100 && aftUtil >= 100) ||
    ((currentMetrics.remainingPaise ?? 0) >= 0 && (afterMetrics.remainingPaise ?? 0) < 0);

  const curCatPct = currentMetrics.categoryPercent ?? 0;
  const aftCatPct = afterMetrics.categoryPercent ?? 0;
  const crossedCategory80 =
    afterMetrics.categoryBudgetPaise !== null && curCatPct < 80 && aftCatPct >= 80 && aftCatPct < 100;
  const crossedCategory100 =
    afterMetrics.categoryBudgetPaise !== null && curCatPct < 100 && aftCatPct >= 100;

  const isOverOverall = (afterMetrics.remainingPaise ?? 0) < 0;
  const isOverCat = afterMetrics.categoryBudgetPaise !== null && aftCatPct >= 100;
  const isWarnOverall = aftUtil >= 80 && !isOverOverall;
  const isWarnCat = afterMetrics.categoryBudgetPaise !== null && aftCatPct >= 80 && !isOverCat;

  let severity: BeforeYouSpendPreview['severity'] = 'none';
  let message = 'This expense keeps you within your budget.';

  if (isOverOverall || crossedOverall100) {
    severity = 'danger';
    message = 'Warning: This expense will exceed your budget.';
  } else if (crossedCategory100 || isOverCat) {
    severity = 'danger';
    message = `Warning: This expense will exceed your ${input.category} budget.`;
  } else if (crossedOverall80 || isWarnOverall) {
    severity = 'warn';
    message = 'Warning: This expense will take your budget above 80%.';
  } else if (crossedCategory80 || isWarnCat) {
    severity = 'warn';
    message = `Warning: This expense will take your ${input.category} budget above 80%.`;
  }

  const detailMessages: string[] = [];
  if (txMonth < curMonth) {
    detailMessages.push(
      `Dated in a past month (${txMonth}): it updates your carry-over into this month.`
    );
  }
  if (afterMetrics.remainingPaise !== null) {
    if (afterMetrics.remainingPaise < 0) {
      detailMessages.push(
        `This leaves you overspent by ${formatINR(Math.abs(afterMetrics.remainingPaise))}.`
      );
    } else {
      detailMessages.push(
        `This purchase leaves you with ${formatINR(afterMetrics.remainingPaise)} remaining.`
      );
    }
  }
  if (afterMetrics.safeToSpendPaise !== null) {
    detailMessages.push(
      `Your Safe-to-Spend will become ${formatINR(afterMetrics.safeToSpendPaise, { showDecimals: 'always' })} per day.`
    );
  }

  return {
    status: txMonth < curMonth ? 'past_month' : 'ok',
    message,
    detailMessages,
    severity,
    current: currentMetrics,
    after: afterMetrics,
    crossedOverall80,
    crossedOverall100,
    crossedCategory80,
    crossedCategory100,
  };
}

/**
 * Pure Next 30 Days Payment Timeline (inclusive range: today .. today + 30 days).
 * - Includes only Active recurring items (Subscriptions and Bills).
 * - Excludes Paused items.
 * - Excludes already-paid occurrences (deterministic ID or linked subscriptionId + date).
 * - Projects subsequent Monthly/Yearly occurrences inside the 30-day window without mutating data.
 * - Keeps overdue items cleanly separated from upcoming items.
 */
export function computeNext30DaysTimeline(
  recurring: RecurringRecord[],
  transactions: TransactionRecord[],
  today: string
): Next30DaysTimeline {
  const rangeEnd = addLocalDays(today, 30);
  const txIdSet = new Set(transactions.map((t) => t.id));

  const isOccurrencePaid = (recId: string, dueDate: string): boolean => {
    if (txIdSet.has(getRecurringPaymentId(recId, dueDate))) return true;
    return transactions.some(
      (tx) => tx.type === 'expense' && tx.subscriptionId === recId && tx.date === dueDate
    );
  };

  const overdue: UpcomingTimelineItem[] = [];
  const upcoming: UpcomingTimelineItem[] = [];

  for (const rec of recurring) {
    if (rec.status !== 'Active') continue;
    if (!isValidDateString(rec.nextRenewalDate)) continue;

    let dueCursor = rec.nextRenewalDate;

    // If nextRenewalDate is strictly before today, include it under overdue if not already paid
    if (dueCursor < today) {
      if (!isOccurrencePaid(rec.id, dueCursor)) {
        overdue.push({
          occurrenceKey: `${rec.id}_${dueCursor}`,
          recurringId: rec.id,
          name: rec.name,
          category: rec.category,
          amountPaise: rec.amountPaise,
          dueDate: dueCursor,
          cycle: rec.cycle,
          kind: rec.kind,
          daysUntil: diffLocalDays(today, dueCursor),
          isOverdue: true,
          record: rec,
        });
      }
      // Also advance to project if a future occurrence lands in [today, rangeEnd]
      let guard = 0;
      while (dueCursor < today && guard < 24) {
        dueCursor = advanceRenewalDate(dueCursor, rec.cycle, rec.anchorDay);
        guard += 1;
      }
    }

    // Collect all unpaid occurrences within [today, rangeEnd] inclusive
    let occurGuard = 0;
    while (dueCursor <= rangeEnd && occurGuard < 6) {
      if (dueCursor >= today && !isOccurrencePaid(rec.id, dueCursor)) {
        upcoming.push({
          occurrenceKey: `${rec.id}_${dueCursor}`,
          recurringId: rec.id,
          name: rec.name,
          category: rec.category,
          amountPaise: rec.amountPaise,
          dueDate: dueCursor,
          cycle: rec.cycle,
          kind: rec.kind,
          daysUntil: diffLocalDays(today, dueCursor),
          isOverdue: false,
          record: rec,
        });
      }
      dueCursor = advanceRenewalDate(dueCursor, rec.cycle, rec.anchorDay);
      occurGuard += 1;
    }
  }

  overdue.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
  upcoming.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));

  return {
    rangeStart: today,
    rangeEnd,
    overdue,
    upcoming,
    totalOverduePaise: overdue.reduce((s, i) => s + i.amountPaise, 0),
    totalCommittedPaise: upcoming.reduce((s, i) => s + i.amountPaise, 0),
  };
}


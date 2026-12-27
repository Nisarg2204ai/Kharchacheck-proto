export const EXPENSE_CATEGORIES = [
  'Food',
  'Travel',
  'Rent',
  'Shopping',
  'Bills',
  'Other',
] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export type IncomeCategory = 'Income';
export type TransactionCategory = ExpenseCategory | IncomeCategory;
export type TransactionType = 'expense' | 'income';

export type RecurringCycle = 'Monthly' | 'Yearly';
export type RecurringStatus = 'Active' | 'Paused';
export type RecurringKind = 'Subscription' | 'Bill';

export type WorkspaceMode = 'welcome' | 'demo' | 'guest' | 'cloud';
export type SyncStatus = 'idle' | 'loading' | 'syncing' | 'offline' | 'error';

export type AppPage =
  | 'overview'
  | 'transactions'
  | 'subscriptions'
  | 'budgets'
  | 'analytics'
  | 'whatif'
  | 'profile'
  | 'settings';

/**
 * Shared validation bounds synced verbatim with firebase-blueprint.json
 * and firestore.rules.
 */
export const VALIDATION_LIMITS = {
  ID_PATTERN: '^[a-zA-Z0-9_\\-]+$',
  DATE_PATTERN: '^\\d{4}-\\d{2}-\\d{2}$',
  MONTH_PATTERN: '^\\d{4}-\\d{2}$',
  EMAIL_PATTERN: '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$',
  MAX_ID_LENGTH: 128,
  MAX_NAME_LENGTH: 80,
  MAX_OCCUPATION_LENGTH: 80,
  MAX_EMAIL_LENGTH: 120,
  MAX_NOTE_LENGTH: 280,
  MAX_SAVED_ITEM_TITLE_LENGTH: 100,
  MAX_SAVED_ITEM_DETAILS_LENGTH: 500,
  MIN_REMINDER_DAYS: 0,
  MAX_REMINDER_DAYS: 30,
  DEFAULT_REMINDER_DAYS: 3,
  MAX_PAISE: 99999999999, // ₹99,99,99,999.99
} as const;

export interface TransactionRecord {
  id: string;
  date: string; // YYYY-MM-DD local calendar
  type: TransactionType;
  category: TransactionCategory;
  amountPaise: number; // positive integer
  note: string;
  isRecurring: boolean;
  subscriptionId?: string | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecurringRecord {
  id: string;
  name: string;
  amountPaise: number; // positive integer
  cycle: RecurringCycle;
  category: ExpenseCategory;
  nextRenewalDate: string; // YYYY-MM-DD
  anchorDay: number; // 1..31 preserved across short months
  status: RecurringStatus;
  kind: RecurringKind;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BudgetMonthRecord {
  monthKey: string; // YYYY-MM
  overallBudgetPaise: number | null; // null means unchanged / unset for this month
  categoryBudgetsPaise: Partial<Record<ExpenseCategory, number>>;
  updatedAt?: unknown;
}

export interface UserSettings {
  dateOverride: string | null; // YYYY-MM-DD or null for actual local date
  reminderDaysBefore?: number; // 0..30 integer, defaults to VALIDATION_LIMITS.DEFAULT_REMINDER_DAYS
  defaultExpenseCategory?: ExpenseCategory | null; // explicit preferred default category for Add Expense
  updatedAt?: unknown;
}

/**
 * Informational user profile details.
 * `monthlyIncomeEstimatePaise` and `savingsGoalPaise` NEVER count as transactions
 * and NEVER enter any financial calculation formula.
 */
export interface UserProfile {
  name: string;
  email: string | null;
  occupation: string;
  monthlyIncomeEstimatePaise: number | null;
  savingsGoalPaise: number | null;
  updatedAt?: unknown;
}

export interface SavedItemRecord {
  id: string;
  title: string;
  details: string;
  date: string | null; // optional YYYY-MM-DD
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkspaceData {
  transactions: TransactionRecord[];
  recurring: RecurringRecord[];
  budgets: BudgetMonthRecord[];
  settings: UserSettings;
  profile?: UserProfile;
  savedItems?: SavedItemRecord[];
}

export interface AlertItem {
  id: string;
  severity: 'warn' | 'danger' | 'info';
  title: string;
  detail: string;
  category?: ExpenseCategory | 'Overall';
  percent?: number;
}

export interface CarryOverRow {
  monthKey: string;
  baseBudgetPaise: number | null;
  carryInPaise: number;
  effectiveBudgetPaise: number | null;
  spentPaise: number;
  incomePaise: number;
  carryOutPaise: number | null;
  hasExplicitBudget: boolean;
  hasTransactions: boolean;
}

export interface CategoryBudgetUsage {
  category: ExpenseCategory;
  budgetPaise: number | null;
  spentPaise: number;
  remainingPaise: number | null;
  percentUsed: number | null;
  alertLevel: 'none' | 'warn' | 'danger';
}

export interface BudgetSnapshot {
  monthKey: string;
  hasBudget: boolean;
  baseBudgetPaise: number | null;
  carryInPaise: number;
  effectiveBudgetPaise: number | null;
  spentPaise: number;
  incomePaise: number;
  remainingPaise: number | null;
  overspentPaise: number;
  utilizationPercent: number | null;
  alertLevel: 'none' | 'warn' | 'danger';
  dayOfMonth: number;
  daysInMonth: number;
  daysLeft: number;
  safeToSpendPaise: number | null;
  safeToSpendFormula: string;
  categoryUsage: CategoryBudgetUsage[];
  alerts: AlertItem[];
}

export interface SubscriptionMetrics {
  monthlyBurnPaise: number;
  annualCommitmentPaise: number;
  activeSubscriptionsCount: number;
  pausedSubscriptionsCount: number;
  activeBillsCount: number;
  upcomingWithin7Days: Array<RecurringRecord & { daysUntil: number }>;
  overdue: Array<RecurringRecord & { daysOverdue: number }>;
  upcomingAll: Array<RecurringRecord & { daysUntil: number }>;
}

export interface MonthEndForecast {
  monthKey: string;
  dayOfMonth: number;
  daysInMonth: number;
  nonRecurringSoFarPaise: number;
  projectedVariablePaise: number;
  recordedRecurringPaise: number;
  unpaidDueRecurringPaise: number;
  actualSpentPaise: number;
  projectedTotalPaise: number;
  effectiveBudgetPaise: number | null;
  diffFromBudgetPaise: number | null;
  isEarlyEstimate: boolean;
  includedUnpaidItems: Array<{
    id: string;
    name: string;
    amountPaise: number;
    nextRenewalDate: string;
    kind: RecurringKind;
    cycle: RecurringCycle;
    isOverdue: boolean;
  }>;
}

export type WhatIfVerdict = 'Comfortable' | 'Tight' | 'Over budget';

export interface WhatIfResult {
  amountPaise: number;
  category: ExpenseCategory;
  before: {
    remainingPaise: number | null;
    safeToSpendPaise: number | null;
    categorySpentPaise: number;
    categoryPercent: number | null;
    projectedTotalPaise: number;
    alerts: AlertItem[];
  };
  after: {
    remainingPaise: number | null;
    safeToSpendPaise: number | null;
    categorySpentPaise: number;
    categoryPercent: number | null;
    projectedTotalPaise: number;
    alerts: AlertItem[];
  };
  newAlerts: AlertItem[];
  verdict: WhatIfVerdict;
  verdictReason: string;
}

export interface CsvRejectedRow {
  rowNumber: number;
  raw: string;
  reason: string;
}

export interface CsvImportReport {
  imported: TransactionRecord[];
  skippedCount: number;
  rejected: CsvRejectedRow[];
}

export interface SelfTestCaseResult {
  id: number;
  name: string;
  expected: string;
  actual: string;
  passed: boolean;
}

export interface BeforeYouSpendPreview {
  status: 'ok' | 'invalid_amount' | 'future_dated' | 'past_month' | 'no_budget';
  message: string;
  detailMessages: string[];
  severity: 'none' | 'warn' | 'danger' | 'info';
  current: {
    remainingPaise: number | null;
    utilizationPercent: number | null;
    safeToSpendPaise: number | null;
    categorySpentPaise: number;
    categoryBudgetPaise: number | null;
    categoryPercent: number | null;
  };
  after: {
    remainingPaise: number | null;
    utilizationPercent: number | null;
    safeToSpendPaise: number | null;
    categorySpentPaise: number;
    categoryBudgetPaise: number | null;
    categoryPercent: number | null;
  };
  crossedOverall80: boolean;
  crossedOverall100: boolean;
  crossedCategory80: boolean;
  crossedCategory100: boolean;
}

export interface UpcomingTimelineItem {
  occurrenceKey: string;
  recurringId: string;
  name: string;
  category: ExpenseCategory;
  amountPaise: number;
  dueDate: string;
  cycle: RecurringCycle;
  kind: RecurringKind;
  daysUntil: number; // negative if overdue
  isOverdue: boolean;
  record: RecurringRecord;
}

export interface Next30DaysTimeline {
  rangeStart: string;
  rangeEnd: string;
  overdue: UpcomingTimelineItem[];
  upcoming: UpcomingTimelineItem[];
  totalOverduePaise: number;
  totalCommittedPaise: number;
}


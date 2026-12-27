import {
  BudgetMonthRecord,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  RecurringRecord,
  SavedItemRecord,
  TransactionRecord,
  UserProfile,
  UserSettings,
  VALIDATION_LIMITS,
  WorkspaceData,
} from '../../types/finance';
import { createEmptyUserProfile, createEmptyWorkspaceData } from '../finance/demoData';

const STORAGE_VERSION = 1;
const KEY_PREFIX = `kharchacheck:v${STORAGE_VERSION}`;
const LAST_MODE_KEY = `${KEY_PREFIX}:last_mode`;
const LAST_CATEGORY_KEY = `${KEY_PREFIX}:pref:last_expense_category`;
const SIDEBAR_COLLAPSED_KEY = `${KEY_PREFIX}:ui:sidebar_collapsed`;

export type LocalWorkspaceKind = 'demo' | 'guest';

interface VersionedPayload {
  version: number;
  updatedAt: string;
  data: WorkspaceData;
}

function getStorageKey(kind: LocalWorkspaceKind): string {
  return `${KEY_PREFIX}:workspace:${kind}`;
}

function isStorageAvailable(): boolean {
  try {
    const testKey = `${KEY_PREFIX}:__probe__`;
    window.localStorage.setItem(testKey, '1');
    window.localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

export function readLastMode(): LocalWorkspaceKind | 'welcome' | null {
  try {
    if (!isStorageAvailable()) return null;
    const raw = window.localStorage.getItem(LAST_MODE_KEY);
    if (raw === 'demo' || raw === 'guest' || raw === 'welcome') return raw;
    return null;
  } catch {
    return null;
  }
}

export function writeLastMode(mode: LocalWorkspaceKind | 'welcome'): void {
  try {
    if (!isStorageAvailable()) return;
    window.localStorage.setItem(LAST_MODE_KEY, mode);
  } catch {
    // Ignore storage quota or private-browsing failures safely
  }
}

export function loadLocalWorkspace(kind: LocalWorkspaceKind): {
  data: WorkspaceData;
  error: string | null;
} {
  try {
    if (!isStorageAvailable()) {
      return {
        data: createEmptyWorkspaceData(),
        error: 'Browser local storage is unavailable. Changes will last only for this session.',
      };
    }
    const raw = window.localStorage.getItem(getStorageKey(kind));
    if (!raw) {
      return { data: createEmptyWorkspaceData(), error: null };
    }
    const parsed = JSON.parse(raw) as Partial<VersionedPayload>;
    if (!parsed || parsed.version !== STORAGE_VERSION || !parsed.data) {
      return { data: createEmptyWorkspaceData(), error: null };
    }
    const d = parsed.data;
    const rawSettings = d.settings && typeof d.settings === 'object' ? d.settings : undefined;
    const rawProfile = d.profile && typeof d.profile === 'object' ? d.profile : undefined;
    return {
      data: {
        transactions: Array.isArray(d.transactions) ? d.transactions : [],
        recurring: Array.isArray(d.recurring) ? d.recurring : [],
        budgets: Array.isArray(d.budgets) ? d.budgets : [],
        settings: sanitizeSettingsForLocal({
          dateOverride: rawSettings?.dateOverride ?? null,
          reminderDaysBefore: rawSettings?.reminderDaysBefore,
          defaultExpenseCategory: rawSettings?.defaultExpenseCategory ?? null,
        }),
        profile: rawProfile ? sanitizeProfileForLocal(rawProfile) : createEmptyUserProfile(),
        savedItems: Array.isArray(d.savedItems)
          ? d.savedItems
              .filter((item): item is SavedItemRecord => Boolean(item && typeof item.id === 'string'))
              .map(sanitizeSavedItemForLocal)
          : [],
      },
      error: null,
    };
  } catch {
    return {
      data: createEmptyWorkspaceData(),
      error: 'Saved local data could not be read. Starting with a fresh workspace.',
    };
  }
}

export function saveLocalWorkspace(
  kind: LocalWorkspaceKind,
  data: WorkspaceData
): { ok: boolean; error: string | null } {
  try {
    if (!isStorageAvailable()) {
      return { ok: false, error: 'Local storage is unavailable in this browser context.' };
    }
    const payload: VersionedPayload = {
      version: STORAGE_VERSION,
      updatedAt: new Date().toISOString(),
      data,
    };
    window.localStorage.setItem(getStorageKey(kind), JSON.stringify(payload));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'Could not save changes to local storage (storage may be full or blocked).',
    };
  }
}

export function clearLocalWorkspace(kind: LocalWorkspaceKind): void {
  try {
    if (!isStorageAvailable()) return;
    window.localStorage.removeItem(getStorageKey(kind));
  } catch {
    // Ignore safely
  }
}

export function hasGuestWorkspaceData(): boolean {
  const { data } = loadLocalWorkspace('guest');
  return (
    data.transactions.length > 0 ||
    data.recurring.length > 0 ||
    data.budgets.length > 0 ||
    (data.savedItems?.length ?? 0) > 0
  );
}

export function sanitizeTransactionForLocal(tx: TransactionRecord): TransactionRecord {
  return {
    id: tx.id,
    date: tx.date,
    type: tx.type,
    category: tx.category,
    amountPaise: Math.round(tx.amountPaise),
    note: tx.note.trim(),
    isRecurring: Boolean(tx.isRecurring),
    subscriptionId: tx.subscriptionId ?? null,
  };
}

export function sanitizeRecurringForLocal(rec: RecurringRecord): RecurringRecord {
  return {
    id: rec.id,
    name: rec.name.trim(),
    amountPaise: Math.round(rec.amountPaise),
    cycle: rec.cycle,
    category: rec.category,
    nextRenewalDate: rec.nextRenewalDate,
    anchorDay: Math.min(31, Math.max(1, Math.round(rec.anchorDay))),
    status: rec.status,
    kind: rec.kind,
  };
}

export function sanitizeBudgetForLocal(budget: BudgetMonthRecord): BudgetMonthRecord {
  return {
    monthKey: budget.monthKey,
    overallBudgetPaise:
      typeof budget.overallBudgetPaise === 'number' && budget.overallBudgetPaise > 0
        ? Math.round(budget.overallBudgetPaise)
        : null,
    categoryBudgetsPaise: { ...(budget.categoryBudgetsPaise ?? {}) },
  };
}

export function sanitizeSettingsForLocal(settings: UserSettings): UserSettings {
  const rawDays = settings.reminderDaysBefore;
  const reminderDaysBefore =
    typeof rawDays === 'number' && Number.isFinite(rawDays)
      ? Math.max(
          VALIDATION_LIMITS.MIN_REMINDER_DAYS,
          Math.min(VALIDATION_LIMITS.MAX_REMINDER_DAYS, Math.round(rawDays))
        )
      : VALIDATION_LIMITS.DEFAULT_REMINDER_DAYS;

  const rawCat = settings.defaultExpenseCategory;
  const defaultExpenseCategory: ExpenseCategory | null =
    rawCat && (EXPENSE_CATEGORIES as readonly string[]).includes(rawCat)
      ? (rawCat as ExpenseCategory)
      : null;

  return {
    dateOverride: settings.dateOverride ?? null,
    reminderDaysBefore,
    defaultExpenseCategory,
  };
}

export function sanitizeProfileForLocal(profile: Partial<UserProfile>): UserProfile {
  const cleanEmail = typeof profile.email === 'string' ? profile.email.trim().slice(0, VALIDATION_LIMITS.MAX_EMAIL_LENGTH) : '';
  const cleanIncome =
    typeof profile.monthlyIncomeEstimatePaise === 'number' &&
    Number.isFinite(profile.monthlyIncomeEstimatePaise) &&
    profile.monthlyIncomeEstimatePaise >= 0
      ? Math.min(VALIDATION_LIMITS.MAX_PAISE, Math.round(profile.monthlyIncomeEstimatePaise))
      : null;
  const cleanGoal =
    typeof profile.savingsGoalPaise === 'number' &&
    Number.isFinite(profile.savingsGoalPaise) &&
    profile.savingsGoalPaise >= 0
      ? Math.min(VALIDATION_LIMITS.MAX_PAISE, Math.round(profile.savingsGoalPaise))
      : null;

  return {
    name: typeof profile.name === 'string' ? profile.name.trim().slice(0, VALIDATION_LIMITS.MAX_NAME_LENGTH) : '',
    email: cleanEmail || null,
    occupation:
      typeof profile.occupation === 'string'
        ? profile.occupation.trim().slice(0, VALIDATION_LIMITS.MAX_OCCUPATION_LENGTH)
        : '',
    monthlyIncomeEstimatePaise: cleanIncome,
    savingsGoalPaise: cleanGoal,
  };
}

export function sanitizeSavedItemForLocal(item: SavedItemRecord): SavedItemRecord {
  const cleanDate = typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date.trim())
    ? item.date.trim()
    : null;
  return {
    id: item.id.slice(0, VALIDATION_LIMITS.MAX_ID_LENGTH),
    title: String(item.title ?? '').trim().slice(0, VALIDATION_LIMITS.MAX_SAVED_ITEM_TITLE_LENGTH),
    details: String(item.details ?? '').trim().slice(0, VALIDATION_LIMITS.MAX_SAVED_ITEM_DETAILS_LENGTH),
    date: cleanDate,
  };
}

export function readLastExpenseCategory(): ExpenseCategory {
  try {
    if (!isStorageAvailable()) return 'Food';
    const raw = window.localStorage.getItem(LAST_CATEGORY_KEY);
    if (raw && (EXPENSE_CATEGORIES as readonly string[]).includes(raw)) {
      return raw as ExpenseCategory;
    }
    return 'Food';
  } catch {
    return 'Food';
  }
}

export function writeLastExpenseCategory(category: ExpenseCategory): void {
  try {
    if (!isStorageAvailable()) return;
    window.localStorage.setItem(LAST_CATEGORY_KEY, category);
  } catch {
    // Ignore safely
  }
}

export function readSidebarCollapsed(): boolean {
  try {
    if (!isStorageAvailable()) return false;
    return window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeSidebarCollapsed(collapsed: boolean): void {
  try {
    if (!isStorageAvailable()) return;
    window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, collapsed ? '1' : '0');
  } catch {
    // Ignore safely
  }
}


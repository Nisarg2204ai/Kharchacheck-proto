import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
  Unsubscribe,
} from 'firebase/firestore';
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
import { db, handleFirestoreError, OperationType } from '../firebase/client';
import { buildDuplicateKey } from '../finance/csv';
import { createEmptyUserProfile } from '../finance/demoData';

const TX_LIMIT = 500;
const REC_LIMIT = 200;
const BUDGET_LIMIT = 120;
const SAVED_ITEMS_LIMIT = 200;

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, VALIDATION_LIMITS.MAX_ID_LENGTH);
  return cleaned || `id_${Date.now().toString(36)}`;
}

type UserSubCollection =
  | 'transactions'
  | 'recurring'
  | 'budgets'
  | 'settings'
  | 'profile'
  | 'savedItems';

function userPath(uid: string, sub: UserSubCollection): string {
  return `users/${uid}/${sub}`;
}

export function subscribeToCloudWorkspace(
  uid: string,
  callbacks: {
    onTransactions: (items: TransactionRecord[]) => void;
    onRecurring: (items: RecurringRecord[]) => void;
    onBudgets: (items: BudgetMonthRecord[]) => void;
    onSettings: (settings: UserSettings) => void;
    onProfile: (profile: UserProfile) => void;
    onSavedItems: (items: SavedItemRecord[]) => void;
    onError: (err: unknown) => void;
  }
): () => void {
  const unsubs: Unsubscribe[] = [];

  const txPath = userPath(uid, 'transactions');
  unsubs.push(
    onSnapshot(
      query(collection(db, txPath), limit(TX_LIMIT)),
      (snap) => {
        const items: TransactionRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            date: String(data.date ?? ''),
            type: data.type === 'income' ? 'income' : 'expense',
            category: data.category,
            amountPaise: Number(data.amountPaise ?? 0),
            note: String(data.note ?? ''),
            isRecurring: Boolean(data.isRecurring),
            subscriptionId: data.subscriptionId ?? null,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        callbacks.onTransactions(items);
      },
      (error) => {
        callbacks.onError(error);
        try {
          handleFirestoreError(error, OperationType.LIST, txPath);
        } catch {
          // Handled via onError callback without crashing React listener loop
        }
      }
    )
  );

  const recPath = userPath(uid, 'recurring');
  unsubs.push(
    onSnapshot(
      query(collection(db, recPath), limit(REC_LIMIT)),
      (snap) => {
        const items: RecurringRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            amountPaise: Number(data.amountPaise ?? 0),
            cycle: data.cycle === 'Yearly' ? 'Yearly' : 'Monthly',
            category: data.category,
            nextRenewalDate: String(data.nextRenewalDate ?? ''),
            anchorDay: Number(data.anchorDay ?? 1),
            status: data.status === 'Paused' ? 'Paused' : 'Active',
            kind: data.kind === 'Bill' ? 'Bill' : 'Subscription',
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        callbacks.onRecurring(items);
      },
      (error) => {
        callbacks.onError(error);
        try {
          handleFirestoreError(error, OperationType.LIST, recPath);
        } catch {
          // Handled via onError callback
        }
      }
    )
  );

  const budPath = userPath(uid, 'budgets');
  unsubs.push(
    onSnapshot(
      query(collection(db, budPath), limit(BUDGET_LIMIT)),
      (snap) => {
        const items: BudgetMonthRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            monthKey: d.id,
            overallBudgetPaise:
              typeof data.overallBudgetPaise === 'number' && data.overallBudgetPaise > 0
                ? data.overallBudgetPaise
                : null,
            categoryBudgetsPaise: (data.categoryBudgetsPaise as BudgetMonthRecord['categoryBudgetsPaise']) ?? {},
            updatedAt: data.updatedAt,
          };
        });
        callbacks.onBudgets(items);
      },
      (error) => {
        callbacks.onError(error);
        try {
          handleFirestoreError(error, OperationType.LIST, budPath);
        } catch {
          // Handled via onError callback
        }
      }
    )
  );

  const setPath = userPath(uid, 'settings');
  unsubs.push(
    onSnapshot(
      doc(db, setPath, 'preferences'),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onSettings({
            dateOverride: null,
            reminderDaysBefore: VALIDATION_LIMITS.DEFAULT_REMINDER_DAYS,
            defaultExpenseCategory: null,
          });
          return;
        }
        const data = snap.data();
        const rawDays = data.reminderDaysBefore;
        const reminderDaysBefore =
          typeof rawDays === 'number' && Number.isFinite(rawDays)
            ? Math.max(
                VALIDATION_LIMITS.MIN_REMINDER_DAYS,
                Math.min(VALIDATION_LIMITS.MAX_REMINDER_DAYS, Math.round(rawDays))
              )
            : VALIDATION_LIMITS.DEFAULT_REMINDER_DAYS;
        const rawCat = data.defaultExpenseCategory;
        const defaultExpenseCategory: ExpenseCategory | null =
          typeof rawCat === 'string' && (EXPENSE_CATEGORIES as readonly string[]).includes(rawCat)
            ? (rawCat as ExpenseCategory)
            : null;
        callbacks.onSettings({
          dateOverride: typeof data.dateOverride === 'string' ? data.dateOverride : null,
          reminderDaysBefore,
          defaultExpenseCategory,
          updatedAt: data.updatedAt,
        });
      },
      (error) => {
        callbacks.onError(error);
        try {
          handleFirestoreError(error, OperationType.GET, `${setPath}/preferences`);
        } catch {
          // Handled via onError callback
        }
      }
    )
  );

  const profPath = userPath(uid, 'profile');
  unsubs.push(
    onSnapshot(
      doc(db, profPath, 'details'),
      (snap) => {
        if (!snap.exists()) {
          callbacks.onProfile(createEmptyUserProfile());
          return;
        }
        const data = snap.data();
        callbacks.onProfile({
          name: typeof data.name === 'string' ? data.name : '',
          email: typeof data.email === 'string' && data.email.trim() ? data.email : null,
          occupation: typeof data.occupation === 'string' ? data.occupation : '',
          monthlyIncomeEstimatePaise:
            typeof data.monthlyIncomeEstimatePaise === 'number' &&
            Number.isFinite(data.monthlyIncomeEstimatePaise) &&
            data.monthlyIncomeEstimatePaise >= 0
              ? Math.round(data.monthlyIncomeEstimatePaise)
              : null,
          savingsGoalPaise:
            typeof data.savingsGoalPaise === 'number' &&
            Number.isFinite(data.savingsGoalPaise) &&
            data.savingsGoalPaise >= 0
              ? Math.round(data.savingsGoalPaise)
              : null,
          updatedAt: data.updatedAt,
        });
      },
      (error) => {
        callbacks.onError(error);
        try {
          handleFirestoreError(error, OperationType.GET, `${profPath}/details`);
        } catch {
          // Handled via onError callback
        }
      }
    )
  );

  const savedPath = userPath(uid, 'savedItems');
  unsubs.push(
    onSnapshot(
      query(collection(db, savedPath), limit(SAVED_ITEMS_LIMIT)),
      (snap) => {
        const items: SavedItemRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            title: String(data.title ?? ''),
            details: String(data.details ?? ''),
            date: typeof data.date === 'string' ? data.date : null,
            createdAt: data.createdAt,
            updatedAt: data.updatedAt,
          };
        });
        callbacks.onSavedItems(items);
      },
      (error) => {
        callbacks.onError(error);
        try {
          handleFirestoreError(error, OperationType.LIST, savedPath);
        } catch {
          // Handled via onError callback
        }
      }
    )
  );

  return () => {
    for (const unsub of unsubs) unsub();
  };
}

export async function upsertCloudTransaction(
  uid: string,
  tx: TransactionRecord,
  isNew: boolean
): Promise<void> {
  const safeId = sanitizeId(tx.id);
  const path = `${userPath(uid, 'transactions')}/${safeId}`;
  const ref = doc(db, userPath(uid, 'transactions'), safeId);
  try {
    const existing = !isNew ? await getDoc(ref) : null;
    const payload = {
      ownerId: uid,
      date: tx.date,
      type: tx.type,
      category: tx.category,
      amountPaise: Math.round(tx.amountPaise),
      note: tx.note.trim().slice(0, VALIDATION_LIMITS.MAX_NOTE_LENGTH),
      isRecurring: Boolean(tx.isRecurring),
      subscriptionId: tx.subscriptionId ? sanitizeId(tx.subscriptionId) : null,
      createdAt: existing?.exists() ? existing.data().createdAt ?? serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudTransaction(uid: string, txId: string): Promise<void> {
  const safeId = sanitizeId(txId);
  const path = `${userPath(uid, 'transactions')}/${safeId}`;
  try {
    await deleteDoc(doc(db, userPath(uid, 'transactions'), safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function batchAddCloudTransactions(
  uid: string,
  txs: TransactionRecord[]
): Promise<void> {
  const colPath = userPath(uid, 'transactions');
  try {
    const chunkSize = 400;
    for (let i = 0; i < txs.length; i += chunkSize) {
      const batch = writeBatch(db);
      const chunk = txs.slice(i, i + chunkSize);
      for (const tx of chunk) {
        const safeId = sanitizeId(tx.id);
        batch.set(doc(db, colPath, safeId), {
          ownerId: uid,
          date: tx.date,
          type: tx.type,
          category: tx.category,
          amountPaise: Math.round(tx.amountPaise),
          note: tx.note.trim().slice(0, VALIDATION_LIMITS.MAX_NOTE_LENGTH),
          isRecurring: Boolean(tx.isRecurring),
          subscriptionId: tx.subscriptionId ? sanitizeId(tx.subscriptionId) : null,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, colPath);
  }
}

export async function upsertCloudRecurring(
  uid: string,
  rec: RecurringRecord,
  isNew: boolean
): Promise<void> {
  const safeId = sanitizeId(rec.id);
  const path = `${userPath(uid, 'recurring')}/${safeId}`;
  const ref = doc(db, userPath(uid, 'recurring'), safeId);
  try {
    const existing = !isNew ? await getDoc(ref) : null;
    await setDoc(ref, {
      ownerId: uid,
      name: rec.name.trim().slice(0, VALIDATION_LIMITS.MAX_NAME_LENGTH),
      amountPaise: Math.round(rec.amountPaise),
      cycle: rec.cycle,
      category: rec.category,
      nextRenewalDate: rec.nextRenewalDate,
      anchorDay: Math.min(31, Math.max(1, Math.round(rec.anchorDay))),
      status: rec.status,
      kind: rec.kind,
      createdAt: existing?.exists() ? existing.data().createdAt ?? serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudRecurring(uid: string, recId: string): Promise<void> {
  const safeId = sanitizeId(recId);
  const path = `${userPath(uid, 'recurring')}/${safeId}`;
  try {
    await deleteDoc(doc(db, userPath(uid, 'recurring'), safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function commitMarkPaidCloud(
  uid: string,
  tx: TransactionRecord | null,
  updatedRec: RecurringRecord
): Promise<void> {
  const recCol = userPath(uid, 'recurring');
  const txCol = userPath(uid, 'transactions');
  try {
    const recId = sanitizeId(updatedRec.id);
    const recRef = doc(db, recCol, recId);
    const existingRec = await getDoc(recRef);
    const batch = writeBatch(db);
    if (tx) {
      const txId = sanitizeId(tx.id);
      batch.set(doc(db, txCol, txId), {
        ownerId: uid,
        date: tx.date,
        type: tx.type,
        category: tx.category,
        amountPaise: Math.round(tx.amountPaise),
        note: tx.note.trim().slice(0, VALIDATION_LIMITS.MAX_NOTE_LENGTH),
        isRecurring: true,
        subscriptionId: recId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(recRef, {
      ownerId: uid,
      name: updatedRec.name.trim().slice(0, VALIDATION_LIMITS.MAX_NAME_LENGTH),
      amountPaise: Math.round(updatedRec.amountPaise),
      cycle: updatedRec.cycle,
      category: updatedRec.category,
      nextRenewalDate: updatedRec.nextRenewalDate,
      anchorDay: Math.min(31, Math.max(1, Math.round(updatedRec.anchorDay))),
      status: updatedRec.status,
      kind: updatedRec.kind,
      createdAt: existingRec.exists() ? existingRec.data().createdAt ?? serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${recCol}/${updatedRec.id}`);
  }
}

export async function upsertCloudBudget(uid: string, budget: BudgetMonthRecord): Promise<void> {
  const safeId = sanitizeId(budget.monthKey);
  const path = `${userPath(uid, 'budgets')}/${safeId}`;
  try {
    const cleanCats: Record<string, number> = {};
    for (const [k, v] of Object.entries(budget.categoryBudgetsPaise ?? {})) {
      if (typeof v === 'number' && v > 0 && Number.isFinite(v)) {
        cleanCats[k] = Math.round(v);
      }
    }
    await setDoc(doc(db, userPath(uid, 'budgets'), safeId), {
      ownerId: uid,
      monthKey: budget.monthKey,
      overallBudgetPaise:
        typeof budget.overallBudgetPaise === 'number' && budget.overallBudgetPaise > 0
          ? Math.round(budget.overallBudgetPaise)
          : null,
      categoryBudgetsPaise: cleanCats,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudSettings(uid: string, settings: UserSettings): Promise<void> {
  const path = `${userPath(uid, 'settings')}/preferences`;
  try {
    const reminderDaysBefore =
      typeof settings.reminderDaysBefore === 'number' && Number.isFinite(settings.reminderDaysBefore)
        ? Math.max(
            VALIDATION_LIMITS.MIN_REMINDER_DAYS,
            Math.min(VALIDATION_LIMITS.MAX_REMINDER_DAYS, Math.round(settings.reminderDaysBefore))
          )
        : VALIDATION_LIMITS.DEFAULT_REMINDER_DAYS;

    const defaultExpenseCategory: ExpenseCategory | null =
      settings.defaultExpenseCategory &&
      (EXPENSE_CATEGORIES as readonly string[]).includes(settings.defaultExpenseCategory)
        ? settings.defaultExpenseCategory
        : null;

    await setDoc(doc(db, userPath(uid, 'settings'), 'preferences'), {
      ownerId: uid,
      dateOverride: settings.dateOverride ?? null,
      reminderDaysBefore,
      defaultExpenseCategory,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudProfile(uid: string, profile: UserProfile): Promise<void> {
  const path = `${userPath(uid, 'profile')}/details`;
  try {
    const cleanEmail = profile.email ? profile.email.trim().slice(0, VALIDATION_LIMITS.MAX_EMAIL_LENGTH) : '';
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

    await setDoc(doc(db, userPath(uid, 'profile'), 'details'), {
      ownerId: uid,
      name: profile.name.trim().slice(0, VALIDATION_LIMITS.MAX_NAME_LENGTH),
      email: cleanEmail || null,
      occupation: profile.occupation.trim().slice(0, VALIDATION_LIMITS.MAX_OCCUPATION_LENGTH),
      monthlyIncomeEstimatePaise: cleanIncome,
      savingsGoalPaise: cleanGoal,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertCloudSavedItem(
  uid: string,
  item: SavedItemRecord,
  isNew: boolean
): Promise<void> {
  const safeId = sanitizeId(item.id);
  const path = `${userPath(uid, 'savedItems')}/${safeId}`;
  const ref = doc(db, userPath(uid, 'savedItems'), safeId);
  try {
    const existing = !isNew ? await getDoc(ref) : null;
    const cleanDate =
      typeof item.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.date.trim())
        ? item.date.trim()
        : null;
    await setDoc(ref, {
      ownerId: uid,
      title: item.title.trim().slice(0, VALIDATION_LIMITS.MAX_SAVED_ITEM_TITLE_LENGTH),
      details: item.details.trim().slice(0, VALIDATION_LIMITS.MAX_SAVED_ITEM_DETAILS_LENGTH),
      date: cleanDate,
      createdAt: existing?.exists() ? existing.data().createdAt ?? serverTimestamp() : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudSavedItem(uid: string, itemId: string): Promise<void> {
  const safeId = sanitizeId(itemId);
  const path = `${userPath(uid, 'savedItems')}/${safeId}`;
  try {
    await deleteDoc(doc(db, userPath(uid, 'savedItems'), safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearCloudWorkspace(uid: string): Promise<void> {
  const paths: UserSubCollection[] = [
    'transactions',
    'recurring',
    'budgets',
    'settings',
    'profile',
    'savedItems',
  ];
  try {
    for (const sub of paths) {
      const colPath = userPath(uid, sub);
      const snap = await getDocs(query(collection(db, colPath), limit(TX_LIMIT)));
      if (snap.empty) continue;
      const chunkSize = 400;
      for (let i = 0; i < snap.docs.length; i += chunkSize) {
        const batch = writeBatch(db);
        for (const d of snap.docs.slice(i, i + chunkSize)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

/**
 * Safely copies Guest local records into the user's cloud workspace without
 * overwriting existing account documents or creating duplicate transactions.
 */
export async function mergeGuestDataIntoCloud(
  uid: string,
  guestData: WorkspaceData,
  existingTransactions: TransactionRecord[],
  existingRecurring: RecurringRecord[],
  existingBudgets: BudgetMonthRecord[]
): Promise<{ txAdded: number; recAdded: number; budgetsAdded: number }> {
  const existingTxKeys = new Set(existingTransactions.map((t) => buildDuplicateKey(t)));
  const newTxs = guestData.transactions.filter((tx) => {
    const k = buildDuplicateKey(tx);
    if (existingTxKeys.has(k)) return false;
    existingTxKeys.add(k);
    return true;
  });

  const existingRecKeys = new Set(
    existingRecurring.map((r) => `${r.name.trim().toLowerCase()}|${r.amountPaise}|${r.cycle}|${r.kind}`)
  );
  const newRecs = guestData.recurring.filter((rec) => {
    const k = `${rec.name.trim().toLowerCase()}|${rec.amountPaise}|${rec.cycle}|${rec.kind}`;
    if (existingRecKeys.has(k)) return false;
    existingRecKeys.add(k);
    return true;
  });

  const existingBudgetMonths = new Set(existingBudgets.map((b) => b.monthKey));
  const newBudgets = guestData.budgets.filter((b) => !existingBudgetMonths.has(b.monthKey));

  if (newTxs.length > 0) {
    await batchAddCloudTransactions(uid, newTxs);
  }
  for (const rec of newRecs) {
    await upsertCloudRecurring(uid, rec, true);
  }
  for (const b of newBudgets) {
    await upsertCloudBudget(uid, b);
  }

  return {
    txAdded: newTxs.length,
    recAdded: newRecs.length,
    budgetsAdded: newBudgets.length,
  };
}

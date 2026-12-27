import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  AppPage,
  BudgetMonthRecord,
  BudgetSnapshot,
  CarryOverRow,
  ExpenseCategory,
  MonthEndForecast,
  RecurringRecord,
  SavedItemRecord,
  SubscriptionMetrics,
  SyncStatus,
  TransactionRecord,
  UserProfile,
  UserSettings,
  VALIDATION_LIMITS,
  WorkspaceData,
  WorkspaceMode,
} from '../types/finance';
import { getToday, isValidDateString } from '../lib/finance/dates';
import {
  buildDemoWorkspaceData,
  createEmptyUserProfile,
  createEmptyWorkspaceData,
} from '../lib/finance/demoData';
import {
  buildMarkAsPaidResult,
  computeBudgetSnapshot,
  computeCarryOverLedger,
  computeMonthEndForecast,
  computeSubscriptionMetrics,
} from '../lib/finance/engine';
import {
  clearLocalWorkspace,
  hasGuestWorkspaceData,
  loadLocalWorkspace,
  sanitizeBudgetForLocal,
  sanitizeProfileForLocal,
  sanitizeRecurringForLocal,
  sanitizeSavedItemForLocal,
  sanitizeSettingsForLocal,
  sanitizeTransactionForLocal,
  saveLocalWorkspace,
  writeLastExpenseCategory,
  writeLastMode,
} from '../lib/storage/localAdapter';
import {
  batchAddCloudTransactions,
  clearCloudWorkspace,
  commitMarkPaidCloud,
  deleteCloudRecurring,
  deleteCloudSavedItem,
  deleteCloudTransaction,
  mergeGuestDataIntoCloud,
  subscribeToCloudWorkspace,
  upsertCloudBudget,
  upsertCloudProfile,
  upsertCloudRecurring,
  upsertCloudSavedItem,
  upsertCloudSettings,
  upsertCloudTransaction,
} from '../lib/storage/firestoreAdapter';
import { auth, googleProvider, isQuotaExceededError, testFirestoreConnection } from '../lib/firebase/client';

export interface ToastMessage {
  id: string;
  text: string;
  tone: 'info' | 'success' | 'warn' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

interface WorkspaceContextValue {
  mode: WorkspaceMode;
  activePage: AppPage;
  setActivePage: (page: AppPage) => void;
  user: User | null;
  authReady: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  isOnline: boolean;
  workspaceLabel: string;

  // Raw data
  transactions: TransactionRecord[];
  recurring: RecurringRecord[];
  budgets: BudgetMonthRecord[];
  settings: UserSettings;
  profile: UserProfile;
  savedItems: SavedItemRecord[];

  // Shared UI search state
  transactionSearch: string;
  setTransactionSearch: (query: string) => void;

  // Derived data (single source of truth)
  today: string;
  isDateOverridden: boolean;
  reminderDaysBefore: number;
  defaultExpenseCategory: ExpenseCategory | null;
  carryOverLedger: CarryOverRow[];
  budgetSnapshot: BudgetSnapshot;
  subscriptionMetrics: SubscriptionMetrics;
  monthEndForecast: MonthEndForecast;

  // Navigation & Auth / Workspace switching
  openWelcome: () => void;
  openDemo: () => void;
  openGuest: (entry?: { name?: string; email?: string }) => void;
  signInWithGoogle: () => Promise<boolean>;
  signInWithEmail: (
    email: string,
    password: string
  ) => Promise<{ ok: boolean; needsVerification?: boolean; error?: string }>;
  signUpWithEmail: (
    email: string,
    password: string,
    name?: string
  ) => Promise<{ ok: boolean; needsVerification?: boolean; error?: string }>;
  resendVerificationEmail: () => Promise<{ ok: boolean; error?: string }>;
  refreshEmailVerification: () => Promise<{ verified: boolean; error?: string }>;
  sendResetPassword: (email: string) => Promise<{ ok: boolean; error?: string }>;
  clearSyncError: () => void;
  signOutAccount: () => Promise<void>;
  pendingGuestImport: boolean;
  confirmGuestImport: () => Promise<void>;
  dismissGuestImport: () => void;

  // Data operations
  saveTransaction: (tx: TransactionRecord, isNew: boolean) => Promise<boolean>;
  deleteTransaction: (tx: TransactionRecord) => Promise<void>;
  undoLastDelete: () => Promise<void>;
  hasUndoableDelete: boolean;
  importTransactions: (newTxs: TransactionRecord[]) => Promise<boolean>;
  saveRecurring: (rec: RecurringRecord, isNew: boolean) => Promise<boolean>;
  deleteRecurring: (recId: string) => Promise<void>;
  toggleRecurringStatus: (rec: RecurringRecord) => Promise<void>;
  markRecurringPaid: (rec: RecurringRecord) => Promise<{ alreadyPaid: boolean }>;
  saveBudgetMonth: (budget: BudgetMonthRecord) => Promise<boolean>;
  setDateOverride: (dateStr: string | null) => Promise<void>;
  resetDateOverride: () => Promise<void>;
  saveProfile: (profile: UserProfile) => Promise<boolean>;
  savePreferences: (prefs: {
    reminderDaysBefore: number;
    defaultExpenseCategory: ExpenseCategory;
  }) => Promise<boolean>;
  saveSavedItem: (item: SavedItemRecord, isNew: boolean) => Promise<boolean>;
  deleteSavedItem: (itemId: string) => Promise<void>;
  exportProfileBackup: () => void;
  loadDemoDataIntoDemoWorkspace: () => void;
  clearActiveWorkspace: () => Promise<void>;

  // Modals & Toasts
  quickAddOpen: boolean;
  setQuickAddOpen: (open: boolean) => void;
  editingTransaction: TransactionRecord | null;
  setEditingTransaction: (tx: TransactionRecord | null) => void;
  bankModalOpen: boolean;
  setBankModalOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function mapFirebaseAuthError(error: unknown, context: 'login' | 'signup' | 'google' | 'reset' | 'verify'): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled yet. Enable it in Firebase Console → Authentication → Sign-in method (project polar-buttress-8tpdm).';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password didn’t match. Double-check your details or try resetting your password.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Switch to Log In instead.';
    case 'auth/weak-password':
      return 'Pick a stronger password (at least 6 characters with letters and numbers).';
    case 'auth/invalid-email':
      return 'That email address doesn’t look quite right. Please check and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts right now. Please wait a minute and try again.';
    case 'auth/network-request-failed':
      return 'Network hiccup — check your internet connection and try again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication. You can continue using Guest or Demo mode.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Contact support or use another account.';
    default:
      if (context === 'google') {
        return 'Google Sign-In could not be completed. Please try again or continue as Guest.';
      }
      if (context === 'signup') {
        return 'Could not create your account right now. Please try again.';
      }
      if (context === 'reset') {
        return 'Could not send a reset email right now. Please double-check the address.';
      }
      if (context === 'verify') {
        return 'Could not send the verification email yet. Please wait a moment and try again.';
      }
      return 'Could not sign in right now. Please try again.';
  }
}

export const WorkspaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Always open on the Login screen every time the user enters the app
  const [mode, setMode] = useState<WorkspaceMode>('welcome');
  const [activePage, setActivePage] = useState<AppPage>('overview');
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [data, setData] = useState<WorkspaceData>(createEmptyWorkspaceData);
  const [transactionSearch, setTransactionSearch] = useState('');
  const [pendingGuestImport, setPendingGuestImport] = useState(false);
  const [undoQueue, setUndoQueue] = useState<TransactionRecord[]>([]);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<TransactionRecord | null>(null);
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const unsubCloudRef = useRef<(() => void) | null>(null);
  const guestPromptCheckedUid = useRef<string | null>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, 'id'>) => {
    const id = `t_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, toast.actionLabel ? 6500 : 3800);
  }, []);

  // Network status listeners
  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Test Firestore connectivity once on boot
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Helper to hydrate local workspace (demo or guest)
  const hydrateLocal = useCallback((kind: 'demo' | 'guest', seedIfEmptyDemo = false) => {
    const loaded = loadLocalWorkspace(kind);
    let nextData = loaded.data;
    if (
      kind === 'demo' &&
      seedIfEmptyDemo &&
      nextData.transactions.length === 0 &&
      nextData.recurring.length === 0
    ) {
      nextData = buildDemoWorkspaceData(getToday(null));
      saveLocalWorkspace('demo', nextData);
    }
    setData(nextData);
    setSyncError(loaded.error);
    setSyncStatus(loaded.error ? 'error' : 'idle');
  }, []);

  // Hydrate initial local workspace if last mode was demo/guest
  useEffect(() => {
    if (mode === 'demo') {
      hydrateLocal('demo', true);
    } else if (mode === 'guest') {
      hydrateLocal('guest', false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (!fbUser && mode === 'cloud') {
        if (unsubCloudRef.current) {
          unsubCloudRef.current();
          unsubCloudRef.current = null;
        }
        setData(createEmptyWorkspaceData());
        setMode('welcome');
      }
    });
    return () => unsub();
  }, [mode]);

  // Subscribe to Cloud Firestore ONLY when in cloud mode & authenticated
  useEffect(() => {
    if (unsubCloudRef.current) {
      unsubCloudRef.current();
      unsubCloudRef.current = null;
    }

    if (mode !== 'cloud' || !authReady || !user || !user.emailVerified) {
      return;
    }

    setSyncStatus('loading');
    setSyncError(null);

    let gotTx = false;
    let gotRec = false;
    let gotBud = false;
    let gotSet = false;
    let gotProf = false;
    let gotSaved = false;
    const markReady = () => {
      if (gotTx && gotRec && gotBud && gotSet && gotProf && gotSaved) {
        setSyncStatus(isOnline ? 'idle' : 'offline');
        if (guestPromptCheckedUid.current !== user.uid) {
          guestPromptCheckedUid.current = user.uid;
          if (hasGuestWorkspaceData()) {
            setPendingGuestImport(true);
          }
        }
      }
    };

    const unsub = subscribeToCloudWorkspace(user.uid, {
      onTransactions: (transactions) => {
        setData((prev) => ({ ...prev, transactions }));
        gotTx = true;
        markReady();
      },
      onRecurring: (recurring) => {
        setData((prev) => ({ ...prev, recurring }));
        gotRec = true;
        markReady();
      },
      onBudgets: (budgets) => {
        setData((prev) => ({ ...prev, budgets }));
        gotBud = true;
        markReady();
      },
      onSettings: (settings) => {
        setData((prev) => ({ ...prev, settings }));
        gotSet = true;
        markReady();
      },
      onProfile: (profile) => {
        setData((prev) => ({ ...prev, profile }));
        gotProf = true;
        markReady();
      },
      onSavedItems: (savedItems) => {
        setData((prev) => ({ ...prev, savedItems }));
        gotSaved = true;
        markReady();
      },
      onError: (err) => {
        setSyncStatus(isQuotaExceededError(err) ? 'error' : !navigator.onLine ? 'offline' : 'error');
        setSyncError(
          isQuotaExceededError(err)
            ? 'Daily Firestore quota exceeded. Quota resets at midnight Pacific.'
            : 'Could not sync with Cloud Firestore. Check your connection or permissions.'
        );
      },
    });

    unsubCloudRef.current = unsub;
    return () => {
      unsub();
      unsubCloudRef.current = null;
    };
  }, [mode, authReady, user, isOnline]);

  // Persist helper for local workspaces
  const persistLocalUpdate = useCallback(
    (kind: 'demo' | 'guest', updater: (prev: WorkspaceData) => WorkspaceData): boolean => {
      let ok = true;
      setData((prev) => {
        const next = updater(prev);
        const res = saveLocalWorkspace(kind, next);
        if (!res.ok) {
          ok = false;
          setSyncStatus('error');
          setSyncError(res.error);
          pushToast({ text: res.error ?? 'Failed to save locally.', tone: 'error' });
        } else {
          setSyncStatus('idle');
          setSyncError(null);
        }
        return next;
      });
      return ok;
    },
    [pushToast]
  );

  // Derived values (NEVER stored independently!)
  const today = useMemo(() => getToday(data.settings), [data.settings]);
  const isDateOverridden = Boolean(
    data.settings.dateOverride && isValidDateString(data.settings.dateOverride)
  );
  const reminderDaysBefore = useMemo(() => {
    const raw = data.settings.reminderDaysBefore;
    if (typeof raw !== 'number' || !Number.isFinite(raw)) {
      return VALIDATION_LIMITS.DEFAULT_REMINDER_DAYS;
    }
    return Math.max(
      VALIDATION_LIMITS.MIN_REMINDER_DAYS,
      Math.min(VALIDATION_LIMITS.MAX_REMINDER_DAYS, Math.round(raw))
    );
  }, [data.settings.reminderDaysBefore]);
  const defaultExpenseCategory = data.settings.defaultExpenseCategory ?? null;

  // Pre-fill empty name/email from Google account when signed in (no automatic Firestore write)
  const effectiveProfile = useMemo<UserProfile>(() => {
    const base = data.profile ?? createEmptyUserProfile();
    if (mode === 'cloud' && user) {
      return {
        ...base,
        name: base.name.trim() ? base.name : (user.displayName?.trim() ?? ''),
        email: base.email && base.email.trim() ? base.email : (user.email?.trim() ?? null),
      };
    }
    return base;
  }, [data.profile, mode, user]);

  const savedItems = useMemo(() => data.savedItems ?? [], [data.savedItems]);

  const carryOverLedger = useMemo(
    () => computeCarryOverLedger(data.transactions, data.budgets, today),
    [data.transactions, data.budgets, today]
  );

  const budgetSnapshot = useMemo(
    () => computeBudgetSnapshot(data.transactions, data.budgets, today),
    [data.transactions, data.budgets, today]
  );

  const subscriptionMetrics = useMemo(
    () => computeSubscriptionMetrics(data.recurring, today),
    [data.recurring, today]
  );

  const monthEndForecast = useMemo(
    () => computeMonthEndForecast(data.transactions, data.recurring, data.budgets, today),
    [data.transactions, data.recurring, data.budgets, today]
  );

  // Mode switchers
  const openWelcome = useCallback(() => {
    setMode('welcome');
    writeLastMode('welcome');
  }, []);

  const openDemo = useCallback(() => {
    setMode('demo');
    setActivePage('overview');
    writeLastMode('demo');
    setUndoQueue([]);
    hydrateLocal('demo', true);
  }, [hydrateLocal]);

  const openGuest = useCallback(
    (entry?: { name?: string; email?: string }) => {
      const loaded = loadLocalWorkspace('guest');
      let nextData = loaded.data;
      const cleanName = entry?.name?.trim() ?? '';
      const cleanEmail = entry?.email?.trim() ?? '';
      if (cleanName || cleanEmail) {
        const currentProfile = nextData.profile ?? createEmptyUserProfile();
        const updatedProfile = sanitizeProfileForLocal({
          ...currentProfile,
          name: cleanName || currentProfile.name,
          email: cleanEmail || currentProfile.email,
        });
        nextData = { ...nextData, profile: updatedProfile };
        saveLocalWorkspace('guest', nextData);
      }
      setData(nextData);
      setSyncError(loaded.error);
      setSyncStatus(loaded.error ? 'error' : 'idle');
      setMode('guest');
      setActivePage('overview');
      writeLastMode('guest');
      setUndoQueue([]);
    },
    []
  );

  const clearSyncError = useCallback(() => {
    setSyncError(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<boolean> => {
    try {
      setSyncStatus('loading');
      setSyncError(null);
      const cred = await signInWithPopup(auth, googleProvider);
      setUser(cred.user);
      setMode('cloud');
      setActivePage('overview');
      setUndoQueue([]);
      guestPromptCheckedUid.current = null;
      pushToast({
        text: `Welcome back, ${cred.user.displayName || cred.user.email || 'friend'}! ✨`,
        tone: 'success',
      });
      return true;
    } catch (error) {
      setSyncStatus('idle');
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        return false;
      }
      const msg = mapFirebaseAuthError(error, 'google');
      setSyncError(msg);
      pushToast({ text: msg, tone: 'error' });
      return false;
    }
  }, [pushToast]);

  const signInWithEmail = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ ok: boolean; needsVerification?: boolean; error?: string }> => {
      try {
        setSyncStatus('loading');
        setSyncError(null);
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        setUser(cred.user);
        setSyncStatus('idle');
        if (!cred.user.emailVerified) {
          pushToast({
            text: 'Almost there! Verify your email to unlock cloud sync.',
            tone: 'info',
          });
          return { ok: true, needsVerification: true };
        }
        setMode('cloud');
        setActivePage('overview');
        setUndoQueue([]);
        guestPromptCheckedUid.current = null;
        pushToast({
          text: `Welcome back, ${cred.user.displayName || cred.user.email || 'friend'}! ✨`,
          tone: 'success',
        });
        return { ok: true, needsVerification: false };
      } catch (error) {
        setSyncStatus('idle');
        const msg = mapFirebaseAuthError(error, 'login');
        setSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [pushToast]
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
      name?: string
    ): Promise<{ ok: boolean; needsVerification?: boolean; error?: string }> => {
      try {
        setSyncStatus('loading');
        setSyncError(null);
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const cleanName = name?.trim() ?? '';
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName }).catch(() => {
            // Non-fatal if displayName fails to update immediately
          });
        }
        await sendEmailVerification(cred.user).catch(() => {
          // User can resend from the verification screen
        });
        setUser(auth.currentUser ?? cred.user);
        setSyncStatus('idle');
        pushToast({
          text: 'Account created! Check your inbox for the verification link.',
          tone: 'success',
        });
        return { ok: true, needsVerification: true };
      } catch (error) {
        setSyncStatus('idle');
        const msg = mapFirebaseAuthError(error, 'signup');
        setSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [pushToast]
  );

  const resendVerificationEmail = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    const current = auth.currentUser;
    if (!current) {
      return { ok: false, error: 'Please sign in again to resend the verification email.' };
    }
    try {
      await sendEmailVerification(current);
      pushToast({
        text: `Verification email sent to ${current.email ?? 'your inbox'}.`,
        tone: 'success',
      });
      return { ok: true };
    } catch (error) {
      const msg = mapFirebaseAuthError(error, 'verify');
      return { ok: false, error: msg };
    }
  }, [pushToast]);

  const refreshEmailVerification = useCallback(async (): Promise<{
    verified: boolean;
    error?: string;
  }> => {
    const current = auth.currentUser;
    if (!current) {
      return { verified: false, error: 'Session expired. Please log in again.' };
    }
    try {
      await reload(current);
      const refreshed = auth.currentUser;
      setUser(refreshed);
      if (refreshed?.emailVerified) {
        setSyncError(null);
        setMode('cloud');
        setActivePage('overview');
        setUndoQueue([]);
        guestPromptCheckedUid.current = null;
        pushToast({
          text: 'Email verified! Your cloud workspace is unlocked. 🎉',
          tone: 'success',
        });
        return { verified: true };
      }
      return {
        verified: false,
        error: 'Not verified yet — click the link in your email inbox, then check again.',
      };
    } catch (error) {
      return { verified: false, error: mapFirebaseAuthError(error, 'verify') };
    }
  }, [pushToast]);

  const sendResetPassword = useCallback(
    async (email: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        await sendPasswordResetEmail(auth, email.trim());
        pushToast({
          text: 'Password reset link sent! Check your inbox.',
          tone: 'success',
        });
        return { ok: true };
      } catch (error) {
        return { ok: false, error: mapFirebaseAuthError(error, 'reset') };
      }
    },
    [pushToast]
  );

  const signOutAccount = useCallback(async () => {
    if (unsubCloudRef.current) {
      unsubCloudRef.current();
      unsubCloudRef.current = null;
    }
    try {
      await signOut(auth);
    } catch {
      // Clear local view regardless
    }
    // Clear previous user's visible state completely
    setUser(null);
    setData(createEmptyWorkspaceData());
    setTransactionSearch('');
    setUndoQueue([]);
    setPendingGuestImport(false);
    guestPromptCheckedUid.current = null;
    setSyncStatus('idle');
    setSyncError(null);
    setMode('welcome');
    writeLastMode('welcome');
    pushToast({ text: 'Signed out. Account data cleared from view.', tone: 'info' });
  }, [pushToast]);

  const confirmGuestImport = useCallback(async () => {
    if (!user || mode !== 'cloud') return;
    setSyncStatus('syncing');
    try {
      const guest = loadLocalWorkspace('guest').data;
      const res = await mergeGuestDataIntoCloud(
        user.uid,
        guest,
        data.transactions,
        data.recurring,
        data.budgets
      );
      setPendingGuestImport(false);
      setSyncStatus('idle');
      pushToast({
        text: `Copied ${res.txAdded} transactions, ${res.recAdded} recurring items, and ${res.budgetsAdded} budgets to your account.`,
        tone: 'success',
      });
    } catch {
      setSyncStatus('error');
      setSyncError('Failed to copy Guest records into your cloud account.');
      pushToast({ text: 'Failed to import Guest data.', tone: 'error' });
    }
  }, [user, mode, data.transactions, data.recurring, data.budgets, pushToast]);

  const dismissGuestImport = useCallback(() => {
    setPendingGuestImport(false);
  }, []);

  // CRUD: Transactions
  const saveTransaction = useCallback(
    async (tx: TransactionRecord, isNew: boolean): Promise<boolean> => {
      const clean = sanitizeTransactionForLocal(tx);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await upsertCloudTransaction(user.uid, clean, isNew);
          setSyncStatus('idle');
          return true;
        } catch {
          setSyncStatus('error');
          setSyncError('Failed to save transaction to cloud.');
          pushToast({ text: 'Could not save transaction to cloud.', tone: 'error' });
          return false;
        }
      }
      if (mode === 'demo' || mode === 'guest') {
        return persistLocalUpdate(mode, (prev) => ({
          ...prev,
          transactions: isNew
            ? [...prev.transactions, clean]
            : prev.transactions.map((item) => (item.id === clean.id ? clean : item)),
        }));
      }
      return false;
    },
    [mode, user, persistLocalUpdate, pushToast]
  );

  const undoLastDelete = useCallback(async () => {
    const last = undoQueue[undoQueue.length - 1];
    if (!last) return;
    setUndoQueue((prev) => prev.slice(0, -1));
    await saveTransaction(last, true);
    pushToast({ text: 'Transaction restored.', tone: 'success' });
  }, [undoQueue, saveTransaction, pushToast]);

  const deleteTransaction = useCallback(
    async (tx: TransactionRecord) => {
      setUndoQueue((prev) => [...prev.slice(-4), tx]);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await deleteCloudTransaction(user.uid, tx.id);
          setSyncStatus('idle');
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to delete transaction from cloud.', tone: 'error' });
          return;
        }
      } else if (mode === 'demo' || mode === 'guest') {
        persistLocalUpdate(mode, (prev) => ({
          ...prev,
          transactions: prev.transactions.filter((item) => item.id !== tx.id),
        }));
      }
      pushToast({
        text: 'Transaction deleted.',
        tone: 'info',
        actionLabel: 'Undo',
        onAction: () => {
          void saveTransaction(tx, true).then(() => {
            setUndoQueue((prev) => prev.filter((item) => item.id !== tx.id));
            pushToast({ text: 'Transaction restored.', tone: 'success' });
          });
        },
      });
    },
    [mode, user, persistLocalUpdate, saveTransaction, pushToast]
  );

  const importTransactions = useCallback(
    async (newTxs: TransactionRecord[]): Promise<boolean> => {
      if (newTxs.length === 0) return true;
      const cleaned = newTxs.map(sanitizeTransactionForLocal);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await batchAddCloudTransactions(user.uid, cleaned);
          setSyncStatus('idle');
          return true;
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to import CSV rows to cloud.', tone: 'error' });
          return false;
        }
      }
      if (mode === 'demo' || mode === 'guest') {
        return persistLocalUpdate(mode, (prev) => ({
          ...prev,
          transactions: [...prev.transactions, ...cleaned],
        }));
      }
      return false;
    },
    [mode, user, persistLocalUpdate, pushToast]
  );

  // CRUD: Recurring / Subscriptions
  const saveRecurring = useCallback(
    async (rec: RecurringRecord, isNew: boolean): Promise<boolean> => {
      const clean = sanitizeRecurringForLocal(rec);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await upsertCloudRecurring(user.uid, clean, isNew);
          setSyncStatus('idle');
          return true;
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to save recurring payment to cloud.', tone: 'error' });
          return false;
        }
      }
      if (mode === 'demo' || mode === 'guest') {
        return persistLocalUpdate(mode, (prev) => ({
          ...prev,
          recurring: isNew
            ? [...prev.recurring, clean]
            : prev.recurring.map((item) => (item.id === clean.id ? clean : item)),
        }));
      }
      return false;
    },
    [mode, user, persistLocalUpdate, pushToast]
  );

  const deleteRecurring = useCallback(
    async (recId: string) => {
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await deleteCloudRecurring(user.uid, recId);
          setSyncStatus('idle');
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to delete recurring item from cloud.', tone: 'error' });
          return;
        }
      } else if (mode === 'demo' || mode === 'guest') {
        persistLocalUpdate(mode, (prev) => ({
          ...prev,
          recurring: prev.recurring.filter((item) => item.id !== recId),
        }));
      }
      pushToast({ text: 'Recurring item deleted.', tone: 'info' });
    },
    [mode, user, persistLocalUpdate, pushToast]
  );

  const toggleRecurringStatus = useCallback(
    async (rec: RecurringRecord) => {
      const nextStatus = rec.status === 'Active' ? 'Paused' : 'Active';
      const ok = await saveRecurring({ ...rec, status: nextStatus }, false);
      if (ok) {
        pushToast({
          text: `${rec.name} ${nextStatus === 'Paused' ? 'paused' : 'resumed'}.`,
          tone: 'info',
        });
      }
    },
    [saveRecurring, pushToast]
  );

  const markRecurringPaid = useCallback(
    async (rec: RecurringRecord): Promise<{ alreadyPaid: boolean }> => {
      const result = buildMarkAsPaidResult(rec, data.transactions);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await commitMarkPaidCloud(user.uid, result.transaction, result.updatedRecurring);
          setSyncStatus('idle');
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Could not mark payment as paid.', tone: 'error' });
          return { alreadyPaid: result.alreadyPaid };
        }
      } else if (mode === 'demo' || mode === 'guest') {
        persistLocalUpdate(mode, (prev) => ({
          ...prev,
          transactions: result.transaction
            ? [...prev.transactions, sanitizeTransactionForLocal(result.transaction)]
            : prev.transactions,
          recurring: prev.recurring.map((r) =>
            r.id === rec.id ? sanitizeRecurringForLocal(result.updatedRecurring) : r
          ),
        }));
      }
      pushToast({
        text: result.alreadyPaid
          ? `${rec.name} already had a payment for that due date; renewal date advanced.`
          : `${rec.name} marked paid and next renewal advanced.`,
        tone: 'success',
      });
      return { alreadyPaid: result.alreadyPaid };
    },
    [data.transactions, mode, user, persistLocalUpdate, pushToast]
  );

  // Budgets
  const saveBudgetMonth = useCallback(
    async (budget: BudgetMonthRecord): Promise<boolean> => {
      const clean = sanitizeBudgetForLocal(budget);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await upsertCloudBudget(user.uid, clean);
          setSyncStatus('idle');
          return true;
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to save budget to cloud.', tone: 'error' });
          return false;
        }
      }
      if (mode === 'demo' || mode === 'guest') {
        return persistLocalUpdate(mode, (prev) => {
          const exists = prev.budgets.some((b) => b.monthKey === clean.monthKey);
          return {
            ...prev,
            budgets: exists
              ? prev.budgets.map((b) => (b.monthKey === clean.monthKey ? clean : b))
              : [...prev.budgets, clean],
          };
        });
      }
      return false;
    },
    [mode, user, persistLocalUpdate, pushToast]
  );

  // Settings / Date override (preserves reminderDaysBefore & defaultExpenseCategory)
  const setDateOverride = useCallback(
    async (dateStr: string | null) => {
      if (dateStr !== null && !isValidDateString(dateStr)) {
        pushToast({ text: 'Enter a valid YYYY-MM-DD date.', tone: 'error' });
        return;
      }
      const nextSettings: UserSettings = sanitizeSettingsForLocal({
        dateOverride: dateStr,
        reminderDaysBefore: data.settings.reminderDaysBefore,
        defaultExpenseCategory: data.settings.defaultExpenseCategory ?? null,
      });
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await upsertCloudSettings(user.uid, nextSettings);
          setSyncStatus('idle');
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to save date override to cloud.', tone: 'error' });
          return;
        }
      } else if (mode === 'demo' || mode === 'guest') {
        persistLocalUpdate(mode, (prev) => ({ ...prev, settings: nextSettings }));
      }
      pushToast({
        text: dateStr ? `Date override set to ${dateStr}.` : 'Date override reset to actual today.',
        tone: 'info',
      });
    },
    [data.settings, mode, user, persistLocalUpdate, pushToast]
  );

  const resetDateOverride = useCallback(async () => {
    await setDateOverride(null);
  }, [setDateOverride]);

  // Profile & Preferences
  const saveProfile = useCallback(
    async (nextProfile: UserProfile): Promise<boolean> => {
      const clean = sanitizeProfileForLocal(nextProfile);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await upsertCloudProfile(user.uid, clean);
          setSyncStatus('idle');
          return true;
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to save profile to cloud.', tone: 'error' });
          return false;
        }
      }
      if (mode === 'demo' || mode === 'guest') {
        return persistLocalUpdate(mode, (prev) => ({
          ...prev,
          profile: clean,
        }));
      }
      return false;
    },
    [mode, user, persistLocalUpdate, pushToast]
  );

  const savePreferences = useCallback(
    async (prefs: {
      reminderDaysBefore: number;
      defaultExpenseCategory: ExpenseCategory;
    }): Promise<boolean> => {
      const nextSettings: UserSettings = sanitizeSettingsForLocal({
        dateOverride: data.settings.dateOverride,
        reminderDaysBefore: prefs.reminderDaysBefore,
        defaultExpenseCategory: prefs.defaultExpenseCategory,
      });
      writeLastExpenseCategory(prefs.defaultExpenseCategory);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await upsertCloudSettings(user.uid, nextSettings);
          setSyncStatus('idle');
          return true;
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to save preferences to cloud.', tone: 'error' });
          return false;
        }
      }
      if (mode === 'demo' || mode === 'guest') {
        return persistLocalUpdate(mode, (prev) => ({
          ...prev,
          settings: nextSettings,
        }));
      }
      return false;
    },
    [data.settings.dateOverride, mode, user, persistLocalUpdate, pushToast]
  );

  // Saved Items (notes)
  const saveSavedItem = useCallback(
    async (item: SavedItemRecord, isNew: boolean): Promise<boolean> => {
      const clean = sanitizeSavedItemForLocal(item);
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await upsertCloudSavedItem(user.uid, clean, isNew);
          setSyncStatus('idle');
          return true;
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to save item to cloud.', tone: 'error' });
          return false;
        }
      }
      if (mode === 'demo' || mode === 'guest') {
        return persistLocalUpdate(mode, (prev) => {
          const list = prev.savedItems ?? [];
          return {
            ...prev,
            savedItems: isNew
              ? [clean, ...list]
              : list.map((existing) => (existing.id === clean.id ? clean : existing)),
          };
        });
      }
      return false;
    },
    [mode, user, persistLocalUpdate, pushToast]
  );

  const deleteSavedItem = useCallback(
    async (itemId: string) => {
      if (mode === 'cloud' && user) {
        setSyncStatus('syncing');
        try {
          await deleteCloudSavedItem(user.uid, itemId);
          setSyncStatus('idle');
        } catch {
          setSyncStatus('error');
          pushToast({ text: 'Failed to delete saved item from cloud.', tone: 'error' });
          return;
        }
      } else if (mode === 'demo' || mode === 'guest') {
        persistLocalUpdate(mode, (prev) => ({
          ...prev,
          savedItems: (prev.savedItems ?? []).filter((item) => item.id !== itemId),
        }));
      }
      pushToast({ text: 'Saved item deleted.', tone: 'info' });
    },
    [mode, user, persistLocalUpdate, pushToast]
  );

  // Export Profile & Saved Items as JSON backup
  const exportProfileBackup = useCallback(() => {
    const payload = {
      app: 'KharchaCheck',
      exportType: 'profile_and_saved_items',
      exportedAt: new Date().toISOString(),
      workspace: mode,
      profile: {
        name: effectiveProfile.name,
        email: effectiveProfile.email,
        occupation: effectiveProfile.occupation,
        monthlyIncomeEstimateRupees:
          effectiveProfile.monthlyIncomeEstimatePaise !== null
            ? Number((effectiveProfile.monthlyIncomeEstimatePaise / 100).toFixed(2))
            : null,
        savingsGoalRupees:
          effectiveProfile.savingsGoalPaise !== null
            ? Number((effectiveProfile.savingsGoalPaise / 100).toFixed(2))
            : null,
      },
      preferences: {
        reminderDaysBefore,
        defaultExpenseCategory,
      },
      savedItems: savedItems.map((item) => ({
        title: item.title,
        details: item.details,
        date: item.date,
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `kharchacheck-profile-backup-${today}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast({ text: 'Profile and saved items exported as JSON.', tone: 'success' });
  }, [mode, effectiveProfile, reminderDaysBefore, defaultExpenseCategory, savedItems, today, pushToast]);

  // Load Demo Data ALWAYS opens/resets the separate Demo workspace — never overwrites Cloud or Guest!
  const loadDemoDataIntoDemoWorkspace = useCallback(() => {
    const demoData = buildDemoWorkspaceData(getToday(null));
    saveLocalWorkspace('demo', demoData);
    setMode('demo');
    setActivePage('overview');
    setTransactionSearch('');
    writeLastMode('demo');
    setData(demoData);
    setUndoQueue([]);
    setSyncStatus('idle');
    setSyncError(null);
    pushToast({
      text: 'Demo workspace loaded with 4 months of realistic data. Your Guest/Cloud records are untouched.',
      tone: 'success',
    });
  }, [pushToast]);

  const clearActiveWorkspace = useCallback(async () => {
    if (mode === 'cloud' && user) {
      setSyncStatus('syncing');
      try {
        await clearCloudWorkspace(user.uid);
        setData(createEmptyWorkspaceData());
        setTransactionSearch('');
        setUndoQueue([]);
        setSyncStatus('idle');
        pushToast({
          text: 'All records, profile details, preferences, and saved items in your cloud account were cleared.',
          tone: 'info',
        });
      } catch {
        setSyncStatus('error');
        pushToast({ text: 'Failed to clear cloud workspace.', tone: 'error' });
      }
      return;
    }
    if (mode === 'demo' || mode === 'guest') {
      clearLocalWorkspace(mode);
      setData(createEmptyWorkspaceData());
      setTransactionSearch('');
      setUndoQueue([]);
      pushToast({
        text: `Cleared all data, profile details, and saved items in the ${mode === 'demo' ? 'Demo' : 'Guest'} workspace.`,
        tone: 'info',
      });
    }
  }, [mode, user, pushToast]);

  const workspaceLabel = useMemo(() => {
    if (mode === 'demo') return 'Demo Workspace';
    if (mode === 'guest') return 'Guest Workspace (Local)';
    if (mode === 'cloud') return user?.email ? `Cloud · ${user.email}` : 'Cloud Account';
    return 'Welcome';
  }, [mode, user]);

  const value: WorkspaceContextValue = {
    mode,
    activePage,
    setActivePage,
    user,
    authReady,
    syncStatus: !isOnline ? 'offline' : syncStatus,
    syncError,
    isOnline,
    workspaceLabel,
    transactions: data.transactions,
    recurring: data.recurring,
    budgets: data.budgets,
    settings: data.settings,
    profile: effectiveProfile,
    savedItems,
    transactionSearch,
    setTransactionSearch,
    today,
    isDateOverridden,
    reminderDaysBefore,
    defaultExpenseCategory,
    carryOverLedger,
    budgetSnapshot,
    subscriptionMetrics,
    monthEndForecast,
    openWelcome,
    openDemo,
    openGuest,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resendVerificationEmail,
    refreshEmailVerification,
    sendResetPassword,
    clearSyncError,
    signOutAccount,
    pendingGuestImport,
    confirmGuestImport,
    dismissGuestImport,
    saveTransaction,
    deleteTransaction,
    undoLastDelete,
    hasUndoableDelete: undoQueue.length > 0,
    importTransactions,
    saveRecurring,
    deleteRecurring,
    toggleRecurringStatus,
    markRecurringPaid,
    saveBudgetMonth,
    setDateOverride,
    resetDateOverride,
    saveProfile,
    savePreferences,
    saveSavedItem,
    deleteSavedItem,
    exportProfileBackup,
    loadDemoDataIntoDemoWorkspace,
    clearActiveWorkspace,
    quickAddOpen,
    setQuickAddOpen,
    editingTransaction,
    setEditingTransaction,
    bankModalOpen,
    setBankModalOpen,
    toasts,
    pushToast,
    dismissToast,
  };

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
};

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace must be used inside WorkspaceProvider');
  }
  return ctx;
}

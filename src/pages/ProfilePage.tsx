import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  ChevronRight,
  Database,
  Download,
  ListOrdered,
  NotebookPen,
  Pencil,
  PiggyBank,
  Plus,
  Save,
  Search,
  ShieldAlert,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  SavedItemRecord,
  VALIDATION_LIMITS,
} from '../types/finance';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatINR, paiseToRupeeString, parseRupeesToPaise } from '../lib/finance/currency';
import { formatDisplayDate, isValidDateString } from '../lib/finance/dates';
import { readLastExpenseCategory } from '../lib/storage/localAdapter';
import { ConfirmModal } from '../components/modals/ConfirmModal';
import { ProfileAvatar } from '../components/ui/ProfileAvatar';
import { EmptyStateArt } from '../components/ui/EmptyStateArt';

export const ProfilePage: React.FC = () => {
  const {
    mode,
    user,
    workspaceLabel,
    profile,
    savedItems,
    transactions,
    recurring,
    budgets,
    reminderDaysBefore,
    defaultExpenseCategory,
    setActivePage,
    saveProfile,
    savePreferences,
    saveSavedItem,
    deleteSavedItem,
    exportProfileBackup,
    pushToast,
  } = useWorkspace();

  // --- Profile Details State ---
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email ?? '');
  const [occupation, setOccupation] = useState(profile.occupation);
  const [incomeEstimate, setIncomeEstimate] = useState(
    profile.monthlyIncomeEstimatePaise !== null
      ? paiseToRupeeString(profile.monthlyIncomeEstimatePaise)
      : ''
  );
  const [savingsGoal, setSavingsGoal] = useState(
    profile.savingsGoalPaise !== null ? paiseToRupeeString(profile.savingsGoalPaise) : ''
  );
  const [profileError, setProfileError] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Sync profile form when workspace/cloud data hydrates
  useEffect(() => {
    setName(profile.name);
    setEmail(profile.email ?? '');
    setOccupation(profile.occupation);
    setIncomeEstimate(
      profile.monthlyIncomeEstimatePaise !== null
        ? paiseToRupeeString(profile.monthlyIncomeEstimatePaise)
        : ''
    );
    setSavingsGoal(
      profile.savingsGoalPaise !== null ? paiseToRupeeString(profile.savingsGoalPaise) : ''
    );
  }, [
    mode,
    profile.name,
    profile.email,
    profile.occupation,
    profile.monthlyIncomeEstimatePaise,
    profile.savingsGoalPaise,
  ]);

  // --- Preferences State ---
  const [remindDaysInput, setRemindDaysInput] = useState(String(reminderDaysBefore));
  const [defaultCatInput, setDefaultCatInput] = useState<ExpenseCategory>(
    defaultExpenseCategory ?? readLastExpenseCategory()
  );
  const [prefError, setPrefError] = useState<string | null>(null);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    setRemindDaysInput(String(reminderDaysBefore));
  }, [reminderDaysBefore]);

  useEffect(() => {
    setDefaultCatInput(defaultExpenseCategory ?? readLastExpenseCategory());
  }, [defaultExpenseCategory]);

  // --- Saved Items State ---
  const [noteSearch, setNoteSearch] = useState('');
  const [noteFormOpen, setNoteFormOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<SavedItemRecord | null>(null);
  const [noteTitle, setNoteTitle] = useState('');
  const [noteDetails, setNoteDetails] = useState('');
  const [noteDate, setNoteDate] = useState('');
  const [noteError, setNoteError] = useState<string | null>(null);
  const [savingNote, setSavingNote] = useState(false);
  const [pendingDeleteNote, setPendingDeleteNote] = useState<SavedItemRecord | null>(null);

  const filteredNotes = useMemo(() => {
    const q = noteSearch.trim().toLowerCase();
    return [...savedItems]
      .filter((item) => {
        if (!q) return true;
        const hay = `${item.title} ${item.details} ${item.date ?? ''}`.toLowerCase();
        return hay.includes(q);
      })
      .sort((a, b) => {
        if (a.date && b.date) return a.date.localeCompare(b.date);
        if (a.date) return -1;
        if (b.date) return 1;
        return a.title.localeCompare(b.title);
      });
  }, [savedItems, noteSearch]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);

    const cleanName = name.trim().slice(0, VALIDATION_LIMITS.MAX_NAME_LENGTH);
    const cleanEmail = email.trim().slice(0, VALIDATION_LIMITS.MAX_EMAIL_LENGTH);
    if (cleanEmail && !new RegExp(VALIDATION_LIMITS.EMAIL_PATTERN).test(cleanEmail)) {
      setProfileError('Please enter a valid email address or leave email blank.');
      return;
    }

    let incomePaise: number | null = null;
    if (incomeEstimate.trim()) {
      const parsed = parseRupeesToPaise(incomeEstimate, { allowZero: true });
      if (parsed === null) {
        setProfileError('Monthly income estimate must be a valid non-negative rupee amount.');
        return;
      }
      incomePaise = parsed;
    }

    let goalPaise: number | null = null;
    if (savingsGoal.trim()) {
      const parsed = parseRupeesToPaise(savingsGoal, { allowZero: true });
      if (parsed === null) {
        setProfileError('Savings goal must be a valid non-negative rupee amount.');
        return;
      }
      goalPaise = parsed;
    }

    setSavingProfile(true);
    const ok = await saveProfile({
      name: cleanName,
      email: cleanEmail || null,
      occupation: occupation.trim().slice(0, VALIDATION_LIMITS.MAX_OCCUPATION_LENGTH),
      monthlyIncomeEstimatePaise: incomePaise,
      savingsGoalPaise: goalPaise,
    });
    setSavingProfile(false);

    if (ok) {
      pushToast({ text: 'Profile details saved.', tone: 'success' });
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrefError(null);

    const parsedDays = Number(remindDaysInput.trim());
    if (
      remindDaysInput.trim() === '' ||
      !Number.isInteger(parsedDays) ||
      parsedDays < VALIDATION_LIMITS.MIN_REMINDER_DAYS ||
      parsedDays > VALIDATION_LIMITS.MAX_REMINDER_DAYS
    ) {
      setPrefError(
        `Reminder days must be a whole number from ${VALIDATION_LIMITS.MIN_REMINDER_DAYS} to ${VALIDATION_LIMITS.MAX_REMINDER_DAYS}.`
      );
      return;
    }

    setSavingPrefs(true);
    const ok = await savePreferences({
      reminderDaysBefore: parsedDays,
      defaultExpenseCategory: defaultCatInput,
    });
    setSavingPrefs(false);

    if (ok) {
      pushToast({ text: 'Preferences saved.', tone: 'success' });
    }
  };

  const openAddNote = () => {
    setEditingNote(null);
    setNoteTitle('');
    setNoteDetails('');
    setNoteDate('');
    setNoteError(null);
    setNoteFormOpen(true);
  };

  const openEditNote = (item: SavedItemRecord) => {
    setEditingNote(item);
    setNoteTitle(item.title);
    setNoteDetails(item.details);
    setNoteDate(item.date ?? '');
    setNoteError(null);
    setNoteFormOpen(true);
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setNoteError(null);

    const cleanTitle = noteTitle.trim().slice(0, VALIDATION_LIMITS.MAX_SAVED_ITEM_TITLE_LENGTH);
    if (!cleanTitle) {
      setNoteError('Please enter a title for this saved item.');
      return;
    }

    const cleanDate = noteDate.trim();
    if (cleanDate && !isValidDateString(cleanDate)) {
      setNoteError('Optional date must be valid (YYYY-MM-DD).');
      return;
    }

    const item: SavedItemRecord = {
      id:
        editingNote?.id ??
        `note_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      title: cleanTitle,
      details: noteDetails.trim().slice(0, VALIDATION_LIMITS.MAX_SAVED_ITEM_DETAILS_LENGTH),
      date: cleanDate || null,
    };

    setSavingNote(true);
    const ok = await saveSavedItem(item, !editingNote);
    setSavingNote(false);

    if (ok) {
      pushToast({
        text: editingNote ? 'Saved item updated.' : 'Saved item added.',
        tone: 'success',
      });
      setNoteFormOpen(false);
      setEditingNote(null);
    }
  };

  const displayName =
    profile.name.trim() ||
    (mode === 'demo' ? 'Demo Profile' : mode === 'guest' ? 'Guest User' : user?.displayName ?? 'Your Profile');

  return (
    <div className="space-y-6">
      {/* Compact Profile Identity Header */}
      <section className="kc-surface p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <ProfileAvatar
            name={displayName}
            photoUrl={mode === 'cloud' ? user?.photoURL : null}
            size="lg"
          />
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-[#0c0809] truncate">
              {displayName}
            </h2>
            <p className="text-xs sm:text-sm text-[#665b60] mt-0.5 truncate">
              {profile.occupation.trim() ? `${profile.occupation.trim()} · ` : ''}
              {workspaceLabel}
            </p>
            {(profile.monthlyIncomeEstimatePaise !== null || profile.savingsGoalPaise !== null) && (
              <p className="text-xs text-[#4a4044] mt-1.5 tabular flex flex-wrap gap-x-2 gap-y-0.5">
                {profile.monthlyIncomeEstimatePaise !== null && (
                  <span>
                    Estimate: <strong>{formatINR(profile.monthlyIncomeEstimatePaise)}</strong>/mo
                  </span>
                )}
                {profile.monthlyIncomeEstimatePaise !== null && profile.savingsGoalPaise !== null && (
                  <span aria-hidden="true" className="text-[#a3969b]">·</span>
                )}
                {profile.savingsGoalPaise !== null && (
                  <span>
                    Savings goal: <strong className="text-[#47228c]">{formatINR(profile.savingsGoalPaise)}</strong>
                  </span>
                )}
              </p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={exportProfileBackup}
          className="kc-btn kc-btn-secondary px-4 text-xs shrink-0"
        >
          <Download className="w-4 h-4" />
          Export Profile (JSON)
        </button>
      </section>

      {/* Row 1: Personal Details + Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Personal Details */}
        <section className="kc-surface p-5 sm:p-6 lg:col-span-7 flex flex-col">
          <div className="flex items-center gap-2.5 mb-4">
            <UserRound className="w-5 h-5 text-[#47228c] shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#0c0809]">Personal Details</h2>
              <p className="text-xs text-[#665b60]">
                Saved {mode === 'cloud' ? 'privately to your signed-in account' : 'locally in this workspace'}.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4 flex-1 flex flex-col">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="prof-name" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                  Name
                </label>
                <input
                  id="prof-name"
                  type="text"
                  maxLength={VALIDATION_LIMITS.MAX_NAME_LENGTH}
                  placeholder="Your full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="kc-input"
                />
              </div>

              <div>
                <label htmlFor="prof-email" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                  Email <span className="font-normal text-[#665b60]">(optional)</span>
                </label>
                <input
                  id="prof-email"
                  type="email"
                  maxLength={VALIDATION_LIMITS.MAX_EMAIL_LENGTH}
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (profileError) setProfileError(null);
                  }}
                  className="kc-input"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-occupation" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                Occupation
              </label>
              <input
                id="prof-occupation"
                type="text"
                maxLength={VALIDATION_LIMITS.MAX_OCCUPATION_LENGTH}
                placeholder="e.g., Software Engineer, Student, Freelancer"
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="kc-input"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="prof-income" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                  Monthly Income Estimate (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#665b60] pointer-events-none">
                    ₹
                  </span>
                  <input
                    id="prof-income"
                    type="text"
                    inputMode="decimal"
                    placeholder="Optional estimate"
                    value={incomeEstimate}
                    onChange={(e) => {
                      setIncomeEstimate(e.target.value);
                      if (profileError) setProfileError(null);
                    }}
                    className="kc-input pl-8 tabular font-semibold"
                  />
                </div>
                <p className="text-[11px] text-[#665b60] mt-1.5 leading-snug">
                  Estimate only — never counts as a transaction or changes Safe-to-Spend, budgets, or forecasts.
                </p>
              </div>

              <div>
                <label htmlFor="prof-goal" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                  Savings Goal (₹)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-[#665b60] pointer-events-none">
                    ₹
                  </span>
                  <input
                    id="prof-goal"
                    type="text"
                    inputMode="decimal"
                    placeholder="Optional target"
                    value={savingsGoal}
                    onChange={(e) => {
                      setSavingsGoal(e.target.value);
                      if (profileError) setProfileError(null);
                    }}
                    className="kc-input pl-8 tabular font-semibold"
                  />
                </div>
                <p className="text-[11px] text-[#665b60] mt-1.5 leading-snug">
                  Personal reference goal for monthly or overall savings.
                </p>
              </div>
            </div>

            {profileError && (
              <p
                role="alert"
                className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3.5 py-2.5"
              >
                {profileError}
              </p>
            )}

            <div className="pt-2 mt-auto flex justify-end">
              <button
                type="submit"
                disabled={savingProfile}
                className="kc-btn kc-btn-primary px-5 w-full sm:w-auto"
              >
                <Save className="w-4 h-4" />
                {savingProfile ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </section>

        {/* Preferences */}
        <section className="kc-surface p-5 sm:p-6 lg:col-span-5 flex flex-col">
          <div className="flex items-center gap-2.5 mb-4">
            <BellRing className="w-5 h-5 text-[#47228c] shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#0c0809]">Preferences</h2>
              <p className="text-xs text-[#665b60]">
                Applies to notifications, calendar reminders, and new expenses.
              </p>
            </div>
          </div>

          <form onSubmit={handleSavePreferences} className="space-y-4 flex-1 flex flex-col">
            <div>
              <label htmlFor="pref-remind-days" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                Remind me before renewal (days)
              </label>
              <input
                id="pref-remind-days"
                type="number"
                min={VALIDATION_LIMITS.MIN_REMINDER_DAYS}
                max={VALIDATION_LIMITS.MAX_REMINDER_DAYS}
                step={1}
                value={remindDaysInput}
                onChange={(e) => {
                  setRemindDaysInput(e.target.value);
                  if (prefError) setPrefError(null);
                }}
                className="kc-input tabular font-semibold"
              />
              <p className="text-[11px] text-[#665b60] mt-1.5 leading-snug">
                Sets how early upcoming renewals appear in the top-bar notification bell and in downloaded <code className="font-mono">.ics</code> calendar reminders (0–30 days).
              </p>
            </div>

            <div>
              <label htmlFor="pref-default-cat" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                Default expense category
              </label>
              <select
                id="pref-default-cat"
                value={defaultCatInput}
                onChange={(e) => setDefaultCatInput(e.target.value as ExpenseCategory)}
                className="kc-input px-3 font-medium"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#665b60] mt-1.5 leading-snug">
                Pre-selected whenever you open Add Expense (you can still pick a different category for any entry).
              </p>
            </div>

            {prefError && (
              <p
                role="alert"
                className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3.5 py-2.5"
              >
                {prefError}
              </p>
            )}

            <div className="pt-2 mt-auto flex justify-end">
              <button
                type="submit"
                disabled={savingPrefs}
                className="kc-btn kc-btn-accent px-5 w-full sm:w-auto"
              >
                <Save className="w-4 h-4" />
                {savingPrefs ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Row 2: My Saved Items + My Data */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* My Saved Items */}
        <section className="kc-surface p-5 sm:p-6 lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <NotebookPen className="w-5 h-5 text-[#47228c] shrink-0" />
              <div>
                <h2 className="font-display text-base font-bold text-[#0c0809]">
                  My saved items ({savedItems.length})
                </h2>
                <p className="text-xs text-[#665b60]">
                  Personal notes for warranty dates, policy renewals, or money lent.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={openAddNote}
              className="kc-btn kc-btn-primary px-4 text-xs"
            >
              <Plus className="w-4 h-4" />
              Add Item
            </button>
          </div>

          {/* Add / Edit Inline Form */}
          {noteFormOpen && (
            <form
              onSubmit={handleSaveNote}
              className="rounded-2xl bg-[#f7f1e3] border border-[#e5dac0] p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#0c0809]">
                  {editingNote ? 'Edit saved item' : 'New saved item'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setNoteFormOpen(false);
                    setEditingNote(null);
                    setNoteError(null);
                  }}
                  aria-label="Close saved item form"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#4a4044] hover:bg-[#e5dac0]/60 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="note-title" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                    Title
                  </label>
                  <input
                    id="note-title"
                    type="text"
                    maxLength={VALIDATION_LIMITS.MAX_SAVED_ITEM_TITLE_LENGTH}
                    placeholder="e.g., Laptop warranty, Health policy renewal"
                    value={noteTitle}
                    onChange={(e) => {
                      setNoteTitle(e.target.value);
                      if (noteError) setNoteError(null);
                    }}
                    required
                    className="kc-input"
                  />
                </div>

                <div>
                  <label htmlFor="note-date" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                    Date <span className="font-normal text-[#665b60]">(optional)</span>
                  </label>
                  <input
                    id="note-date"
                    type="date"
                    value={noteDate}
                    onChange={(e) => {
                      setNoteDate(e.target.value);
                      if (noteError) setNoteError(null);
                    }}
                    className="kc-input px-3 tabular"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="note-details" className="block text-xs font-semibold text-[#4a4044] mb-1.5">
                  Details / Notes
                </label>
                <textarea
                  id="note-details"
                  rows={3}
                  maxLength={VALIDATION_LIMITS.MAX_SAVED_ITEM_DETAILS_LENGTH}
                  placeholder="Write a brief reminder or note..."
                  value={noteDetails}
                  onChange={(e) => setNoteDetails(e.target.value)}
                  className="kc-input py-2.5 leading-relaxed resize-y min-h-[84px]"
                />
                {/* Mandatory Privacy & Security Warning directly under the notes field */}
                <p className="mt-1.5 text-[11px] font-medium text-[#9a4d09] flex items-start gap-1.5 leading-snug">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Never enter or store passwords, PINs, OTPs, card numbers, bank account numbers, Aadhaar, or PAN numbers here.
                  </span>
                </p>
              </div>

              {noteError && (
                <p
                  role="alert"
                  className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3 py-2"
                >
                  {noteError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setNoteFormOpen(false);
                    setEditingNote(null);
                    setNoteError(null);
                  }}
                  className="kc-btn kc-btn-neutral px-4 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingNote}
                  className="kc-btn kc-btn-accent px-4 text-xs"
                >
                  {savingNote ? 'Saving...' : editingNote ? 'Save Changes' : 'Save Item'}
                </button>
              </div>
            </form>
          )}

          {/* Always-visible compact privacy note even when form is collapsed */}
          {!noteFormOpen && (
            <p className="text-[11px] text-[#665b60] flex items-start gap-1.5 leading-snug">
              <ShieldAlert className="w-3.5 h-3.5 text-[#9a4d09] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Never store passwords, PINs, OTPs, card numbers, bank account numbers, Aadhaar, or PAN numbers in saved items.
              </span>
            </p>
          )}

          {/* Search Bar */}
          {savedItems.length > 0 && (
            <div className="relative">
              <Search
                className="w-4 h-4 text-[#665b60] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={noteSearch}
                onChange={(e) => setNoteSearch(e.target.value)}
                placeholder="Search saved items by title, details, or date..."
                aria-label="Search saved items"
                className="kc-input pl-10 pr-8"
              />
              {noteSearch && (
                <button
                  type="button"
                  onClick={() => setNoteSearch('')}
                  aria-label="Clear saved items search"
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-[#665b60] hover:text-[#0c0809] absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          {/* Items List */}
          {filteredNotes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#d6c7f2] bg-[#eee7fa]/25 p-8 text-center space-y-2">
              <EmptyStateArt variant="notes" className="w-24 h-20" />
              <p className="text-sm font-bold text-[#0c0809]">
                {savedItems.length === 0
                  ? 'No saved items yet'
                  : 'No saved items match your search'}
              </p>
              <p className="text-xs text-[#665b60]">
                {savedItems.length === 0
                  ? 'Keep track of warranty dates, policy renewals, or money lent in one place.'
                  : 'Try a different keyword or clear the search box.'}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#ece2ca] border-t border-[#ece2ca]">
              {filteredNotes.map((item) => (
                <div
                  key={item.id}
                  className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p className="text-sm font-bold text-[#0c0809] break-words">{item.title}</p>
                      {item.date && (
                        <span className="text-xs text-[#47228c] font-semibold tabular">
                          · {formatDisplayDate(item.date)}
                        </span>
                      )}
                    </div>
                    {item.details && (
                      <p className="text-xs text-[#4a4044] leading-relaxed whitespace-pre-wrap break-words">
                        {item.details}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0 self-end sm:self-start">
                    <button
                      type="button"
                      onClick={() => openEditNote(item)}
                      aria-label={`Edit ${item.title}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#4a4044] hover:bg-[#f2edf9] hover:text-[#47228c] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteNote(item)}
                      aria-label={`Delete ${item.title}`}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* My Data */}
        <section className="kc-surface p-5 sm:p-6 lg:col-span-4 space-y-4">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-[#47228c] shrink-0" />
            <div>
              <h2 className="font-display text-base font-bold text-[#0c0809]">My data</h2>
              <p className="text-xs text-[#665b60]">Counts across your active workspace.</p>
            </div>
          </div>

          <div className="divide-y divide-[#ece2ca] border-y border-[#ece2ca]">
            <DataCountRow
              icon={ListOrdered}
              label="Transactions"
              count={transactions.length}
              onClick={() => setActivePage('transactions')}
            />
            <DataCountRow
              icon={CalendarClock}
              label="Subscriptions & bills"
              count={recurring.length}
              onClick={() => setActivePage('subscriptions')}
            />
            <DataCountRow
              icon={PiggyBank}
              label="Budget months"
              count={budgets.length}
              onClick={() => setActivePage('budgets')}
            />
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={exportProfileBackup}
              className="w-full kc-btn kc-btn-primary px-4 text-xs"
            >
              <Download className="w-4 h-4" />
              Export Profile &amp; Saved Items (JSON)
            </button>
            <p className="text-[11px] text-[#665b60] leading-snug">
              Downloads a local JSON backup of your profile details, preferences, and saved items.
            </p>
            <button
              type="button"
              onClick={() => setActivePage('settings')}
              className="w-full kc-btn kc-btn-tertiary px-3 text-xs justify-between"
            >
              <span>Manage workspace &amp; Clear All Data</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </div>

      <ConfirmModal
        open={Boolean(pendingDeleteNote)}
        title="Delete saved item?"
        description={
          pendingDeleteNote
            ? `Permanently delete "${pendingDeleteNote.title}" from My saved items?`
            : ''
        }
        confirmLabel="Delete"
        onCancel={() => setPendingDeleteNote(null)}
        onConfirm={() => {
          if (pendingDeleteNote) {
            void deleteSavedItem(pendingDeleteNote.id);
          }
          setPendingDeleteNote(null);
        }}
      />
    </div>
  );
};

const DataCountRow: React.FC<{
  icon: React.FC<{ className?: string }>;
  label: string;
  count: number;
  onClick: () => void;
}> = ({ icon: Icon, label, count, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full min-h-[52px] py-2.5 px-1 flex items-center justify-between gap-3 text-left hover:bg-[#f2edf9]/50 transition-colors rounded-lg cursor-pointer"
  >
    <span className="flex items-center gap-2.5 min-w-0">
      <Icon className="w-4 h-4 text-[#47228c] shrink-0" />
      <span className="text-sm font-medium text-[#0c0809] truncate">{label}</span>
    </span>
    <span className="flex items-center gap-1.5 shrink-0">
      <span className="font-display text-base font-bold tabular text-[#47228c]">{count}</span>
      <ChevronRight className="w-4 h-4 text-[#665b60]" aria-hidden="true" />
    </span>
  </button>
);

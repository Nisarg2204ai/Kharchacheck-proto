# KharchaCheck

> **“Know your Kharcha. Control your Future.”**

A responsive, personal finance and subscription tracker tailored for Indian Rupees (INR), integer-paise precision, chronological budget carry-over, exact month-end forecasting, and instant what-if purchase analysis.

## Mandatory Requirements Mapping

| # | Requirement | Implemented Feature | Page |
|---|---|---|---|
| 1 | Expense & Income Management | Add/edit/delete with confirmation & Undo, search, category/type/date-range multi-filtering, future **Scheduled** exclusion | Transactions |
| 2 | Subscription & Recurring Tracker | Subscriptions vs Bills separation, pause/resume, idempotent **Mark Paid** preserving anchor day (`31 Jan → 28 Feb → 31 Mar`), overdue & 0–7d highlights, monthly burn & annual commitment | Subscriptions |
| 3 | Budgets, Alerts & Safe-to-Spend | Overall + optional category budgets, 80% Amber / 100% Red warnings with icon + text, live Safe-to-Spend with formula shown underneath | Budgets, Overview |
| 4 | Carry-Over & Historical Recalculation | Chronological ledger including empty months; editing old transactions recalculates every later month live; category budgets do not carry over | Budgets |
| 5 | Exact Month-End Forecast | Exact formula `(nonRecurringSoFar / dayOfMonth × daysInMonth) + recurringForMonth` with *"Early estimate, may swing."* on days 1–5 | Overview, Analytics |
| 6 | Insights & Analytics | 3 Recharts charts (Category Breakdown, Top Categories, Monthly Income vs Expenses), grounded insights, unusual spending detection (>2× median of ≥5 prior entries) | Analytics |
| 7 | CSV Import & Export | Export transactions (`date,type,category,amount,note`) & subscriptions with spreadsheet formula-injection protection; RFC-4180 import with BOM/CRLF/quoted commas, duplicate skipping, per-row rejection reasons, sample CSV | Transactions, Settings |
| 8 | Demo-Ready Application | Isolated 4-month relative Demo workspace, local Guest workspace, date override banner & reset, workspace-scoped Clear All Data, 14-fixture in-memory **Run Self-Test** | Welcome, Settings |

## Additional Features (Audit & Enhancement Pass)

| Feature | What It Does | Location |
|---|---|---|
| **Before-You-Spend Warning** | Real-time preview inside the Add/Edit Expense dialog showing current vs. after remaining budget, utilization %, Safe-to-Spend, category usage, and 80%/100% threshold warnings without saving temporary records or blocking saves. Clearly handles future-dated, invalid, past-month, and missing-budget states. | Add/Edit Expense modal |
| **Next 30 Days Payment Timeline** | Dedicated **`Next 30 Days`** view showing unpaid active recurring payments (subscriptions and bills) from `getToday()` through day 30 inclusive, sorted chronologically with total committed amount. Keeps overdue items separate, excludes paused and already-paid occurrences, and projects monthly/yearly recurrences without mutating data. | Subscriptions |
| **Add to Calendar Renewal Reminder** | Generates a local RFC-5545 `.ics` file (CRLF line endings, unique UID, all-day `DTSTART`/`DTEND`, escaped text) set 3 days before renewal (clamped to today if passed). Never claims automatic calendar addition — users import the downloaded file into their calendar app. | Subscriptions |

## Audit & Mobile UX Improvements
- Upgraded interactive buttons, icon actions, toolbar controls, and form inputs to **≥44px** touch targets across `Overview`, `Transactions`, `Subscriptions`, `Budgets`, `Settings`, `AppShell`, and `TransactionModal`.
- Made the purple **Safe-to-Spend** hero card on `Overview` explicitly display Remaining Budget, days left (including today), and the exact formula, and allowed metric labels to wrap cleanly on 360px screens.
- Added auto-focus on the amount input in `TransactionModal` and remembered the last-used expense category in a separate UI preference key (`kharchacheck:v1:pref:last_expense_category`).
- Removed an unused icon import in `OverviewPage`.

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons
- **Local Persistence**: Versioned `localStorage` (`kharchacheck:v1:workspace:demo`, `kharchacheck:v1:workspace:guest`, `kharchacheck:v1:last_mode`, plus UI preference `kharchacheck:v1:pref:last_expense_category`)
- **Cloud Persistence**: Firebase Authentication (Google Sign-In) & Cloud Firestore (`users/{uid}/transactions`, `recurring`, `budgets`, `settings`)
- **Build Tool**: Vite

## Financial Formulas (Locked & Unchanged)
- **Currency storage**: Integer paise (`₹1,23,456.78` → `12345678`).
- **Central date**: `getToday(settings)` returns the testing date override or actual local calendar date (`YYYY-MM-DD`).
- **Monthly Subscription Burn**: `Active monthly subscriptions + (Active yearly subscriptions / 12)` (Bills & paused excluded).
- **Safe-to-Spend**: `max(0, (effectiveBudget − expensesUpToToday) / (daysInMonth − dayOfMonth + 1))` (with overspent display when remaining < 0).
- **Carry-Over**: First budgeted month `carryIn = 0`, `effectiveBudget = baseBudget + carryIn`, `carryOut = effectiveBudget − monthExpenses`, next `carryIn = previous carryOut`. Earlier unbudgeted months never invent a budget; category budgets do not carry over.
- **Exact Month-End Forecast**: `(Non-recurring spend so far / Day of month × Days in month) + All recorded recurring expenses in the month + Active unpaid due/overdue items for the month` (early estimate warning shown on days 1–5).

## Running the Demo & Self-Test
1. Open the app and select **Try Demo** (loads 4 months of realistic data relative to today in an isolated Demo workspace).
2. Navigate to **Settings → Run Self-Test** to execute **30 in-memory checks** (all 14 official fixtures + 16 tests covering Before-You-Spend, Next 30 Days Timeline, and RFC-5545 `.ics` Calendar Reminders).
3. Use **Today's Date Override** in Settings to test days 1–5 forecast warnings, month ends, leap years, and calendar reminder clamping.
4. For CLI verification: `npm run build`, `npm run lint`, and `npx tsx` executing `runFinancialSelfTest()`.

## Security & Privacy
- Guest and Demo data remain strictly inside browser `localStorage` and work offline.
- Signed-in data is scoped to `users/{uid}/...` and protected by `firestore.rules` (default-deny, verified-owner checks, positive integer `amountPaise`, category allowlists, strict key allowlists, server timestamp checks).
- The optional Bank/UPI connection walkthrough is **SIMULATED — no real bank is connected**, requests no credentials/PINs/OTPs, and never modifies records.

## Known Limitations
- Only Google Sign-In is auto-provisioned by Firebase setup. Email/password auth is not enabled unless manually turned on in the Firebase Console.
- Bank/UPI linking is a UI simulation only; manual entry and CSV import are the real ingestion workflows.
- **Add to Calendar** downloads a local `.ics` file for manual import; it does not connect to or automatically write into Google Calendar or Apple Calendar.
- Interactive live-browser layout checks across 360px/375px/390px/768px/1280px viewports and live two-account Firebase Auth/Firestore isolation tests require a real browser session with Google accounts.
- Always review and test `firestore.rules` in the Firebase Rules Simulator before large-scale public sharing.


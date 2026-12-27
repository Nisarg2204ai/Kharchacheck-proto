import {
  BudgetMonthRecord,
  RecurringRecord,
  SavedItemRecord,
  TransactionRecord,
  UserProfile,
  VALIDATION_LIMITS,
  WorkspaceData,
} from '../../types/finance';
import {
  addLocalDays,
  formatDateParts,
  getDaysInMonth,
  getMonthKey,
  parseLocalDate,
  shiftMonthKey,
} from './dates';

/**
 * Generates realistic 4-month Demo Data strictly relative to `today`:
 * - Positive carry-over in m-2 -> m-1
 * - Negative carry-over into current month m0
 * - One category > 80% (Food)
 * - One category > 100% (Shopping)
 * - Active monthly subscription + yearly subscription + paused subscription
 * - Rent bill (separate from subscription burn)
 * - Upcoming renewal within 7 days
 * - Enough Food history (5+ prior items) to showcase unusual spending detection
 */
export function buildDemoWorkspaceData(today: string): WorkspaceData {
  const curMonth = getMonthKey(today);
  const m1 = shiftMonthKey(curMonth, -1);
  const m2 = shiftMonthKey(curMonth, -2);
  const m3 = shiftMonthKey(curMonth, -3);
  const nextMonth = shiftMonthKey(curMonth, 1);
  const curDay = parseLocalDate(today).day;

  const dateIn = (mk: string, day: number): string => {
    const [y, m] = mk.split('-').map(Number);
    const maxD = getDaysInMonth(y, m);
    return formatDateParts(y, m, Math.min(Math.max(1, day), maxD));
  };

  // Clamp current-month actual spend dates to <= today so dashboard is always rich even on day 1
  const curDate = (preferredDay: number): string => dateIn(curMonth, Math.min(preferredDay, curDay));

  const budgets: BudgetMonthRecord[] = [
    {
      monthKey: m3,
      overallBudgetPaise: 4500000, // ₹45,000
      categoryBudgetsPaise: {
        Food: 900000,
        Travel: 400000,
        Rent: 1500000,
        Shopping: 600000,
        Bills: 450000,
        Other: 300000,
      },
    },
    {
      monthKey: m2,
      overallBudgetPaise: 4500000,
      categoryBudgetsPaise: {
        Food: 900000,
        Travel: 400000,
        Rent: 1500000,
        Shopping: 600000,
        Bills: 450000,
        Other: 300000,
      },
    },
    {
      monthKey: m1,
      overallBudgetPaise: 4500000,
      categoryBudgetsPaise: {
        Food: 900000,
        Travel: 400000,
        Rent: 1500000,
        Shopping: 600000,
        Bills: 450000,
        Other: 300000,
      },
    },
    {
      monthKey: curMonth,
      overallBudgetPaise: 4500000,
      categoryBudgetsPaise: {
        Food: 900000,     // ₹9,000 limit -> we will spend ₹7,650 (85% warn!)
        Travel: 400000,   // ₹4,000 limit
        Rent: 1500000,    // ₹15,000 limit
        Shopping: 600000, // ₹6,000 limit -> we will spend ₹7,400 (123% danger!)
        Bills: 450000,    // ₹4,500 limit
        Other: 300000,
      },
    },
  ];

  const transactions: TransactionRecord[] = [
    // --- Month m-3 (Under budget -> Positive carry-over into m-2) ---
    { id: 'demo_m3_inc', date: dateIn(m3, 1), type: 'income', category: 'Income', amountPaise: 7800000, note: 'Monthly salary', isRecurring: false },
    { id: 'demo_m3_rent', date: dateIn(m3, 2), type: 'expense', category: 'Rent', amountPaise: 1500000, note: 'Apartment rent', isRecurring: true },
    { id: 'demo_m3_food1', date: dateIn(m3, 5), type: 'expense', category: 'Food', amountPaise: 140000, note: 'Weekly groceries', isRecurring: false },
    { id: 'demo_m3_food2', date: dateIn(m3, 12), type: 'expense', category: 'Food', amountPaise: 135000, note: 'Supermarket run', isRecurring: false },
    { id: 'demo_m3_food3', date: dateIn(m3, 20), type: 'expense', category: 'Food', amountPaise: 160000, note: 'Family dinner', isRecurring: false },
    { id: 'demo_m3_trav', date: dateIn(m3, 11), type: 'expense', category: 'Travel', amountPaise: 240000, note: 'Metro & cab rides', isRecurring: false },
    { id: 'demo_m3_bill', date: dateIn(m3, 15), type: 'expense', category: 'Bills', amountPaise: 320000, note: 'Electricity & broadband', isRecurring: true },
    { id: 'demo_m3_shop', date: dateIn(m3, 18), type: 'expense', category: 'Shopping', amountPaise: 420000, note: 'Running shoes', isRecurring: false },
    { id: 'demo_m3_sub1', date: dateIn(m3, 22), type: 'expense', category: 'Bills', amountPaise: 64900, note: 'StreamBox HD (Monthly)', isRecurring: true, subscriptionId: 'demo_sub_stream' },
    { id: 'demo_m3_oth', date: dateIn(m3, 25), type: 'expense', category: 'Other', amountPaise: 180000, note: 'Pharmacy & books', isRecurring: false },
    // m-3 spent = 15000+1400+1350+1600+2400+3200+4200+649+1800 = ₹31,599 -> carryOut = +₹13,401

    // --- Month m-2 (Moderate spend -> still positive carry-over into m-1) ---
    { id: 'demo_m2_inc', date: dateIn(m2, 1), type: 'income', category: 'Income', amountPaise: 7800000, note: 'Monthly salary', isRecurring: false },
    { id: 'demo_m2_free', date: dateIn(m2, 14), type: 'income', category: 'Income', amountPaise: 1200000, note: 'UI consulting freelance', isRecurring: false },
    { id: 'demo_m2_rent', date: dateIn(m2, 2), type: 'expense', category: 'Rent', amountPaise: 1500000, note: 'Apartment rent', isRecurring: true },
    { id: 'demo_m2_food1', date: dateIn(m2, 6), type: 'expense', category: 'Food', amountPaise: 145000, note: 'Fresh produce & dairy', isRecurring: false },
    { id: 'demo_m2_food2', date: dateIn(m2, 16), type: 'expense', category: 'Food', amountPaise: 150000, note: 'Groceries & snacks', isRecurring: false },
    { id: 'demo_m2_trav', date: dateIn(m2, 9), type: 'expense', category: 'Travel', amountPaise: 310000, note: 'Weekend train tickets', isRecurring: false },
    { id: 'demo_m2_bill', date: dateIn(m2, 15), type: 'expense', category: 'Bills', amountPaise: 340000, note: 'Electricity & broadband', isRecurring: true },
    { id: 'demo_m2_shop', date: dateIn(m2, 21), type: 'expense', category: 'Shopping', amountPaise: 1280000, note: 'Ergonomic desk chair', isRecurring: false },
    { id: 'demo_m2_sub1', date: dateIn(m2, 22), type: 'expense', category: 'Bills', amountPaise: 64900, note: 'StreamBox HD (Monthly)', isRecurring: true, subscriptionId: 'demo_sub_stream' },
    { id: 'demo_m2_oth', date: dateIn(m2, 26), type: 'expense', category: 'Other', amountPaise: 260000, note: 'Dental checkup', isRecurring: false },
    // m-2 eff = 45000 + 13401 = 58401. Spent = 40499 -> carryOut = +₹17,902

    // --- Month m-1 (Heavy festive/travel spend -> Negative carry-over into current month!) ---
    { id: 'demo_m1_inc', date: dateIn(m1, 1), type: 'income', category: 'Income', amountPaise: 7800000, note: 'Monthly salary', isRecurring: false },
    { id: 'demo_m1_rent', date: dateIn(m1, 2), type: 'expense', category: 'Rent', amountPaise: 1500000, note: 'Apartment rent', isRecurring: true },
    { id: 'demo_m1_food1', date: dateIn(m1, 4), type: 'expense', category: 'Food', amountPaise: 155000, note: 'Groceries refill', isRecurring: false },
    { id: 'demo_m1_food2', date: dateIn(m1, 17), type: 'expense', category: 'Food', amountPaise: 140000, note: 'Tiffin & staples', isRecurring: false },
    { id: 'demo_m1_trav', date: dateIn(m1, 8), type: 'expense', category: 'Travel', amountPaise: 1450000, note: 'Flights home for holidays', isRecurring: false },
    { id: 'demo_m1_shop', date: dateIn(m1, 12), type: 'expense', category: 'Shopping', amountPaise: 3250000, note: 'Laptop upgrade & gifts', isRecurring: false },
    { id: 'demo_m1_bill', date: dateIn(m1, 15), type: 'expense', category: 'Bills', amountPaise: 365000, note: 'Electricity & broadband', isRecurring: true },
    { id: 'demo_m1_sub1', date: dateIn(m1, 22), type: 'expense', category: 'Bills', amountPaise: 64900, note: 'StreamBox HD (Monthly)', isRecurring: true, subscriptionId: 'demo_sub_stream' },
    { id: 'demo_m1_oth', date: dateIn(m1, 24), type: 'expense', category: 'Other', amountPaise: 240000, note: 'Gift wrapping & courier', isRecurring: false },
    // m-1 eff = 45000 + 17902 = 62902. Spent = 71649 -> carryOut = -₹8,747 (Negative carry-over!)

    // --- Current Month m0 (Food > 80%, Shopping > 100%, Unusual Food spike) ---
    { id: 'demo_m0_inc', date: curDate(1), type: 'income', category: 'Income', amountPaise: 8200000, note: 'Monthly salary', isRecurring: false },
    { id: 'demo_m0_rent', date: curDate(1), type: 'expense', category: 'Rent', amountPaise: 1500000, note: 'Apartment rent', isRecurring: true },
    { id: 'demo_m0_food1', date: curDate(2), type: 'expense', category: 'Food', amountPaise: 185000, note: 'Monthly pantry stock', isRecurring: false },
    { id: 'demo_m0_food2', date: curDate(4), type: 'expense', category: 'Food', amountPaise: 160000, note: 'Cafe brunch & groceries', isRecurring: false },
    { id: 'demo_m0_food3', date: curDate(7), type: 'expense', category: 'Food', amountPaise: 420000, note: 'Team dinner celebration', isRecurring: false }, // > 2x median of prior Food!
    { id: 'demo_m0_shop', date: curDate(5), type: 'expense', category: 'Shopping', amountPaise: 740000, note: 'Winter jacket & sneakers', isRecurring: false }, // 123% of ₹6,000 budget!
    { id: 'demo_m0_trav', date: curDate(6), type: 'expense', category: 'Travel', amountPaise: 145000, note: 'Airport cab & metro', isRecurring: false },

    // Future-dated scheduled transaction (excluded from actual spend totals!)
    { id: 'demo_m0_sched', date: dateIn(nextMonth, 5), type: 'income', category: 'Income', amountPaise: 1500000, note: 'Expected freelance payout', isRecurring: false },
  ];

  // Ensure upcoming renewals relative to today
  const in3Days = addLocalDays(today, 3);
  const in5Days = addLocalDays(today, 5);
  const in12Days = addLocalDays(today, 12);
  const in65Days = addLocalDays(today, 65);
  const overdue2Days = addLocalDays(today, -2);

  const recurring: RecurringRecord[] = [
    {
      id: 'demo_sub_stream',
      name: 'StreamBox HD',
      amountPaise: 64900, // ₹649/mo
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: in3Days,
      anchorDay: parseLocalDate(in3Days).day,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'demo_sub_music',
      name: 'Swara Music Pro',
      amountPaise: 149900, // ₹1,499/yr
      cycle: 'Yearly',
      category: 'Other',
      nextRenewalDate: in65Days,
      anchorDay: parseLocalDate(in65Days).day,
      status: 'Active',
      kind: 'Subscription',
    },
    {
      id: 'demo_sub_cloud',
      name: 'PhotoVault 2TB',
      amountPaise: 29900, // ₹299/mo (Paused)
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: in5Days,
      anchorDay: parseLocalDate(in5Days).day,
      status: 'Paused',
      kind: 'Subscription',
    },
    {
      id: 'demo_bill_broadband',
      name: 'FiberNet Broadband',
      amountPaise: 99900, // ₹999/mo (Bill, overdue to showcase overdue section!)
      cycle: 'Monthly',
      category: 'Bills',
      nextRenewalDate: overdue2Days,
      anchorDay: parseLocalDate(overdue2Days).day,
      status: 'Active',
      kind: 'Bill',
    },
    {
      id: 'demo_bill_rent',
      name: 'Apartment Rent',
      amountPaise: 1500000, // ₹15,000/mo (Bill, separate from subscription burn)
      cycle: 'Monthly',
      category: 'Rent',
      nextRenewalDate: dateIn(nextMonth, 1),
      anchorDay: 1,
      status: 'Active',
      kind: 'Bill',
    },
    {
      id: 'demo_sub_design',
      name: 'NoteCraft Plus',
      amountPaise: 24900, // ₹249/mo
      cycle: 'Monthly',
      category: 'Other',
      nextRenewalDate: in12Days,
      anchorDay: parseLocalDate(in12Days).day,
      status: 'Active',
      kind: 'Subscription',
    },
  ];

  const demoSavedItems: SavedItemRecord[] = [
    {
      id: 'demo_saved_warranty',
      title: 'Laptop Extended Warranty',
      details: 'Service center warranty active for display and battery replacements. Keep original invoice PDF in local drive.',
      date: addLocalDays(today, 95),
    },
    {
      id: 'demo_saved_policy',
      title: 'Health Insurance Policy Renewal',
      details: 'Annual family floater renewal reminder — review room-rent cap and no-claim bonus before paying.',
      date: addLocalDays(today, 42),
    },
    {
      id: 'demo_saved_lent',
      title: 'Money Lent to Rohan (Concert Tickets)',
      details: 'Split ₹2,400 for Saturday event tickets; agreed to settle next month.',
      date: addLocalDays(today, 14),
    },
  ];

  const demoProfile: UserProfile = {
    name: 'Aarav Mehta',
    email: null,
    occupation: 'Product Designer',
    monthlyIncomeEstimatePaise: 8200000, // informational estimate only
    savingsGoalPaise: 2000000,
  };

  return {
    transactions,
    recurring,
    budgets,
    settings: {
      dateOverride: null,
      reminderDaysBefore: VALIDATION_LIMITS.DEFAULT_REMINDER_DAYS,
      defaultExpenseCategory: 'Food',
    },
    profile: demoProfile,
    savedItems: demoSavedItems,
  };
}

export function createEmptyUserProfile(): UserProfile {
  return {
    name: '',
    email: null,
    occupation: '',
    monthlyIncomeEstimatePaise: null,
    savingsGoalPaise: null,
  };
}

export function createEmptyWorkspaceData(): WorkspaceData {
  return {
    transactions: [],
    recurring: [],
    budgets: [],
    settings: {
      dateOverride: null,
      reminderDaysBefore: VALIDATION_LIMITS.DEFAULT_REMINDER_DAYS,
      defaultExpenseCategory: null,
    },
    profile: createEmptyUserProfile(),
    savedItems: [],
  };
}

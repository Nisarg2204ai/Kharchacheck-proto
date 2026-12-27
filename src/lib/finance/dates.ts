import { RecurringCycle, UserSettings, VALIDATION_LIMITS } from '../../types/finance';

const DATE_REGEX = new RegExp(VALIDATION_LIMITS.DATE_PATTERN);
const MONTH_REGEX = new RegExp(VALIDATION_LIMITS.MONTH_PATTERN);

export interface LocalDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, month: number): number {
  if (month < 1 || month > 12) return 30;
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30;
  return 31;
}

export function isValidDateString(value: string): boolean {
  if (typeof value !== 'string' || !DATE_REGEX.test(value)) return false;
  const [yStr, mStr, dStr] = value.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (year < 1900 || year > 2200) return false;
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= getDaysInMonth(year, month);
}

export function isValidMonthKey(value: string): boolean {
  if (typeof value !== 'string' || !MONTH_REGEX.test(value)) return false;
  const [yStr, mStr] = value.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  return year >= 1900 && year <= 2200 && month >= 1 && month <= 12;
}

export function parseLocalDate(dateStr: string): LocalDateParts {
  const [y, m, d] = dateStr.split('-').map(Number);
  return { year: y, month: m, day: d };
}

export function formatDateParts(year: number, month: number, day: number): string {
  const y = String(year).padStart(4, '0');
  const m = String(month).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatMonthKey(year: number, month: number): string {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`;
}

export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export function getActualLocalToday(): string {
  const now = new Date();
  return formatDateParts(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/**
 * Central getToday() helper.
 * Returns the Settings date override if valid, otherwise the actual local calendar date.
 * All financial calculations must use this function.
 */
export function getToday(settings?: Pick<UserSettings, 'dateOverride'> | null): string {
  if (settings?.dateOverride && isValidDateString(settings.dateOverride)) {
    return settings.dateOverride;
  }
  return getActualLocalToday();
}

export function getMonthBounds(monthKey: string): { start: string; end: string; daysInMonth: number } {
  const [year, month] = monthKey.split('-').map(Number);
  const daysInMonth = getDaysInMonth(year, month);
  return {
    start: formatDateParts(year, month, 1),
    end: formatDateParts(year, month, daysInMonth),
    daysInMonth,
  };
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const total = year * 12 + (month - 1) + deltaMonths;
  const nextYear = Math.floor(total / 12);
  const nextMonth = (total % 12) + 1;
  return formatMonthKey(nextYear, nextMonth);
}

export function enumerateMonths(startMonth: string, endMonth: string): string[] {
  if (!isValidMonthKey(startMonth) || !isValidMonthKey(endMonth)) return [];
  if (startMonth > endMonth) return [];
  const result: string[] = [];
  let cursor = startMonth;
  let guard = 0;
  while (cursor <= endMonth && guard < 240) {
    result.push(cursor);
    cursor = shiftMonthKey(cursor, 1);
    guard += 1;
  }
  return result;
}

/**
 * Difference in local calendar days: (toDateStr - fromDateStr).
 * Uses UTC midnight solely as an integer day-number projection of local Y-M-D parts
 * so DST shifts never distort day counts.
 */
export function diffLocalDays(fromDateStr: string, toDateStr: string): number {
  const a = parseLocalDate(fromDateStr);
  const b = parseLocalDate(toDateStr);
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / 86400000);
}

export function addLocalDays(dateStr: string, days: number): string {
  const p = parseLocalDate(dateStr);
  const dt = new Date(Date.UTC(p.year, p.month - 1, p.day + days));
  return formatDateParts(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/**
 * Advances a recurring renewal date by one billing cycle while preserving the
 * original anchor day whenever the destination month has enough days.
 * Example: 2026-01-31 (anchor 31) -> 2026-02-28 -> 2026-03-31.
 */
export function advanceRenewalDate(
  currentDateStr: string,
  cycle: RecurringCycle,
  anchorDay: number
): string {
  const { year, month, day } = parseLocalDate(currentDateStr);
  const safeAnchor = Number.isInteger(anchorDay) && anchorDay >= 1 && anchorDay <= 31 ? anchorDay : day;

  if (cycle === 'Monthly') {
    const nextMonthKey = shiftMonthKey(formatMonthKey(year, month), 1);
    const [ny, nm] = nextMonthKey.split('-').map(Number);
    const clampedDay = Math.min(safeAnchor, getDaysInMonth(ny, nm));
    return formatDateParts(ny, nm, clampedDay);
  }

  // Yearly cycle
  const ny = year + 1;
  const clampedDay = Math.min(safeAnchor, getDaysInMonth(ny, month));
  return formatDateParts(ny, month, clampedDay);
}

const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function formatDisplayDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const { year, month, day } = parseLocalDate(dateStr);
  return `${day} ${MONTH_SHORT[month - 1]} ${year}`;
}

export function formatShortDate(dateStr: string): string {
  if (!isValidDateString(dateStr)) return dateStr;
  const { month, day } = parseLocalDate(dateStr);
  return `${day} ${MONTH_SHORT[month - 1]}`;
}

export function formatMonthLabel(monthKey: string, style: 'short' | 'long' = 'long'): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const [year, month] = monthKey.split('-').map(Number);
  const name = style === 'short' ? MONTH_SHORT[month - 1] : MONTH_LONG[month - 1];
  return `${name} ${year}`;
}

import { RecurringRecord } from '../../types/finance';
import { formatINR } from './currency';
import { addLocalDays, formatDisplayDate, isValidDateString } from './dates';

/**
 * Computes the calendar reminder date: `daysBefore` calendar days before renewal (default 3).
 * If that date is already earlier than `today`, returns `today`.
 * Returns null if `renewalDate` is invalid.
 */
export function computeReminderDate(
  renewalDate: string,
  today: string,
  daysBefore = 3
): string | null {
  if (!isValidDateString(renewalDate) || !isValidDateString(today)) {
    return null;
  }
  const safeDays = Number.isFinite(daysBefore)
    ? Math.max(0, Math.min(30, Math.round(daysBefore)))
    : 3;
  const targetDate = addLocalDays(renewalDate, -safeDays);
  return targetDate < today ? today : targetDate;
}

function toIcsCompactDate(dateStr: string): string {
  return dateStr.replace(/-/g, '');
}

/**
 * Escapes text per RFC 5545 Section 3.3.11 (backslash, semicolon, comma, newlines).
 */
export function escapeIcsText(value: string): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export function getIcsFilename(item: Pick<RecurringRecord, 'name'>, dueDate: string): string {
  const slug = item.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'payment';
  return `kharchacheck-${slug}-${dueDate}.ics`;
}

/**
 * Builds a valid RFC-5545 iCalendar (.ics) string for a recurring payment reminder.
 * Always uses CRLF (\r\n) line endings and an exclusive DTEND (+1 day) for all-day events.
 */
export function buildRecurringIcsContent(
  item: Pick<RecurringRecord, 'id' | 'name' | 'amountPaise' | 'cycle' | 'kind' | 'category'>,
  renewalDate: string,
  today: string,
  daysBefore = 3
): string | null {
  const reminderDate = computeReminderDate(renewalDate, today, daysBefore);
  if (!reminderDate) return null;

  const endDate = addLocalDays(reminderDate, 1);
  const amountText = formatINR(item.amountPaise);
  const safeIdPart = item.id.replace(/[^a-zA-Z0-9_-]/g, '');
  const uid = `kharchacheck-${safeIdPart}-${toIcsCompactDate(renewalDate)}@kharchacheck.local`;
  const dtStamp = `${toIcsCompactDate(today)}T090000Z`;

  const summary = escapeIcsText(`Payment Reminder: ${item.name} (${amountText})`);
  const description = escapeIcsText(
    [
      `Payment Reminder from KharchaCheck`,
      `Name: ${item.name}`,
      `Type: ${item.kind} (${item.cycle})`,
      `Category: ${item.category}`,
      `Amount: ${amountText}`,
      `Actual Renewal Date: ${formatDisplayDate(renewalDate)} (${renewalDate})`,
      `Note: This is a downloadable payment reminder. Import it into your calendar app to receive an alert.`,
    ].join('\n')
  );

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//KharchaCheck//Renewal Reminder//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART;VALUE=DATE:${toIcsCompactDate(reminderDate)}`,
    `DTEND;VALUE=DATE:${toIcsCompactDate(endDate)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'STATUS:CONFIRMED',
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ];

  return lines.join('\r\n');
}

export function triggerIcsDownload(
  item: Pick<RecurringRecord, 'id' | 'name' | 'amountPaise' | 'cycle' | 'kind' | 'category'>,
  renewalDate: string,
  today: string,
  daysBefore = 3
): { ok: boolean; reminderDate: string | null; filename: string | null } {
  const ics = buildRecurringIcsContent(item, renewalDate, today, daysBefore);
  if (!ics) return { ok: false, reminderDate: null, filename: null };

  const reminderDate = computeReminderDate(renewalDate, today, daysBefore);
  const filename = getIcsFilename(item, renewalDate);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { ok: true, reminderDate, filename };
}

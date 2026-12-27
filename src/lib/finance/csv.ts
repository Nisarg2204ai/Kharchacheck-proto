import {
  CsvImportReport,
  CsvRejectedRow,
  EXPENSE_CATEGORIES,
  ExpenseCategory,
  RecurringRecord,
  TransactionCategory,
  TransactionRecord,
  TransactionType,
  VALIDATION_LIMITS,
} from '../../types/finance';
import { isValidDateString } from './dates';
import { paiseToRupeeString, parseRupeesToPaise } from './currency';

const FORMULA_PREFIX = /^[=+\-@\t\r]/;

/**
 * Protects spreadsheet exports against CSV formula injection (CWE-1236)
 * without breaking clean round-trip re-import into KharchaCheck.
 */
function sanitizeFormulaCell(value: string): string {
  const str = String(value ?? '');
  if (FORMULA_PREFIX.test(str)) {
    return `'${str}`;
  }
  return str;
}

function unescapeFormulaCell(value: string): string {
  const str = String(value ?? '');
  if (str.length >= 2 && str[0] === "'" && FORMULA_PREFIX.test(str.slice(1))) {
    return str.slice(1);
  }
  return str;
}

function escapeCsvField(value: string): string {
  const safe = sanitizeFormulaCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildDuplicateKey(tx: {
  date: string;
  type: TransactionType;
  category: TransactionCategory;
  amountPaise: number;
  note: string;
}): string {
  return `${tx.date}|${tx.type}|${tx.category}|${tx.amountPaise}|${tx.note.trim()}`;
}

export function exportTransactionsToCsv(transactions: TransactionRecord[]): string {
  const header = 'date,type,category,amount,note';
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((tx) =>
      [
        escapeCsvField(tx.date),
        escapeCsvField(tx.type),
        escapeCsvField(tx.category),
        escapeCsvField(paiseToRupeeString(tx.amountPaise)),
        escapeCsvField(tx.note),
      ].join(',')
    );
  return [header, ...rows].join('\r\n');
}

export function exportSubscriptionsToCsv(recurring: RecurringRecord[]): string {
  const header = 'name,kind,amount,cycle,category,nextRenewalDate,status';
  const rows = recurring.map((rec) =>
    [
      escapeCsvField(rec.name),
      escapeCsvField(rec.kind),
      escapeCsvField(paiseToRupeeString(rec.amountPaise)),
      escapeCsvField(rec.cycle),
      escapeCsvField(rec.category),
      escapeCsvField(rec.nextRenewalDate),
      escapeCsvField(rec.status),
    ].join(',')
  );
  return [header, ...rows].join('\r\n');
}

export function getSampleTransactionsCsv(today: string): string {
  const ym = today.slice(0, 7);
  return [
    'date,type,category,amount,note',
    `${ym}-01,income,Income,55000,Monthly salary`,
    `${ym}-03,expense,Food,450,"Groceries, vegetables, and milk"`,
    `${ym}-05,expense,Travel,1200,Metro pass top-up`,
    `${ym}-06,expense,Shopping,1899.50,Wireless mouse`,
  ].join('\r\n');
}

/**
 * RFC-4180-compatible CSV parser handling UTF-8 BOM, CRLF/LF, and quoted commas/quotes.
 */
export function parseCsvRows(rawCsv: string): string[][] {
  const cleaned = rawCsv.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  // Drop trailing completely empty lines
  return rows.filter((r) => !(r.length === 1 && r[0].trim() === ''));
}

function generateImportId(seedIndex: number): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `tx_csv_${Date.now().toString(36)}_${seedIndex}_${rand}`;
}

export function importTransactionsFromCsv(
  rawCsv: string,
  existingTransactions: TransactionRecord[]
): CsvImportReport {
  const rows = parseCsvRows(rawCsv);
  const imported: TransactionRecord[] = [];
  const rejected: CsvRejectedRow[] = [];
  let skippedCount = 0;

  if (rows.length === 0) {
    return { imported, skippedCount, rejected };
  }

  const headerRow = rows[0].map((c) => c.trim().toLowerCase());
  const expected = ['date', 'type', 'category', 'amount', 'note'];
  const hasHeader = expected.every((col, idx) => headerRow[idx] === col);
  const startIndex = hasHeader ? 1 : 0;

  if (!hasHeader && rows[0].length < 4) {
    rejected.push({
      rowNumber: 1,
      raw: rows[0].join(','),
      reason: 'Missing expected CSV header: date,type,category,amount,note',
    });
    return { imported, skippedCount, rejected };
  }

  const seenKeys = new Set<string>(existingTransactions.map((tx) => buildDuplicateKey(tx)));

  for (let i = startIndex; i < rows.length; i += 1) {
    const rowNumber = i + 1;
    const cols = rows[i];
    const rawLine = cols.join(',');

    if (cols.length < 4) {
      rejected.push({
        rowNumber,
        raw: rawLine,
        reason: 'Expected at least 4 columns (date,type,category,amount[,note])',
      });
      continue;
    }

    const date = (cols[0] ?? '').trim();
    const typeRaw = (cols[1] ?? '').trim().toLowerCase();
    const categoryRaw = (cols[2] ?? '').trim();
    const amountRaw = (cols[3] ?? '').trim();
    const noteRaw = unescapeFormulaCell(cols[4] ?? '').trim();

    if (!isValidDateString(date)) {
      rejected.push({
        rowNumber,
        raw: rawLine,
        reason: `Invalid or impossible date "${date}". Use YYYY-MM-DD.`,
      });
      continue;
    }

    if (typeRaw !== 'expense' && typeRaw !== 'income') {
      rejected.push({
        rowNumber,
        raw: rawLine,
        reason: `Invalid type "${cols[1]}". Must be "expense" or "income".`,
      });
      continue;
    }

    const type: TransactionType = typeRaw;
    let category: TransactionCategory | null = null;

    if (type === 'income') {
      if (categoryRaw.toLowerCase() === 'income') {
        category = 'Income';
      } else {
        rejected.push({
          rowNumber,
          raw: rawLine,
          reason: `Income transactions must use category "Income" (got "${categoryRaw}").`,
        });
        continue;
      }
    } else {
      const matched = EXPENSE_CATEGORIES.find(
        (c) => c.toLowerCase() === categoryRaw.toLowerCase()
      ) as ExpenseCategory | undefined;
      if (!matched) {
        rejected.push({
          rowNumber,
          raw: rawLine,
          reason: `Invalid expense category "${categoryRaw}". Allowed: ${EXPENSE_CATEGORIES.join(', ')}.`,
        });
        continue;
      }
      category = matched;
    }

    const amountPaise = parseRupeesToPaise(amountRaw);
    if (amountPaise === null || amountPaise <= 0) {
      rejected.push({
        rowNumber,
        raw: rawLine,
        reason: `Amount "${amountRaw}" must be a valid positive number greater than 0.`,
      });
      continue;
    }

    const note = noteRaw.slice(0, VALIDATION_LIMITS.MAX_NOTE_LENGTH);
    const dupKey = buildDuplicateKey({ date, type, category, amountPaise, note });
    if (seenKeys.has(dupKey)) {
      skippedCount += 1;
      continue;
    }

    seenKeys.add(dupKey);
    imported.push({
      id: generateImportId(i),
      date,
      type,
      category,
      amountPaise,
      note,
      isRecurring: false,
      subscriptionId: null,
    });
  }

  return { imported, skippedCount, rejected };
}

export function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob([`\uFEFF${csvContent}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

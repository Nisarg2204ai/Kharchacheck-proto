import { VALIDATION_LIMITS } from '../../types/finance';

const inrFormatterWithPaise = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const inrFormatterWhole = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/**
 * Formats integer paise into Indian Rupee format (e.g., ₹1,23,456.78).
 * Negative values use a proper minus sign before ₹ (e.g., −₹5,000).
 */
export function formatINR(
  paise: number,
  options?: { showDecimals?: 'auto' | 'always' | 'never'; signed?: boolean }
): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const isNegative = safe < 0;
  const absPaise = Math.abs(safe);
  const rupees = absPaise / 100;
  const showDecimals = options?.showDecimals ?? 'auto';

  let formatted: string;
  if (showDecimals === 'always') {
    formatted = inrFormatterWithPaise.format(rupees);
  } else if (showDecimals === 'never') {
    formatted = inrFormatterWhole.format(Math.round(rupees));
  } else {
    formatted = absPaise % 100 === 0
      ? inrFormatterWhole.format(rupees)
      : inrFormatterWithPaise.format(rupees);
  }

  if (isNegative) return `−₹${formatted}`;
  if (options?.signed && safe > 0) return `+₹${formatted}`;
  return `₹${formatted}`;
}

export function formatINRCompact(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const sign = safe < 0 ? '−' : '';
  const absRupees = Math.abs(safe) / 100;
  if (absRupees >= 10000000) {
    return `${sign}₹${(absRupees / 10000000).toFixed(absRupees % 10000000 === 0 ? 0 : 2)}Cr`;
  }
  if (absRupees >= 100000) {
    return `${sign}₹${(absRupees / 100000).toFixed(absRupees % 100000 === 0 ? 0 : 2)}L`;
  }
  if (absRupees >= 1000) {
    const val = absRupees / 1000;
    return `${sign}₹${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}k`;
  }
  return `${sign}₹${Math.round(absRupees)}`;
}

/**
 * Parses a decimal Rupee string (e.g. "1234.56", "1,234.5") into exact integer paise.
 * Returns null if invalid or <= 0 (unless allowZero is true).
 */
export function parseRupeesToPaise(
  input: string | number,
  options?: { allowZero?: boolean }
): number | null {
  const cleaned = String(input ?? '').trim().replace(/[₹,\s]/g, '');
  if (!cleaned) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const [wholePart, fracPart = ''] = cleaned.split('.');
  const whole = Number(wholePart);
  const paise = Number(fracPart.padEnd(2, '0'));
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(paise)) return null;
  const total = whole * 100 + paise;
  if (!Number.isSafeInteger(total) || total > VALIDATION_LIMITS.MAX_PAISE) return null;
  if (options?.allowZero ? total < 0 : total <= 0) return null;
  return total;
}

export function paiseToRupeeString(paise: number): string {
  const safe = Number.isFinite(paise) ? Math.round(paise) : 0;
  const rupees = safe / 100;
  return safe % 100 === 0 ? String(rupees) : rupees.toFixed(2);
}

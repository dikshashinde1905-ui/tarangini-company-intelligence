import { formatDate } from '../utils/dates';
import { formatINR } from '../utils/money';
import type { Money } from '../types/filings';

/** Short form for charts and headlines: ₹11.25 Cr, ₹8.91 L, ₹77,000. */
export function compactINR(rupees: number): string {
  const size = Math.abs(rupees);
  const sign = rupees < 0 ? '−' : '';
  const short = (value: number) => Number(value.toFixed(2)).toString();
  if (size >= 1e7) return `${sign}₹${short(size / 1e7)} Cr`;
  if (size >= 1e5) return `${sign}₹${short(size / 1e5)} L`;
  return `${sign}${formatINR(size)}`;
}

export const rupeesOrUnknown = (money: Money | null): string =>
  money?.rupees == null ? 'Not available' : formatINR(money.rupees);

/** The amount exactly as filed, e.g. "6.38 crores". */
export const asReported = (money: Money | null): string | null =>
  money ? `${String(money.originalAmount)} ${String(money.originalUnit)}` : null;

export const dateOrUnknown = (iso: string | null): string =>
  iso ? formatDate(iso) : 'Date unreadable';

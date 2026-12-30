import type { Money, ReportedUnit } from '../types/filings';

export const UNIT_IN_RUPEES: Record<ReportedUnit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

export function isReportedUnit(value: unknown): value is ReportedUnit {
  return typeof value === 'string' && Object.hasOwn(UNIT_IN_RUPEES, value);
}

/** Converts to whole rupees and keeps the reported amount and unit. */
export function toMoney(amount: unknown, unit: unknown): Money {
  const usable =
    typeof amount === 'number' && Number.isFinite(amount) && isReportedUnit(unit);
  return {
    originalAmount: amount,
    originalUnit: unit,
    // Math.round removes floating point noise, e.g. 8.91 * 100000.
    rupees: usable ? Math.round(amount * UNIT_IN_RUPEES[unit]) : null,
  };
}

/** True when converting to whole rupees drops a real fraction of a rupee. */
export function losesPrecision(money: Money): boolean {
  if (money.rupees === null) return false;
  const exact =
    (money.originalAmount as number) * UNIT_IN_RUPEES[money.originalUnit as ReportedUnit];
  return Math.abs(exact - money.rupees) > 1e-6;
}

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** 1840000 -> "₹18,40,000" */
export function formatINR(rupees: number): string {
  return inr.format(rupees);
}

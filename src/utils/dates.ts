import type { FiledDate, FinancialYear } from '../types/filings';

/** True only for real calendar dates, so 31/02/2019 is rejected. */
function isRealDate(year: number, month: number, day: number): boolean {
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** Accepts YYYY-MM-DD and DD/MM/YYYY (day first). Anything else is not guessed. */
export function parseDate(value: unknown): FiledDate {
  const failed: FiledDate = { original: value, iso: null, format: null };
  if (typeof value !== 'string') return failed;

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  const slashMatch = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!isoMatch && !slashMatch) return failed;

  const [year, month, day] = isoMatch
    ? [isoMatch[1]!, isoMatch[2]!, isoMatch[3]!]
    : [slashMatch![3]!, slashMatch![2]!, slashMatch![1]!];

  if (!isRealDate(Number(year), Number(month), Number(day))) return failed;

  return {
    original: value,
    iso: `${year}-${month}-${day}`,
    format: isoMatch ? 'YYYY-MM-DD' : 'DD/MM/YYYY',
  };
}

/** A slash date such as 03/04/2019 could also be read month-first. */
export function isAmbiguousDate(date: FiledDate): boolean {
  if (date.format !== 'DD/MM/YYYY' || typeof date.original !== 'string') return false;
  const [day, month] = date.original.split('/').map(Number) as [number, number];
  return day <= 12 && day !== month;
}

export function financialYearLabel(startYear: number): string {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, '0')}`;
}

/** Reads "2016-17". The second part must be the year after the first. */
export function parseFinancialYear(value: unknown): FinancialYear | null {
  if (typeof value !== 'string') return null;
  const match = /^(\d{4})-\d{2}$/.exec(value);
  if (!match) return null;
  const startYear = Number(match[1]);
  return financialYearLabel(startYear) === value ? { label: value, startYear } : null;
}

/** "2019-06-30" -> "30 June 2019" */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${iso}T00:00:00Z`));
}

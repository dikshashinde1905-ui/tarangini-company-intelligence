import type { FinancialYearReport, RevenueComparison } from '../types/company';
import type { AccountsFiling, Filing } from '../types/filings';
import type { Issue } from '../types/issues';
import { financialYearLabel } from '../utils/dates';
import { formatINR } from '../utils/money';
import { nameOf, toRef } from '../utils/refs';

/** Flag revenue that grows to more than 3 times, or falls by more than 50%. */
export const MAX_GROWTH_MULTIPLE = 3;
export const MAX_FALL = 0.5;

const isRevised = (f: AccountsFiling) => f.note?.trim().toLowerCase() === 'revised';

const amounts = (f: AccountsFiling) =>
  `revenue ${f.revenue.rupees === null ? 'unreadable' : formatINR(f.revenue.rupees)}, profit ${f.profit.rupees === null ? 'unreadable' : formatINR(f.profit.rupees)}`;

/** Chooses which statement to report for each year. */
export function buildFinancialYears(
  filings: Filing[],
  repeats: Set<number>,
): { financialYears: FinancialYearReport[]; issues: Issue[] } {
  const accounts = filings.filter((f): f is AccountsFiling => f.form === 'Accounts');
  const issues: Issue[] = [];

  for (const f of accounts) {
    if (f.note !== null && !isRevised(f)) {
      issues.push({
        code: 'unrecognised-note',
        severity: 'info',
        title: 'A note needs a human to read it',
        explanation: `Filing ${nameOf(f)} has the note "${f.note}". It has not been acted on.`,
        records: [toRef(f)],
      });
    }
  }

  const starts = [
    ...new Set(accounts.flatMap((f) => (f.financialYear ? [f.financialYear.startYear] : []))),
  ].sort((a, b) => a - b);

  const financialYears = starts.map((startYear): FinancialYearReport => {
    const all = accounts.filter((f) => f.financialYear?.startYear === startYear);
    const distinct = all.filter((f) => !repeats.has(f.sourceIndex));
    const revised = distinct
      .filter(isRevised)
      .sort((a, b) => (b.filed.iso ?? '').localeCompare(a.filed.iso ?? ''));

    // Prefer the latest revision, but not if two share that date.
    const latest = revised[0];
    const tied = latest && revised[1]?.filed.iso === latest.filed.iso;
    const preferred =
      distinct.length === 1 ? distinct[0]! : latest && !tied ? latest : null;

    const others = distinct.filter((f) => f !== preferred);
    const label = financialYearLabel(startYear);
    const inferred = preferred !== null && isRevised(preferred) && others.length > 0;

    if (preferred === null) {
      issues.push({
        code: 'revision-conflict',
        severity: 'error',
        title: `Conflicting accounts for ${label}`,
        explanation: `There are ${distinct.length} different statements for ${label} and no safe way to choose one. No figure is reported for this year.`,
        records: distinct.map(toRef),
      });
    } else if (isRevised(preferred)) {
      const before = others.map((f) => `${nameOf(f)} (${amounts(f)})`).join('; ');
      const early = others.some((f) => (f.filed.iso ?? '') > (preferred.filed.iso ?? ''));
      issues.push({
        code: 'revised-statement',
        severity: early ? 'warning' : 'info',
        title: `Revised accounts for ${label}`,
        explanation: inferred
          ? `The revised filing ${nameOf(preferred)} (${amounts(preferred)}) is used. It appears to replace ${before}. This link is inferred from the matching year and the "Revised" note; the file does not name the filing it replaces.${early ? ' Note: an earlier version is dated after the revision.' : ''}`
          : `Filing ${nameOf(preferred)} is marked revised, but the original is not in this file.`,
        records: [preferred, ...others].map(toRef),
      });
    }

    return {
      financialYear: { label, startYear },
      status: preferred === null ? 'conflict' : isRevised(preferred) ? 'revised' : 'single',
      preferred,
      others,
      duplicates: all.filter((f) => repeats.has(f.sourceIndex)),
      revisionInferred: inferred,
    };
  });

  return { financialYears, issues };
}

/** Compares each usable year with the previous usable year. */
export function compareRevenue(years: FinancialYearReport[]): RevenueComparison[] {
  const usable = years.flatMap((y) => {
    const rupees = y.preferred?.revenue.rupees;
    if (typeof rupees !== 'number') return [];
    const { originalAmount, originalUnit } = y.preferred!.revenue;
    const reported = `${String(originalAmount)} ${String(originalUnit)}`;
    return [{ year: y.financialYear, rupees, reported, ref: toRef(y.preferred!) }];
  });

  return usable.slice(1).map((current, i) => {
    const previous = usable[i]!;
    const change =
      previous.rupees > 0 ? (current.rupees - previous.rupees) / previous.rupees : null;

    const skippedYears: string[] = [];
    for (let y = previous.year.startYear + 1; y < current.year.startYear; y++) {
      skippedYears.push(financialYearLabel(y));
    }

    const conflicted = skippedYears.some((label) =>
      years.some((y) => y.financialYear.label === label),
    );
    const gap = skippedYears.length
      ? ` (spans ${conflicted ? 'unusable' : 'missing'} ${skippedYears.join(', ')}, so this is not a one-year change)`
      : '';

    return {
      from: previous.year,
      to: current.year,
      fromRupees: previous.rupees,
      toRupees: current.rupees,
      change,
      skippedYears,
      records: [previous.ref, current.ref],
      reported: [previous.reported, current.reported],
      label: `${previous.year.label} to ${current.year.label}${gap}`,
      unusual:
        change !== null && (change > MAX_GROWTH_MULTIPLE - 1 || change < -MAX_FALL),
    };
  });
}

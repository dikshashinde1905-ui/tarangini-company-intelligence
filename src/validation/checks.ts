/** Checks that compare records with each other. None of them change data. */
import type { RevenueComparison } from '../types/company';
import type { Filing, LoanFiling } from '../types/filings';
import type { Issue } from '../types/issues';
import { financialYearLabel, formatDate } from '../utils/dates';
import { formatINR } from '../utils/money';
import { nameOf, toRef } from '../utils/refs';

export function checkDateFormats(filings: Filing[]): Issue[] {
  const dated = filings.filter((f) => f.filed.format !== null);
  const counts = new Map<string, number>();
  for (const f of dated) counts.set(f.filed.format!, (counts.get(f.filed.format!) ?? 0) + 1);
  if (counts.size < 2) return [];

  const common = [...counts].sort((a, b) => b[1] - a[1])[0]![0];
  return dated
    .filter((f) => f.filed.format !== common)
    .map((f) => ({
      code: 'inconsistent-date-format',
      severity: 'info',
      title: 'A date is written differently',
      explanation: `Filing ${nameOf(f)} writes its date as "${String(f.filed.original)}" (${f.filed.format}), while most filings use ${common}. It was read as ${formatDate(f.filed.iso!)}; the original text is kept.`,
      records: [toRef(f)],
    }));
}

/** Flags a unit used by only one statement when there are several to compare. */
export function checkUncommonUnits(statements: Filing[]): Issue[] {
  const accounts = statements.filter((f) => f.form === 'Accounts');
  if (accounts.length < 3) return [];

  return accounts.flatMap((f): Issue[] => {
    const unit = f.revenue.originalUnit;
    if (f.revenue.rupees === null) return [];
    if (accounts.filter((a) => a.revenue.originalUnit === unit).length > 1) return [];
    return [
      {
        code: 'uncommon-unit',
        severity: 'info',
        title: `Only statement reported in ${String(unit)}`,
        explanation: `Filing ${nameOf(f)} (${f.financialYear?.label ?? 'year unknown'}) is the only statement reported in ${String(unit)}: revenue ${String(f.revenue.originalAmount)}, profit ${String(f.profit.originalAmount)}. The values are used with the unit as filed. Please confirm the unit against the original document.`,
        records: [toRef(f)],
      },
    ];
  });
}

export function checkLoans(filings: Filing[]): Issue[] {
  const loans = filings.filter(
    (f): f is LoanFiling => f.form === 'Loan registered' || f.form === 'Loan repaid',
  );
  const registrations = loans.filter((f) => f.form === 'Loan registered');

  return loans
    .filter((f) => f.form === 'Loan repaid' && f.lender !== null && f.filed.iso !== null)
    .flatMap((repaid): Issue[] => {
      const sameLender = registrations.filter(
        (r) => r.lender === repaid.lender && r.filed.iso !== null,
      );
      if (sameLender.some((r) => r.filed.iso! <= repaid.filed.iso!)) return [];

      const amount =
        repaid.amount.rupees === null ? 'an unknown amount' : formatINR(repaid.amount.rupees);
      const intro = `Filing ${nameOf(repaid)} records ${amount} repaid to ${repaid.lender} on ${formatDate(repaid.filed.iso!)}`;

      if (sameLender.length === 0) {
        return [
          {
            code: 'repayment-without-registration',
            severity: 'warning',
            title: 'Repayment with no loan on record',
            explanation: `${intro}, but this file has no loan registered with that lender.`,
            records: [toRef(repaid)],
          },
        ];
      }
      const later = sameLender
        .map((r) => `${nameOf(r)} on ${formatDate(r.filed.iso!)}`)
        .join(', ');
      return [
        {
          code: 'repayment-before-registration',
          severity: 'warning',
          title: 'Loan repayment is dated before the loan was registered',
          explanation: `${intro}, but the only loan registration with that lender is later (${later}). The records carry no loan reference, so we cannot tell whether they are the same loan. Both dates are shown as filed.`,
          records: [toRef(repaid), ...sameLender.map(toRef)],
        },
      ];
    });
}

/** Years with no filing of a type, within the span of years the file covers. */
export function checkMissingYears(filings: Filing[]): Issue[] {
  const years = filings.flatMap((f) => (f.financialYear ? [f.financialYear.startYear] : []));
  if (years.length === 0) return [];
  const first = Math.min(...years);
  const last = Math.max(...years);

  return (['Accounts', 'Annual return'] as const).flatMap((form): Issue[] => {
    const present = new Set(
      filings.filter((f) => f.form === form).map((f) => f.financialYear?.startYear),
    );
    const missing: string[] = [];
    for (let year = first; year <= last; year++) {
      if (!present.has(year)) missing.push(financialYearLabel(year));
    }
    if (missing.length === 0) return [];
    return [
      {
        code: 'missing-financial-year',
        severity: 'warning',
        title: `${form}: ${missing.length === 1 ? 'a year is' : 'some years are'} not in this file`,
        explanation: `No "${form}" filing for ${missing.join(', ')}. This file does not show whether it was never filed or was just left out.`,
        records: [],
      },
    ];
  });
}

export function checkRevenue(comparisons: RevenueComparison[]): Issue[] {
  return comparisons
    .filter((c) => c.unusual)
    .map((c) => {
      const size =
        c.change! >= 0
          ? `rose to ${(c.toRupees / c.fromRupees).toFixed(1)} times the earlier figure`
          : `fell by ${(-c.change! * 100).toFixed(1)}%`;
      return {
        code: 'revenue-change',
        severity: 'warning',
        title: `Unusual revenue change, ${c.label}`,
        explanation: `Revenue ${size}, from ${formatINR(c.fromRupees)} to ${formatINR(c.toRupees)} (reported as ${c.reported[0]} and ${c.reported[1]}). This may be real or a filing mistake. Please check the original accounts.`,
        records: c.records,
      };
    });
}

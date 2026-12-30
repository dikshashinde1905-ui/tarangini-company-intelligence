import type { Filing, Money, ReportedUnit } from '../types/filings';
import type { Issue, IssueCode } from '../types/issues';
import { isAmbiguousDate, parseDate, parseFinancialYear } from '../utils/dates';
import { losesPrecision, toMoney } from '../utils/money';

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Turns one source record into a typed filing.
 * Unusable values become null and get an issue. Nothing is filled in.
 */
export function parseFiling(
  raw: unknown,
  sourceIndex: number,
): { filing: Filing; issues: Issue[] } {
  const issues: Issue[] = [];
  const record = isObject(raw) ? raw : {};
  const id = typeof record.id === 'string' && record.id.trim() ? record.id : null;
  const name = id ?? `record number ${sourceIndex + 1}`;

  const report = (code: IssueCode, title: string, explanation: string) =>
    issues.push({
      code,
      severity: code === 'ambiguous-date' || code === 'sub-rupee-rounding' ? 'info' : 'error',
      title,
      explanation,
      records: [{ id, sourceIndex }],
    });

  /** Reports a field as missing or invalid and returns null. */
  const reject = (field: string, value: unknown): null => {
    const missing = value === undefined || value === null || value === '';
    report(
      missing ? 'missing-value' : 'invalid-value',
      missing ? `Missing ${field}` : `Unreadable ${field}`,
      missing
        ? `Filing ${name} has no ${field}. It has been left blank.`
        : `Filing ${name} has a ${field} of ${JSON.stringify(value)}, which cannot be read. It has been left blank.`,
    );
    return null;
  };

  const text = (field: string): string | null => {
    const value = record[field];
    return typeof value === 'string' && value.trim() ? value : reject(field, value);
  };

  const count = (field: string): number | null => {
    const value = record[field];
    return typeof value === 'number' && Number.isInteger(value) && value >= 0
      ? value
      : reject(field, value);
  };

  const money = (field: string, unit: unknown, allowNegative = false): Money => {
    const value = toMoney(record[field], unit);
    if (value.rupees === null) {
      // A bad unit is reported once, by the caller.
      if (typeof record[field] !== 'number') reject(field, record[field]);
    } else if (!allowNegative && value.rupees < 0) {
      reject(field, record[field]);
      return { ...value, rupees: null };
    } else if (losesPrecision(value)) {
      report(
        'sub-rupee-rounding',
        `${field} rounded to a whole rupee`,
        `Filing ${name} reports a fraction of a rupee. The original value is kept.`,
      );
    }
    return value;
  };

  if (!isObject(raw)) {
    report('invalid-record', 'Unreadable record', `${name} is not a filing record.`);
  } else if (id === null) {
    reject('id', record.id);
  }

  const filed = parseDate(record.filed);
  if (isObject(raw) && filed.iso === null) reject('filing date', record.filed);
  if (isAmbiguousDate(filed)) {
    report(
      'ambiguous-date',
      'Date could be read two ways',
      `Filing ${name} is dated ${String(filed.original)}. It has been read as day/month/year.`,
    );
  }

  // Only accounts and annual returns belong to a financial year.
  const financialYear = parseFinancialYear(record.financial_year);
  const needsYear = record.form === 'Accounts' || record.form === 'Annual return';
  const yearPresent = record.financial_year !== null && record.financial_year !== undefined;
  if (financialYear === null && (needsYear || yearPresent)) {
    reject('financial year', record.financial_year);
  }

  const base = { sourceIndex, id, filed, financialYear, raw };

  switch (record.form) {
    case 'Incorporation': {
      const list = record.directors;
      const valid =
        Array.isArray(list) && list.every((d) => typeof d === 'string' && d.trim() !== '');
      if (!valid) reject('directors', list);
      const directors = valid ? [...(list as string[])] : [];
      const capital = money('capital_inr', 'rupees' satisfies ReportedUnit);
      return { filing: { ...base, form: record.form, directors, capital }, issues };
    }
    case 'Accounts': {
      const unit = record.unit;
      if (toMoney(0, unit).rupees === null) reject('unit', unit);
      const revenue = money('revenue', unit);
      const profit = money('profit', unit, true); // losses are negative
      const note = typeof record.note === 'string' ? record.note : null;
      return { filing: { ...base, form: record.form, revenue, profit, note }, issues };
    }
    case 'Annual return':
      return {
        filing: { ...base, form: record.form, shareholders: count('shareholders') },
        issues,
      };
    case 'Share allotment': {
      const shares = count('shares');
      const raised = money('raised_inr', 'rupees');
      return { filing: { ...base, form: record.form, shares, raised }, issues };
    }
    case 'Loan registered':
    case 'Loan repaid': {
      const lender = text('lender');
      const amount = money('amount_inr', 'rupees');
      return { filing: { ...base, form: record.form, lender, amount }, issues };
    }
    case 'Director joined':
    case 'Director left':
      return { filing: { ...base, form: record.form, name: text('name') }, issues };
    default:
      if (isObject(raw)) {
        report(
          'unknown-form',
          'Unrecognised filing type',
          `Filing ${name} has a type this application does not recognise. It is kept as it is.`,
        );
      }
      return { filing: { ...base, form: 'Unknown' }, issues };
  }
}

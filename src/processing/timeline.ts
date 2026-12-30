import type { EventCategory, TimelineEvent } from '../types/business';
import type { CompanyStory } from '../types/company';
import type { Filing, Money } from '../types/filings';
import { formatINR } from '../utils/money';
import { describeResult, joinList } from '../utils/text';
import { distinctFilings } from './distinctFilings';

const inr = (money: Money) =>
  money.rupees === null ? 'an amount that cannot be read' : formatINR(money.rupees);

const orUnknown = (value: string | number | null) => value ?? 'not readable';

function describe(
  filing: Filing,
  story: CompanyStory,
): { category: EventCategory; title: string; detail: string } {
  const year = filing.financialYear?.label ?? 'an unreadable year';
  switch (filing.form) {
    case 'Incorporation':
      return {
        category: 'incorporation',
        title: 'Company incorporated',
        detail: `Initial directors: ${joinList(filing.directors) || 'not readable'}. Capital: ${inr(filing.capital)}.`,
      };
    case 'Share allotment':
      return {
        category: 'capital',
        title: 'Shares allotted',
        detail: `${filing.shares === null ? 'An unreadable number of' : filing.shares.toLocaleString('en-IN')} shares, raising ${inr(filing.raised)}.`,
      };
    case 'Loan registered':
    case 'Loan repaid':
      return {
        category: 'borrowing',
        title: filing.form === 'Loan registered' ? 'Loan registered' : 'Loan repayment filed',
        detail: `${inr(filing.amount)}, lender: ${orUnknown(filing.lender)}.`,
      };
    case 'Director joined':
    case 'Director left':
      return {
        category: 'management',
        title: filing.form === 'Director joined' ? 'Director joined' : 'Director left',
        detail: `${orUnknown(filing.name)}.`,
      };
    case 'Annual return':
      return {
        category: 'annual-return',
        title: `Annual return for ${year}`,
        detail: `Shareholders: ${orUnknown(filing.shareholders)}.`,
      };
    case 'Accounts': {
      const report = story.financialYears.find(
        (y) => y.financialYear.label === filing.financialYear?.label,
      );
      const is = (list: Filing[] = []) => list.some((f) => f.sourceIndex === filing.sourceIndex);
      let version = '';
      if (report?.status === 'conflict') version = ' (conflicting version)';
      else if (report?.status === 'revised') {
        version = is(report.others) ? ' (original, later revised)' : ' (revised)';
      }
      const profit =
        filing.profit.rupees === null ? 'an unreadable result' : describeResult(filing.profit.rupees);
      return {
        category: 'accounts',
        title: `Accounts for ${year}${version}`,
        detail: `Revenue ${inr(filing.revenue)} and ${profit}.`,
      };
    }
    case 'Unknown':
      return {
        category: 'other',
        title: 'Unrecognised filing',
        detail: 'See the source record.',
      };
  }
}

/** Events in filing-date order. Duplicate records become one event. */
export function buildTimeline(story: CompanyStory): TimelineEvent[] {
  const copies = story.duplicateGroups
    .filter((g) => g.kind === 'same-content')
    .map((g) => g.filings);

  return distinctFilings(story)
    .map((filing) => {
      const all = copies.find((g) => g[0]?.sourceIndex === filing.sourceIndex) ?? [filing];
      const indexes = new Set(all.map((f) => f.sourceIndex));
      return {
        date: filing.filed.iso,
        originalDates: all.map((f) => f.filed.original),
        ...describe(filing, story),
        sources: all.map(({ id, sourceIndex, raw }) => ({ id, sourceIndex, raw })),
        flags: story.issues
          .filter((i) => i.records.some((r) => indexes.has(r.sourceIndex)))
          .map(({ code, severity, explanation }) => ({ code, severity, explanation })),
      };
    });
}

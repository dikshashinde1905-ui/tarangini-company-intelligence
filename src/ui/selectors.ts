/** Read-only views of a BusinessStory for the screens. No data is altered. */
import { directorsOnRecord } from '../processing/directors';
import { distinctFilings, ofForm } from '../processing/distinctFilings';
import type { BusinessStory, FinancialSummaryRow } from '../types/business';
import type { Filing } from '../types/filings';
import type { RecordRef } from '../types/issues';
import { toRef } from '../utils/refs';

export interface Tenure {
  name: string;
  current: boolean;
  /** How they first appear. 'unrecorded' means only a departure is on file. */
  start: 'initial' | 'appointed' | 'unrecorded';
  startDate: string | null;
  startSource: RecordRef | null;
  endDate: string | null;
  endSource: RecordRef | null;
}

/** One entry per period of directorship, built from filings in date order. */
export function directorTenures(story: BusinessStory): Tenure[] {
  const tenures: Tenure[] = [];
  const open = (name: string) => tenures.find((t) => t.name === name && t.current);
  const begin = (name: string, start: Tenure['start'], filing: Filing) =>
    tenures.push({
      name,
      current: true,
      start,
      startDate: filing.filed.iso,
      startSource: toRef(filing),
      endDate: null,
      endSource: null,
    });

  for (const f of distinctFilings(story)) {
    if (f.form === 'Incorporation') f.directors.forEach((name) => begin(name, 'initial', f));
    else if (f.form === 'Director joined' && f.name && !open(f.name)) begin(f.name, 'appointed', f);
    else if (f.form === 'Director left' && f.name) {
      const tenure = open(f.name);
      const end = { current: false, endDate: f.filed.iso, endSource: toRef(f) };
      if (tenure) Object.assign(tenure, end);
      else tenures.push({ name: f.name, start: 'unrecorded', startDate: null, startSource: null, ...end });
    }
  }
  return tenures;
}

export const currentDirectors = (story: BusinessStory) => directorsOnRecord(distinctFilings(story));

export const latestReported = (story: BusinessStory): FinancialSummaryRow | null =>
  story.financialSummary.filter((r) => r.status === 'reported').at(-1) ?? null;

/** Revenue that jumps one way and straight back: the strongest sign of a filing error. */
export function isRevenueOutlier(rows: FinancialSummaryRow[], row: FinancialSummaryRow): boolean {
  const next = rows.find((r) => r.financialYear.startYear === row.financialYear.startYear + 1);
  const into = row.yearOverYear;
  const out = next?.yearOverYear;
  return !!into?.unusual && !!out?.unusual && Math.sign(into.change) !== Math.sign(out.change);
}

export function loanRecords(story: BusinessStory) {
  const filings = distinctFilings(story);
  const registered = ofForm(filings, 'Loan registered');
  const repaid = ofForm(filings, 'Loan repaid');
  const early = story.issues.filter((i) => i.code === 'repayment-before-registration');

  // The gap, in days, for each flagged repayment.
  const sequences = early.flatMap((issue) => {
    const [first, later] = issue.records.map((r) =>
      story.filings.find((f) => f.sourceIndex === r.sourceIndex),
    );
    if (!first?.filed.iso || !later?.filed.iso) return [];
    const days = Math.round(
      (Date.parse(later.filed.iso) - Date.parse(first.filed.iso)) / 86_400_000,
    );
    return [{ repaid: first, registered: later, days, explanation: issue.explanation }];
  });

  return { all: [...registered, ...repaid].sort((a, b) => a.sourceIndex - b.sourceIndex), sequences };
}

export function capitalRecords(story: BusinessStory) {
  const filings = distinctFilings(story);
  const allotments = ofForm(filings, 'Share allotment');
  return {
    incorporation: ofForm(filings, 'Incorporation'),
    allotments,
    totalRaised: allotments.reduce((sum, f) => sum + (f.raised.rupees ?? 0), 0),
    unreadableAllotments: allotments.filter((f) => f.raised.rupees === null).length,
    returns: ofForm(filings, 'Annual return'),
  };
}

/** Short labels shown beside each record in the filing list. */
export function recordTags(story: BusinessStory, filing: Filing): { label: string; tone: 'warn' | 'info' }[] {
  const has = (code: string) =>
    story.issues.some(
      (i) => i.code === code && i.records.some((r) => r.sourceIndex === filing.sourceIndex),
    );
  const tags: { label: string; tone: 'warn' | 'info' }[] = [];
  const report = story.financialYears.find((y) =>
    [y.preferred, ...y.others].some((f) => f?.sourceIndex === filing.sourceIndex),
  );
  if (report?.status === 'revised') {
    const used = report.preferred?.sourceIndex === filing.sourceIndex;
    tags.push({ label: used ? 'Revised, used' : 'Original, replaced', tone: 'info' });
  }
  if (report?.status === 'conflict') tags.push({ label: 'Conflicting', tone: 'warn' });
  if (has('duplicate-record') || has('duplicate-id')) tags.push({ label: 'Duplicate', tone: 'warn' });
  if (has('uncommon-unit')) tags.push({ label: 'Unusual unit', tone: 'info' });
  if (has('inconsistent-date-format')) tags.push({ label: 'Date format', tone: 'info' });
  if (has('repayment-before-registration')) tags.push({ label: 'Loan dates', tone: 'warn' });
  if (has('repayment-without-registration')) tags.push({ label: 'No loan on file', tone: 'warn' });
  if (has('revenue-change')) tags.push({ label: 'Large revenue change', tone: 'warn' });
  if (story.issues.some((i) => i.severity === 'error' && i.records.some((r) => r.sourceIndex === filing.sourceIndex))) {
    tags.push({ label: 'Data error', tone: 'warn' });
  }
  return tags;
}

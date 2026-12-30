import type { FinancialSummaryRow, Insight } from '../types/business';
import type { CompanyStory } from '../types/company';
import type { Issue, IssueCode, RecordRef, Severity } from '../types/issues';
import { formatINR } from '../utils/money';
import { toRef } from '../utils/refs';
import { describeChange, formatPercent, joinList, uniqueRefs } from '../utils/text';
import { distinctFilings, ofForm } from './distinctFilings';

export function buildInsights(story: CompanyStory, rows: FinancialSummaryRow[]): Insight[] {
  const filings = distinctFilings(story);
  const insights: Insight[] = [];
  const issuesOf = (...codes: IssueCode[]) => story.issues.filter((i) => codes.includes(i.code));

  /** An insight with nothing to trace it to is left out. */
  const add = (insight: Omit<Insight, 'covers'> & { covers?: IssueCode[] }) => {
    if (insight.sources.length === 0) return;
    insights.push({ covers: [], ...insight, sources: uniqueRefs(insight.sources) });
  };

  const reported = rows.filter((r) => r.source !== null);
  const yoy = reported.filter((r) => r.yearOverYear !== null);
  if (yoy.length) {
    const up = yoy.filter((r) => r.yearOverYear!.change > 0).length;
    const down = yoy.filter((r) => r.yearOverYear!.change < 0).length;
    const margins = reported.filter((r) => r.profitMargin !== null);
    const values = margins.map((r) => r.profitMargin!);
    add({
      kind: 'trend',
      title: 'Revenue and profitability',
      text:
        `Across ${yoy.length} one-year comparisons, revenue rose ${up} times and fell ${down} times.` +
        (values.length
          ? ` Profit margin ranged from ${formatPercent(Math.min(...values))} to ${formatPercent(Math.max(...values))}.`
          : ''),
      basis: 'calculated',
      severity: 'info',
      sources: reported.map((r) => r.source!),
    });
  }

  const losses = reported.filter((r) => r.result === 'loss');
  if (losses.length) {
    add({
      kind: 'losses',
      title: `Loss reported in ${losses.length} ${losses.length === 1 ? 'year' : 'years'}`,
      text: `${joinList(losses.map((r) => `${r.financialYear.label}: ${formatINR(-r.profit!.rupees!)}`))}.`,
      basis: 'filed',
      severity: 'warning',
      sources: losses.map((r) => r.source!),
    });
  }

  const swings = story.revenueComparisons.filter((c) => c.unusual);
  if (swings.length) {
    const list = swings.map(
      (c) =>
        `${c.label}: ${formatINR(c.fromRupees)} to ${formatINR(c.toRupees)} (${describeChange(c.change!)})`,
    );
    add({
      kind: 'revenue-swings',
      title: 'Unusually large revenue changes',
      text: `${list.join('; ')}. These may be real or filing mistakes; check the original accounts.`,
      basis: 'calculated',
      severity: 'warning',
      sources: swings.flatMap((c) => c.records),
      covers: ['revenue-change'],
    });
  }

  const moves = filings.filter((f) => f.form === 'Director joined' || f.form === 'Director left');
  if (moves.length) {
    const left = ofForm(moves, 'Director left').map((f) => f.name ?? 'name unreadable');
    const joined = ofForm(moves, 'Director joined').map((f) => f.name ?? 'name unreadable');
    add({
      kind: 'management',
      title: 'Change of directors',
      text: [
        left.length ? `Left: ${joinList(left)}.` : '',
        joined.length ? `Joined: ${joinList(joined)}.` : '',
      ].join(' ').trim(),
      basis: 'filed',
      severity: 'info',
      sources: moves.map(toRef),
    });
  }

  const allotments = ofForm(filings, 'Share allotment');
  const raised = allotments.flatMap((f) => (f.raised.rupees === null ? [] : [f.raised.rupees]));
  if (raised.length) {
    add({
      kind: 'capital',
      title: 'Capital raised through shares',
      text: `${formatINR(raised.reduce((a, b) => a + b, 0))} raised in ${raised.length} share ${raised.length === 1 ? 'allotment' : 'allotments'} on file.`,
      basis: 'calculated',
      severity: 'info',
      sources: allotments.map(toRef),
    });
  }

  const loans = filings.filter((f) => f.form === 'Loan registered' || f.form === 'Loan repaid');
  if (loans.length) {
    const problems = issuesOf('repayment-before-registration', 'repayment-without-registration');
    const events = ofForm(loans, 'Loan registered')
      .concat(ofForm(loans, 'Loan repaid'))
      .map(
        (f) =>
          `${f.form.toLowerCase()}: ${f.amount.rupees === null ? 'unreadable amount' : formatINR(f.amount.rupees)} (${f.lender ?? 'lender unreadable'})`,
      );
    add({
      kind: 'borrowing',
      title: problems.length ? 'Loan records need checking' : 'Borrowing on file',
      text: problems.length ? problems.map((p) => p.explanation).join(' ') : `${joinList(events)}.`,
      basis: problems.length ? 'calculated' : 'filed',
      severity: problems.length ? 'warning' : 'info',
      sources: loans.map(toRef),
      covers: problems.map((p) => p.code),
    });
  }

  const gaps = issuesOf('missing-financial-year');
  if (gaps.length) {
    // A missing filing has no ID, so cite the filings of that type either side of the gaps.
    const nearby: RecordRef[] = [];
    for (const form of ['Accounts', 'Annual return'] as const) {
      const have = ofForm(filings, form).filter((f) => f.financialYear !== null);
      for (const f of have) {
        const y = f.financialYear!.startYear;
        const all = rows.map((r) => r.financialYear.startYear);
        const gapBeside = [y - 1, y + 1].some(
          (n) => all.includes(n) && !have.some((h) => h.financialYear!.startYear === n),
        );
        if (gapBeside) nearby.push(toRef(f));
      }
    }
    add({
      kind: 'gaps',
      title: 'Gaps in the filing history',
      text: gaps.map((g) => g.explanation).join(' '),
      basis: 'calculated',
      severity: 'warning',
      sources: nearby,
      covers: ['missing-financial-year'],
    });
  }

  const summarise = (
    kind: Insight['kind'],
    title: string,
    severity: Severity,
    issues: Issue[],
  ) =>
    add({
      kind,
      title,
      text: issues.map((i) => i.explanation).join(' '),
      basis: 'calculated',
      severity,
      sources: issues.flatMap((i) => i.records),
      covers: [...new Set(issues.map((i) => i.code))],
    });

  // Already dealt with safely by Phase 1, so informational only.
  const handled: IssueCode[] = ['duplicate-record', 'inconsistent-date-format', 'revised-statement'];
  // A matching duplicate ID is explained by the duplicate-record issue.
  const repeatedId = issuesOf('duplicate-id').filter((i) => i.severity !== 'error');

  const taken = new Set(insights.flatMap((i) => i.covers));
  const open = story.issues.filter(
    (i) => !taken.has(i.code) && !handled.includes(i.code) && !repeatedId.includes(i),
  );
  if (open.length) {
    summarise(
      'open-points',
      'Points still to be confirmed',
      open.some((i) => i.severity === 'error') ? 'error' : 'warning',
      open,
    );
  }
  const dealt = issuesOf(...handled);
  if (dealt.length) summarise('record-handling', 'How repeated and revised records were treated', 'info', dealt);

  return insights;
}

/** Turns filings into short statements. Every sentence is built from the data. */
import type { Basis, FinancialSummaryRow, Statement, StoryStage, StageKey } from '../types/business';
import type { CompanyStory } from '../types/company';
import type { Filing } from '../types/filings';
import type { RecordRef } from '../types/issues';
import { formatDate } from '../utils/dates';
import { formatINR } from '../utils/money';
import { toRef } from '../utils/refs';
import { describeResult, formatPercent, joinList, uniqueRefs } from '../utils/text';
import { distinctFilings, ofForm } from './distinctFilings';
import { directorsOnRecord } from './directors';

const say = (basis: Basis, sources: RecordRef[], text: string): Statement => ({
  text,
  basis,
  sources: uniqueRefs(sources),
});

/** Filing dates are when something was filed, so the wording says "filed". */
const filedOn = (f: Filing) =>
  f.filed.iso ? `A filing dated ${formatDate(f.filed.iso)}` : 'An undated filing';

const money = (rupees: number | null) =>
  rupees === null ? 'an amount that cannot be read' : formatINR(rupees);

type Reported = FinancialSummaryRow & { source: RecordRef };

function beginnings(filings: Filing[], name: string): Statement[] {
  return ofForm(filings, 'Incorporation').map((f) =>
    say(
      'filed',
      [toRef(f)],
      `${filedOn(f)} records the incorporation of ${name}, with capital of ${money(f.capital.rupees)} and directors ${joinList(f.directors) || 'not readable'}.`,
    ),
  );
}

function capital(filings: Filing[]): Statement[] {
  const allotments = ofForm(filings, 'Share allotment').map((f) =>
    say(
      'filed',
      [toRef(f)],
      `${filedOn(f)} records an allotment of ${f.shares?.toLocaleString('en-IN') ?? 'an unreadable number of'} shares, raising ${money(f.raised.rupees)}.`,
    ),
  );
  const returns = ofForm(filings, 'Annual return').filter(
    (f) => f.shareholders !== null && f.financialYear !== null,
  );
  if (returns.length === 0) return allotments;
  const counts = returns.map((f) => `${f.shareholders} for ${f.financialYear!.label}`);
  return [
    ...allotments,
    say('filed', returns.map(toRef), `Annual returns report the number of shareholders as ${joinList(counts)}.`),
  ];
}

function financials(rows: FinancialSummaryRow[]): Statement[] {
  const reported = rows.filter(
    (r): r is Reported => r.source !== null && typeof r.revenue?.rupees === 'number',
  );
  const first = reported[0];
  if (!first) return [];
  const out = [
    say(
      'filed',
      [first.source],
      `The first accounts in the file, for ${first.financialYear.label}, show revenue of ${money(first.revenue!.rupees)}.`,
    ),
  ];
  const highest = reported.reduce((a, b) => (b.revenue!.rupees! > a.revenue!.rupees! ? b : a));
  out.push(
    say(
      'calculated',
      reported.map((r) => r.source),
      `The highest revenue reported is ${money(highest.revenue!.rupees)}, for ${highest.financialYear.label}.`,
    ),
  );
  const losses = reported.filter((r) => r.result === 'loss');
  if (losses.length) {
    out.push(
      say(
        'filed',
        losses.map((r) => r.source),
        `Losses are reported for ${joinList(losses.map((r) => `${r.financialYear.label} (${money(-r.profit!.rupees!)})`))}.`,
      ),
    );
  }
  for (const row of reported.filter((r) => r.revised && r.otherSources.length)) {
    out.push(
      say(
        'inferred',
        [row.source, ...row.otherSources],
        `For ${row.financialYear.label}, the figures come from the filing marked "Revised". It is taken to replace the earlier statement for the same year, which is kept.`,
      ),
    );
  }
  return out;
}

function management(filings: Filing[]): Statement[] {
  const changes = filings.filter(
    (f) => f.form === 'Director joined' || f.form === 'Director left',
  );
  if (changes.length === 0) return [];
  const out = ofForm(changes, 'Director left')
    .concat(ofForm(changes, 'Director joined'))
    .map((f) =>
      say(
        'filed',
        [toRef(f)],
        `${filedOn(f)} records that ${f.name ?? 'a director whose name cannot be read'} ${f.form === 'Director left' ? 'left' : 'joined'} as a director.`,
      ),
    );
  const board = directorsOnRecord(filings);
  if (board.names.length) {
    out.push(
      say(
        'inferred',
        board.sources,
        `Applying these changes to the initial directors gives ${joinList(board.names)} as the directors on record. The file may not include every change.`,
      ),
    );
  }
  return out;
}

function borrowing(filings: Filing[], story: CompanyStory): Statement[] {
  const loans = filings.filter((f) => f.form === 'Loan registered' || f.form === 'Loan repaid');
  const out = ofForm(loans, 'Loan registered')
    .concat(ofForm(loans, 'Loan repaid'))
    .map((f) =>
      say(
        'filed',
        [toRef(f)],
        `${filedOn(f)} records a loan of ${money(f.amount.rupees)} from ${f.lender ?? 'an unreadable lender'} as ${f.form === 'Loan repaid' ? 'repaid' : 'registered'}.`,
      ),
    );
  for (const issue of story.issues) {
    if (issue.code.startsWith('repayment-')) {
      out.push(say('calculated', issue.records, issue.explanation));
    }
  }
  return out;
}

function recent(rows: FinancialSummaryRow[]): Statement[] {
  const row = rows.filter((r): r is Reported => r.source !== null).at(-1);
  if (!row) return [];
  const { revenue, profit, profitMargin, yearOverYear } = row;
  const result = typeof profit?.rupees === 'number' ? describeResult(profit.rupees) : 'an unreadable result';
  const margin = profitMargin === null ? '' : ` (a margin of ${formatPercent(profitMargin)})`;
  const out = [
    say(
      'filed',
      [row.source],
      `The latest accounts in the file, for ${row.financialYear.label}, show revenue of ${money(revenue?.rupees ?? null)} and ${result}${margin}.`,
    ),
  ];
  if (yearOverYear?.unusual) {
    out.push(
      say(
        'calculated',
        yearOverYear.sources,
        `The change in revenue from ${yearOverYear.from.label} is unusually large. Check it against the original accounts before relying on it.`,
      ),
    );
  }
  return out;
}

export function buildJourney(story: CompanyStory, rows: FinancialSummaryRow[]): StoryStage[] {
  const filings = distinctFilings(story);
  const stages: [StageKey, string, Statement[]][] = [
    ['beginnings', 'Incorporation and beginnings', beginnings(filings, story.company ?? 'the company')],
    ['capital', 'Capital and ownership', capital(filings)],
    ['financials', 'Financial development', financials(rows)],
    ['management', 'Management changes', management(filings)],
    ['borrowing', 'Borrowing and repayment', borrowing(filings, story)],
    ['recent', 'Recent financial position', recent(rows)],
  ];
  return stages
    .filter(([, , statements]) => statements.length > 0)
    .map(([key, title, statements]) => ({ key, title, statements }));
}

import type { CompanyStory } from './company';
import type { FinancialYear, Money } from './filings';
import type { IssueCode, RecordRef, Severity } from './issues';

/** A reference plus the untouched source record, for tracing. */
export interface Source extends RecordRef {
  raw: unknown;
}

export interface Flag {
  code: IssueCode;
  severity: Severity;
  explanation: string;
}

export interface GrowthFigure {
  from: FinancialYear;
  /** 0.5 means +50%. */
  change: number;
  unusual: boolean;
  sources: RecordRef[];
}

export interface FinancialSummaryRow {
  financialYear: FinancialYear;
  status: 'reported' | 'conflict' | 'missing';
  /** True when `source` is a revised filing. */
  revised: boolean;
  /** The statement the figures come from. */
  source: RecordRef | null;
  /** Original or conflicting statements that were not used. */
  otherSources: RecordRef[];
  revenue: Money | null;
  profit: Money | null;
  result: 'profit' | 'loss' | 'break-even' | null;
  /** profit / revenue. Null if either is unknown or revenue is not above zero. */
  profitMargin: number | null;
  /** Only when the immediately preceding year also has a usable figure. */
  yearOverYear: GrowthFigure | null;
  /** Change since an earlier year, across a gap. Not a one-year growth rate. */
  acrossGap: (GrowthFigure & { skippedYears: string[] }) | null;
  /** Why there is no year-over-year figure. */
  growthNote: string | null;
  flags: Flag[];
}

export type EventCategory =
  | 'incorporation'
  | 'capital'
  | 'borrowing'
  | 'management'
  | 'accounts'
  | 'annual-return'
  | 'other';

export interface TimelineEvent {
  /** The filing date (YYYY-MM-DD), not necessarily when the thing happened. */
  date: string | null;
  /** The date exactly as written in each source record. */
  originalDates: unknown[];
  category: EventCategory;
  title: string;
  detail: string;
  /** More than one when duplicate records describe the same event. */
  sources: Source[];
  flags: Flag[];
}

/**
 * filed: read directly from a filing. calculated: worked out from filed figures.
 * inferred: a connection the filings do not state.
 */
export type Basis = 'filed' | 'calculated' | 'inferred';

export interface Statement {
  text: string;
  basis: Basis;
  sources: RecordRef[];
}

export type StageKey =
  | 'beginnings'
  | 'capital'
  | 'financials'
  | 'management'
  | 'borrowing'
  | 'recent';

export interface StoryStage {
  key: StageKey;
  title: string;
  statements: Statement[];
}

export type InsightKind =
  | 'trend'
  | 'losses'
  | 'revenue-swings'
  | 'management'
  | 'capital'
  | 'borrowing'
  | 'gaps'
  | 'open-points'
  | 'record-handling';

export interface Insight {
  kind: InsightKind;
  title: string;
  text: string;
  basis: Basis;
  severity: Severity;
  sources: RecordRef[];
  /** Phase 1 issues this insight covers, so no warning is shown twice. */
  covers: IssueCode[];
}

export interface BusinessStory extends CompanyStory {
  financialSummary: FinancialSummaryRow[];
  timeline: TimelineEvent[];
  journey: StoryStage[];
  insights: Insight[];
}

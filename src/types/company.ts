import type { AccountsFiling, Filing, FinancialYear } from './filings';
import type { Issue, RecordRef } from './issues';

export interface DuplicateGroup {
  kind: 'same-id' | 'same-content';
  /** In source order. All of them stay in `filings`. */
  filings: Filing[];
}

export interface FinancialYearReport {
  financialYear: FinancialYear;
  /** 'conflict' means several different statements and no safe way to choose. */
  status: 'single' | 'revised' | 'conflict';
  /** The statement to report from. Null only when status is 'conflict'. */
  preferred: AccountsFiling | null;
  /** Every other distinct statement for the year, still available. */
  others: AccountsFiling[];
  /** Repeat copies of a statement. */
  duplicates: AccountsFiling[];
  /** True when the link between original and revision was worked out, not stated. */
  revisionInferred: boolean;
}

export interface RevenueComparison {
  from: FinancialYear;
  to: FinancialYear;
  fromRupees: number;
  toRupees: number;
  /** 0.5 means +50%. Null when the earlier revenue is zero or negative. */
  change: number | null;
  /** Financial years between the two that have no usable figure. */
  skippedYears: string[];
  label: string;
  unusual: boolean;
  /** The earlier and later statements compared. */
  records: RecordRef[];
  /** Both figures as reported, e.g. "6.38 crores". */
  reported: [string, string];
}

export interface CompanyStory {
  company: string | null;
  sourceNote: string | null;
  filings: Filing[];
  duplicateGroups: DuplicateGroup[];
  financialYears: FinancialYearReport[];
  revenueComparisons: RevenueComparison[];
  issues: Issue[];
}

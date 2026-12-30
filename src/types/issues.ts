export type Severity = 'error' | 'warning' | 'info';

export type IssueCode =
  | 'invalid-file'
  | 'invalid-record'
  | 'missing-value'
  | 'invalid-value'
  | 'unknown-form'
  | 'ambiguous-date'
  | 'inconsistent-date-format'
  | 'sub-rupee-rounding'
  | 'uncommon-unit'
  | 'duplicate-id'
  | 'duplicate-record'
  | 'revised-statement'
  | 'revision-conflict'
  | 'unrecognised-note'
  | 'repayment-before-registration'
  | 'repayment-without-registration'
  | 'revenue-change'
  | 'missing-financial-year';

/** Points at one record. `sourceIndex` is needed because IDs can repeat. */
export interface RecordRef {
  id: string | null;
  sourceIndex: number;
}

export interface Issue {
  code: IssueCode;
  severity: Severity;
  title: string;
  /** Plain-language text for a business owner. */
  explanation: string;
  records: RecordRef[];
}

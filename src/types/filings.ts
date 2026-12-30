export type ReportedUnit = 'rupees' | 'lakhs' | 'crores';

export type DateFormat = 'YYYY-MM-DD' | 'DD/MM/YYYY';

export interface FiledDate {
  /** Exactly what the source file says. */
  original: unknown;
  /** YYYY-MM-DD, or null if the value could not be read safely. */
  iso: string | null;
  format: DateFormat | null;
}

export interface FinancialYear {
  /** As written, for example "2016-17". */
  label: string;
  /** 2016 for "2016-17". */
  startYear: number;
}

export interface Money {
  /** Exactly what the source file says. */
  originalAmount: unknown;
  originalUnit: unknown;
  /** Whole rupees, or null if the amount or unit is unusable. */
  rupees: number | null;
}

interface BaseFiling {
  /** Position in the source `filings` array. Unique even when IDs are not. */
  sourceIndex: number;
  id: string | null;
  filed: FiledDate;
  financialYear: FinancialYear | null;
  /** The untouched (frozen) source record. */
  raw: unknown;
}

export interface IncorporationFiling extends BaseFiling {
  form: 'Incorporation';
  directors: string[];
  capital: Money;
}

export interface AccountsFiling extends BaseFiling {
  form: 'Accounts';
  revenue: Money;
  profit: Money;
  note: string | null;
}

export interface AnnualReturnFiling extends BaseFiling {
  form: 'Annual return';
  shareholders: number | null;
}

export interface ShareAllotmentFiling extends BaseFiling {
  form: 'Share allotment';
  shares: number | null;
  raised: Money;
}

export interface LoanFiling extends BaseFiling {
  form: 'Loan registered' | 'Loan repaid';
  lender: string | null;
  amount: Money;
}

export interface DirectorChangeFiling extends BaseFiling {
  form: 'Director joined' | 'Director left';
  name: string | null;
}

/** A record whose form is missing or not recognised. Kept, never dropped. */
export interface UnknownFiling extends BaseFiling {
  form: 'Unknown';
}

export type Filing =
  | IncorporationFiling
  | AccountsFiling
  | AnnualReturnFiling
  | ShareAllotmentFiling
  | LoanFiling
  | DirectorChangeFiling
  | UnknownFiling;

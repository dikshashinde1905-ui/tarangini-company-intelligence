import type { Filing } from '../types/filings';
import type { Issue } from '../types/issues';
import { isObject, parseFiling } from './parseFiling';

export interface ParsedDataset {
  company: string | null;
  sourceNote: string | null;
  filings: Filing[];
  issues: Issue[];
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

const fileIssue = (explanation: string): Issue => ({
  code: 'invalid-file',
  severity: 'error',
  title: 'The filings file could not be used',
  explanation,
  records: [],
});

/** Parses the file text. Never throws on bad input. */
export function parseDataset(text: string): ParsedDataset {
  const empty: ParsedDataset = { company: null, sourceNote: null, filings: [], issues: [] };

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ...empty, issues: [fileIssue('The file is not valid JSON.')] };
  }
  if (!isObject(data) || !Array.isArray(data.filings)) {
    return { ...empty, issues: [fileIssue('The file has no list of filings.')] };
  }

  deepFreeze(data);
  const parsed = (data.filings as unknown[]).map(parseFiling);
  const company = typeof data.company === 'string' && data.company.trim() ? data.company : null;
  const issues = parsed.flatMap((p) => p.issues);
  if (company === null) {
    issues.push({
      code: 'missing-value',
      severity: 'error',
      title: 'Missing company name',
      explanation: 'The file does not name the company.',
      records: [],
    });
  }

  return {
    company,
    sourceNote: typeof data.note === 'string' ? data.note : null,
    filings: parsed.map((p) => p.filing),
    issues,
  };
}

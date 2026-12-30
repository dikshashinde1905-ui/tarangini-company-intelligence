import type { DuplicateGroup } from '../types/company';
import type { Filing } from '../types/filings';
import type { Issue } from '../types/issues';
import { nameOf, toRef } from '../utils/refs';

/** What a filing says, after normalising dates and money, ignoring its ID. */
function fingerprint(filing: Filing): string {
  const { sourceIndex, id, raw, filed, ...rest } = filing;
  const values = JSON.stringify(rest, (key, value: unknown) => {
    // Compare rupees, not how the amount was written.
    if (key === 'originalAmount' || key === 'originalUnit') return undefined;
    return value;
  });
  return `${filed.iso}|${values}`;
}

/** Records with unreadable values are never treated as identical. */
function isComparable(filing: Filing): boolean {
  if (filing.form === 'Unknown' || filing.filed.iso === null) return false;
  const needsYear = filing.form === 'Accounts' || filing.form === 'Annual return';
  if (needsYear && filing.financialYear === null) return false;
  return !Object.entries(filing).some(([key, v]) => {
    // These two are allowed to be null on a perfectly good record.
    if (key === 'financialYear' || key === 'note') return false;
    if (v === null) return true;
    if (Array.isArray(v)) return v.length === 0;
    return typeof v === 'object' && 'rupees' in v && v.rupees === null;
  });
}

function groupBy(filings: Filing[], key: (f: Filing) => string | null): Filing[][] {
  const groups = new Map<string, Filing[]>();
  for (const filing of filings) {
    const k = key(filing);
    if (k === null) continue;
    groups.set(k, [...(groups.get(k) ?? []), filing]);
  }
  return [...groups.values()].filter((g) => g.length > 1);
}

export function findDuplicates(filings: Filing[]): {
  groups: DuplicateGroup[];
  /** sourceIndex of every repeat copy after the first. */
  repeats: Set<number>;
  issues: Issue[];
} {
  const sameId = groupBy(filings, (f) => f.id);
  const sameContent = groupBy(filings, (f) => (isComparable(f) ? fingerprint(f) : null));

  const idIssues: Issue[] = sameId.map((group) => {
    const identical = new Set(group.map(fingerprint)).size === 1;
    return {
      code: 'duplicate-id',
      severity: identical ? 'warning' : 'error',
      title: 'The same filing ID is used more than once',
      explanation: `ID ${group[0]!.id} appears ${group.length} times. ${
        identical
          ? 'The details match.'
          : 'The details differ, so please check which record is right.'
      }`,
      records: group.map(toRef),
    };
  });

  const contentIssues: Issue[] = sameContent.map((group) => {
    const dates = [...new Set(group.map((f) => String(f.filed.original)))];
    const dateText =
      dates.length > 1
        ? ` The dates look different in the file (${dates.map((d) => `"${d}"`).join(' and ')}) but are the same day written in two formats.`
        : '';
    return {
      code: 'duplicate-record',
      severity: 'warning',
      title: 'A filing appears to be recorded twice',
      explanation: `${
        new Set(group.map(nameOf)).size === 1
          ? `The ${group.length} records with ID ${nameOf(group[0]!)}`
          : group.map(nameOf).join(' and ')
      } hold the same information.${dateText} All copies are kept; the figures are counted once.`,
      records: group.map(toRef),
    };
  });

  return {
    groups: [
      ...sameId.map((g): DuplicateGroup => ({ kind: 'same-id', filings: g })),
      ...sameContent.map((g): DuplicateGroup => ({ kind: 'same-content', filings: g })),
    ],
    repeats: new Set(sameContent.flatMap((g) => g.slice(1).map((f) => f.sourceIndex))),
    issues: [...idIssues, ...contentIssues],
  };
}

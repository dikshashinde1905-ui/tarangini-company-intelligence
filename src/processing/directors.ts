import type { Filing } from '../types/filings';
import type { RecordRef } from '../types/issues';
import { toRef } from '../utils/refs';

/**
 * Initial directors with later changes applied in filing order.
 * `filings` must already be sorted by date.
 */
export function directorsOnRecord(filings: Filing[]): { names: string[]; sources: RecordRef[] } {
  const names = new Set<string>();
  const sources: RecordRef[] = [];
  // Without the incorporation filing the starting list is unknown.
  if (!filings.some((f) => f.form === 'Incorporation')) return { names: [], sources };

  for (const f of filings) {
    if (f.form === 'Incorporation') f.directors.forEach((d) => names.add(d));
    else if (f.form === 'Director joined' && f.name) names.add(f.name);
    else if (f.form === 'Director left' && f.name) names.delete(f.name);
    else continue;
    sources.push(toRef(f));
  }
  return { names: [...names], sources };
}

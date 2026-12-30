import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SOURCE_PATH = join(import.meta.dirname, '../src/data/filings.json');
export const sourceText = readFileSync(SOURCE_PATH, 'utf8');

export interface SourceData {
  note: string;
  company: string;
  filings: Record<string, unknown>[];
}

/** A fresh in-memory copy of the real data, for "what if" variations. */
export function variant(change: (data: SourceData) => void): string {
  const data = JSON.parse(sourceText) as SourceData;
  change(data);
  return JSON.stringify(data);
}

/** The first copy of a record with this ID. */
export function record(data: SourceData, id: string) {
  const found = data.filings.find((f) => f.id === id);
  if (!found) throw new Error(`No record ${id} in the source data`);
  return found;
}

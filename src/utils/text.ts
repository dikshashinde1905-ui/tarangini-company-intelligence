import type { RecordRef } from '../types/issues';
import { formatINR } from './money';

/** ["a", "b", "c"] -> "a, b and c" */
export function joinList(items: string[]): string {
  if (items.length < 2) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}

export const formatPercent = (ratio: number): string => `${(ratio * 100).toFixed(1)}%`;

/** 0.5 -> "+50.0%". Rises of 3 times or more read better as a multiple. */
export function describeChange(change: number): string {
  if (change >= 2) return `${(change + 1).toFixed(1)} times the earlier figure`;
  return `${change > 0 ? '+' : ''}${formatPercent(change)}`;
}

export function describeResult(rupees: number): string {
  if (rupees === 0) return 'neither a profit nor a loss';
  return rupees > 0 ? `a profit of ${formatINR(rupees)}` : `a loss of ${formatINR(-rupees)}`;
}

export function uniqueRefs(refs: RecordRef[]): RecordRef[] {
  return [...new Map(refs.map((r) => [r.sourceIndex, r])).values()];
}

import type { Filing } from '../types/filings';
import type { RecordRef } from '../types/issues';

export const toRef = ({ id, sourceIndex }: Filing): RecordRef => ({ id, sourceIndex });

export const nameOf = (filing: Filing): string =>
  filing.id ?? `record number ${filing.sourceIndex + 1}`;

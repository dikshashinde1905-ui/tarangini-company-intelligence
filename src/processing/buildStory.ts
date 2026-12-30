import type { CompanyStory } from '../types/company';
import { checkDateFormats, checkLoans, checkMissingYears, checkRevenue, checkUncommonUnits } from '../validation/checks';
import { parseDataset } from '../validation/parseDataset';
import { findDuplicates } from './duplicates';
import { buildFinancialYears, compareRevenue } from './financials';

/** The whole pipeline: parse, find duplicates, pick statements, run checks. */
export function buildStory(text: string): CompanyStory {
  const { company, sourceNote, filings, issues } = parseDataset(text);
  const duplicates = findDuplicates(filings);
  const financials = buildFinancialYears(filings, duplicates.repeats);
  const revenueComparisons = compareRevenue(financials.financialYears);
  const distinct = filings.filter((f) => !duplicates.repeats.has(f.sourceIndex));

  return {
    company,
    sourceNote,
    filings,
    duplicateGroups: duplicates.groups,
    financialYears: financials.financialYears,
    revenueComparisons,
    issues: [
      ...issues,
      ...checkDateFormats(filings),
      ...checkUncommonUnits(distinct),
      ...duplicates.issues,
      ...financials.issues,
      ...checkLoans(distinct),
      ...checkMissingYears(filings),
      ...checkRevenue(revenueComparisons),
    ],
  };
}

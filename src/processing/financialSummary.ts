import type { FinancialSummaryRow, Flag, GrowthFigure } from '../types/business';
import type { CompanyStory } from '../types/company';
import type { RecordRef } from '../types/issues';
import { financialYearLabel } from '../utils/dates';
import { toRef } from '../utils/refs';

function flagsFor(story: CompanyStory, ref: RecordRef | null): Flag[] {
  if (!ref) return [];
  return story.issues
    .filter((i) => i.records.some((r) => r.sourceIndex === ref.sourceIndex))
    .map(({ code, severity, explanation }) => ({ code, severity, explanation }));
}

/** One row per year from the first to the last year seen in any filing. */
export function buildFinancialSummary(story: CompanyStory): FinancialSummaryRow[] {
  const years = story.filings.flatMap((f) => (f.financialYear ? [f.financialYear.startYear] : []));
  if (years.length === 0) return [];
  const first = Math.min(...years);
  const last = Math.max(...years);

  return Array.from({ length: last - first + 1 }, (_, i): FinancialSummaryRow => {
    const startYear = first + i;
    const financialYear = { startYear, label: financialYearLabel(startYear) };
    const report = story.financialYears.find((y) => y.financialYear.startYear === startYear);
    const statement = report?.preferred ?? null;
    const source = statement ? toRef(statement) : null;
    const revenue = statement?.revenue ?? null;
    const profit = statement?.profit ?? null;
    const sales = revenue?.rupees ?? null;
    const earned = profit?.rupees ?? null;

    const comparison = story.revenueComparisons.find((c) => c.to.startYear === startYear);
    let yearOverYear: GrowthFigure | null = null;
    let acrossGap: FinancialSummaryRow['acrossGap'] = null;
    if (comparison && comparison.change !== null) {
      const figure = {
        from: comparison.from,
        change: comparison.change,
        unusual: comparison.unusual,
        sources: comparison.records,
      };
      if (comparison.skippedYears.length === 0) yearOverYear = figure;
      else acrossGap = { ...figure, skippedYears: comparison.skippedYears };
    }

    const status = !report ? 'missing' : statement ? 'reported' : 'conflict';

    let growthNote: string | null = null;
    if (!yearOverYear) {
      if (status === 'missing') growthNote = 'No accounts for this year are in the file.';
      else if (status === 'conflict') growthNote = 'The statements for this year conflict.';
      else if (sales === null) growthNote = 'Revenue for this year cannot be read.';
      else if (acrossGap) growthNote = `No usable figure for ${acrossGap.skippedYears.join(', ')}.`;
      else if (comparison) growthNote = 'Earlier revenue is zero or negative.';
      else growthNote = 'No earlier figure to compare with.';
    }

    return {
      financialYear,
      status,
      revised: status === 'reported' && report!.status === 'revised',
      source,
      otherSources: report?.others.map(toRef) ?? [],
      revenue,
      profit,
      result: earned === null ? null : earned > 0 ? 'profit' : earned < 0 ? 'loss' : 'break-even',
      profitMargin: sales !== null && earned !== null && sales > 0 ? earned / sales : null,
      yearOverYear,
      acrossGap,
      growthNote,
      flags: flagsFor(story, source),
    };
  });
}

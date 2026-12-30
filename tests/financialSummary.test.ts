import { describe, expect, it } from 'vitest';
import { buildBusinessStory } from '../src/processing/buildBusinessStory';
import { record, sourceText, variant } from './helpers';

const rowsOf = (text: string) => buildBusinessStory(text).financialSummary;
const row = (year: string, text = sourceText) =>
  rowsOf(text).find((r) => r.financialYear.label === year)!;

describe('financial summary', () => {
  it('has one row per year, including the missing one', () => {
    expect(rowsOf(sourceText).map((r) => [r.financialYear.label, r.status])).toEqual([
      ['2016-17', 'reported'], ['2017-18', 'reported'], ['2018-19', 'reported'],
      ['2019-20', 'reported'], ['2020-21', 'missing'], ['2021-22', 'reported'],
      ['2022-23', 'reported'], ['2023-24', 'reported'], ['2024-25', 'reported'],
    ]);
  });

  it.each([
    ['2016-17', -310_000 / 1_840_000, 'loss'],
    ['2017-18', 410_000 / 9_640_000, 'profit'],
    ['2019-20', -2_260_000 / 19_830_000, 'loss'],
    ['2021-22', 2_980_000 / 41_290_000, 'profit'],
    ['2022-23', 5_400_000 / 63_800_000, 'profit'],
    ['2024-25', 10_230_000 / 112_460_000, 'profit'],
  ])('calculates the margin for %s', (year, margin, result) => {
    expect(row(year).profitMargin).toBeCloseTo(margin, 10);
    expect(row(year).result).toBe(result);
  });

  it('keeps the reported amount and unit beside the rupees', () => {
    expect(row('2022-23').revenue).toEqual({ originalAmount: 6.38, originalUnit: 'crores', rupees: 63_800_000 });
  });

  it('calculates growth from rupees even when units differ', () => {
    expect(row('2023-24').yearOverYear?.change).toBeCloseTo(891_000 / 63_800_000 - 1, 10);
    expect(row('2023-24').yearOverYear?.unusual).toBe(true);
  });

  it('gives no one-year growth across the gap, or for the first year', () => {
    const after = row('2021-22');
    expect(after.yearOverYear).toBeNull();
    expect(after.acrossGap?.skippedYears).toEqual(['2020-21']);
    expect(after.acrossGap?.change).toBeCloseTo(41_290_000 / 19_830_000 - 1, 10);
    expect(row('2016-17').yearOverYear).toBeNull();
    expect(row('2020-21')).toMatchObject({ revenue: null, profit: null, profitMargin: null, source: null });
  });

  it('uses the revised filing and keeps the original', () => {
    const revised = row('2021-22');
    expect(revised.revised).toBe(true);
    expect(revised.source?.id).toBe('S1171');
    expect(revised.otherSources.map((r) => r.id)).toEqual(['S1166']);
    expect(revised.revenue?.rupees).toBe(41_290_000);
  });

  it('calculates nothing from a conflicted year', () => {
    const text = variant((d) => delete record(d, 'S1171').note);
    expect(row('2021-22', text)).toMatchObject({
      status: 'conflict', revenue: null, profit: null, profitMargin: null, yearOverYear: null, acrossGap: null,
    });
    const next = row('2022-23', text);
    expect(next.yearOverYear).toBeNull();
    expect(next.acrossGap?.skippedYears).toEqual(['2020-21', '2021-22']);
    expect(buildBusinessStory(text).revenueComparisons.find((c) => c.to.label === '2022-23')?.label)
      .toContain('unusable');
  });

  it('leaves the margin empty when revenue is zero or missing', () => {
    expect(row('2017-18', variant((d) => (record(d, 'S1042').revenue = 0))).profitMargin).toBeNull();
    expect(row('2017-18', variant((d) => delete record(d, 'S1042').revenue)).profitMargin).toBeNull();
  });
});

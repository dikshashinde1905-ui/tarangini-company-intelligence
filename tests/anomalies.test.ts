import { describe, expect, it } from 'vitest';
import { buildStory } from '../src/processing/buildStory';
import type { IssueCode } from '../src/types/issues';
import { record, sourceText, variant } from './helpers';

const story = buildStory(sourceText);
const issues = (code: IssueCode, from = story) => from.issues.filter((i) => i.code === code);

describe('loan dates', () => {
  it('flags the repayment without changing either date', () => {
    const [issue] = issues('repayment-before-registration');
    expect(issue?.records.map((r) => r.id)).toEqual(['S1190', 'S1102']);
    expect(issue?.explanation).toContain('cannot tell whether they are the same loan');
    const dates = ['S1190', 'S1102'].map((id) => story.filings.find((f) => f.id === id)?.filed.iso);
    expect(dates).toEqual(['2019-06-30', '2020-01-20']);
  });

  it('is detected from the data, not from IDs', () => {
    const fixed = buildStory(variant((d) => (record(d, 'S1190').filed = '2021-06-30')));
    expect(issues('repayment-before-registration', fixed)).toEqual([]);
  });

  it('reports a repayment with no registration', () => {
    const changed = buildStory(variant((d) => (record(d, 'S1190').lender = 'Another Bank')));
    expect(issues('repayment-without-registration', changed)).toHaveLength(1);
  });
});

describe('revenue changes', () => {
  it('compares each preferred year with the one before', () => {
    expect(story.revenueComparisons).toHaveLength(7);
    expect(story.revenueComparisons.filter((c) => c.unusual).map((c) => c.label)).toEqual([
      '2016-17 to 2017-18',
      '2022-23 to 2023-24',
      '2023-24 to 2024-25',
    ]);
  });

  it('points each warning at both filings and shows the reported units', () => {
    const fall = issues('revenue-change')[1]!;
    expect(fall.records.map((r) => r.id)).toEqual(['S1204', 'S1239']);
    expect(fall.explanation).toContain('6.38 crores');
    expect(fall.explanation).toContain('8.91 lakhs');
  });

  it('labels the comparison that spans a missing year', () => {
    const gap = story.revenueComparisons.filter((c) => c.skippedYears.length > 0);
    expect(gap).toHaveLength(1);
    expect(gap[0]?.skippedYears).toEqual(['2020-21']);
    expect(gap[0]?.label).toContain('2019-20 to 2021-22 (spans missing 2020-21');
  });

  it('uses the revised figure', () => {
    expect(story.revenueComparisons.find((c) => c.to.label === '2021-22')?.toRupees).toBe(41_290_000);
  });

  it.each([
    [288, false], // exactly 3 times 96
    [289, true],
    [48, false], // exactly half of 96
    [47, true],
  ])('applies the thresholds: 96 to %d lakh', (next, unusual) => {
    const changed = buildStory(
      variant((d) => {
        record(d, 'S1042').revenue = 96;
        for (const f of d.filings) if (f.id === 'S1081') f.revenue = next;
      }),
    );
    expect(changed.revenueComparisons.find((c) => c.to.label === '2018-19')?.unusual).toBe(unusual);
  });
});

describe('other checks', () => {
  it('lists missing years for each filing type', () => {
    const [accounts, returns] = issues('missing-financial-year');
    expect(accounts?.explanation).toContain('for 2020-21.');
    expect(returns?.explanation).toContain('2018-19, 2019-20, 2020-21, 2021-22, 2023-24, 2024-25');
  });

  it('flags the one date written differently', () => {
    expect(issues('inconsistent-date-format').map((i) => i.records[0]?.sourceIndex)).toEqual([6]);
  });

  it('flags units used only once, including rupees for 2016-17', () => {
    expect(issues('uncommon-unit').map((i) => i.records[0]?.id)).toEqual(['S1014', 'S1204']);
  });
});

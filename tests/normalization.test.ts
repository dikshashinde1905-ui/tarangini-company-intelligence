import { describe, expect, it } from 'vitest';
import { buildStory } from '../src/processing/buildStory';
import type { AccountsFiling } from '../src/types/filings';
import { isAmbiguousDate, parseDate, parseFinancialYear } from '../src/utils/dates';
import { formatINR, losesPrecision, toMoney } from '../src/utils/money';
import { sourceText } from './helpers';

const story = buildStory(sourceText);
const accounts = story.filings.filter((f): f is AccountsFiling => f.form === 'Accounts');
const byId = (id: string) => accounts.find((f) => f.id === id)!;

describe('dates', () => {
  it('normalises both S1081 formats to the same day and keeps the originals', () => {
    const dates = accounts.filter((f) => f.id === 'S1081').map((f) => f.filed);
    expect(dates.map((d) => d.original)).toEqual(['29/10/2019', '2019-10-29']);
    expect(dates.map((d) => d.iso)).toEqual(['2019-10-29', '2019-10-29']);
    expect(dates.map((d) => d.format)).toEqual(['DD/MM/YYYY', 'YYYY-MM-DD']);
  });

  it.each(['31/02/2019', '2019-13-01', '10-29-2019', 'October 2019', '', null, 20191029])(
    'rejects %s without guessing',
    (value) => {
      expect(parseDate(value)).toEqual({ original: value, iso: null, format: null });
    },
  );

  it('notices dates that could be read two ways', () => {
    expect(isAmbiguousDate(parseDate('03/04/2019'))).toBe(true);
    expect(isAmbiguousDate(parseDate('29/10/2019'))).toBe(false);
  });

  it('reads only consistent financial years', () => {
    expect(parseFinancialYear('2016-17')).toEqual({ label: '2016-17', startYear: 2016 });
    expect(parseFinancialYear('1999-00')?.startYear).toBe(1999);
    expect(parseFinancialYear('2016-18')).toBeNull();
    expect(parseFinancialYear(null)).toBeNull();
  });
});

describe('money', () => {
  it('keeps the 2016-17 values and unit exactly as supplied', () => {
    expect(byId('S1014').revenue).toEqual({ originalAmount: 1840000, originalUnit: 'rupees', rupees: 1840000 });
    expect(byId('S1014').profit).toEqual({ originalAmount: -310000, originalUnit: 'rupees', rupees: -310000 });
  });

  it.each([
    ['S1042', 96.4, 'lakhs', 9_640_000],
    ['S1204', 6.38, 'crores', 63_800_000],
    ['S1239', 8.91, 'lakhs', 891_000],
    ['S1266', 1124.6, 'lakhs', 112_460_000],
  ])('converts %s to whole rupees', (id, originalAmount, originalUnit, rupees) => {
    expect(byId(id).revenue).toEqual({ originalAmount, originalUnit, rupees });
  });

  it('returns null for unusable input', () => {
    expect(toMoney('12', 'lakhs').rupees).toBeNull();
    expect(toMoney(12, 'millions').rupees).toBeNull();
    expect(toMoney(undefined, 'rupees').rupees).toBeNull();
  });

  it('notices a lost fraction of a rupee but not floating point noise', () => {
    expect(losesPrecision(toMoney(10.5, 'rupees'))).toBe(true);
    expect(losesPrecision(toMoney(8.91, 'lakhs'))).toBe(false);
  });

  it('formats in the Indian style', () => {
    expect(formatINR(1_840_000)).toBe('₹18,40,000');
    expect(formatINR(-310_000)).toBe('-₹3,10,000');
  });
});

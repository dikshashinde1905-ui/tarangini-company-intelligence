import { describe, expect, it } from 'vitest';
import { buildBusinessStory } from '../src/processing/buildBusinessStory';
import { record, sourceText, variant } from './helpers';

const { timeline } = buildBusinessStory(sourceText);
const event = (id: string) => timeline.find((e) => e.sources.some((s) => s.id === id))!;

describe('timeline', () => {
  it('has 18 events for 19 records, in filing-date order', () => {
    expect(timeline).toHaveLength(18);
    expect(timeline.flatMap((e) => e.sources)).toHaveLength(19);
    const dates = timeline.map((e) => e.date!);
    expect(dates).toEqual([...dates].sort());
    expect(timeline[0]?.category).toBe('incorporation');
    expect(timeline.at(-1)?.sources[0]?.id).toBe('S1266');
  });

  it('traces every event to the exact source records', () => {
    const source = (JSON.parse(sourceText) as { filings: unknown[] }).filings;
    for (const s of timeline.flatMap((e) => e.sources)) expect(s.raw).toEqual(source[s.sourceIndex]);
  });

  it('merges the duplicate but keeps both written dates', () => {
    expect(event('S1081').originalDates).toEqual(['29/10/2019', '2019-10-29']);
  });

  it('keeps the loan repayment before the registration, flagged', () => {
    expect(timeline.indexOf(event('S1190'))).toBeLessThan(timeline.indexOf(event('S1102')));
    expect(event('S1190').date).toBe('2019-06-30');
    expect(event('S1190').flags.map((f) => f.code)).toContain('repayment-before-registration');
  });

  it('labels the original and revised accounts', () => {
    expect(event('S1166').title).toBe('Accounts for 2021-22 (original, later revised)');
    expect(event('S1171').title).toBe('Accounts for 2021-22 (revised)');
  });

  it('puts an unreadable date last instead of guessing', () => {
    const changed = buildBusinessStory(variant((d) => (record(d, 'S1001').filed = 'long ago'))).timeline;
    expect(changed.at(-1)).toMatchObject({ date: null, originalDates: ['long ago'] });
  });
});

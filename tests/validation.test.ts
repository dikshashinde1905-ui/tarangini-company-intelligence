import { describe, expect, it } from 'vitest';
import { buildStory } from '../src/processing/buildStory';
import type { AccountsFiling } from '../src/types/filings';
import { record, variant } from './helpers';

const codes = (text: string, id: string) =>
  buildStory(text)
    .issues.filter((i) => i.records.some((r) => r.id === id))
    .map((i) => i.code);

const accountsFor = (text: string, id: string) =>
  buildStory(text).filings.find((f) => f.id === id) as AccountsFiling;

describe('bad input (altered copies of the real data)', () => {
  it.each(['not json', '[]', '{"company":"x"}', 'null'])('does not crash on %s', (text) => {
    const story = buildStory(text);
    expect(story.filings).toEqual([]);
    expect(story.issues[0]?.code).toBe('invalid-file');
  });

  it('leaves a missing amount empty, not zero', () => {
    const text = variant((d) => delete record(d, 'S1042').revenue);
    expect(accountsFor(text, 'S1042').revenue.rupees).toBeNull();
    expect(codes(text, 'S1042')).toContain('missing-value');
  });

  it('does not convert an unknown unit', () => {
    const text = variant((d) => (record(d, 'S1042').unit = 'millions'));
    const filing = accountsFor(text, 'S1042');
    expect(filing.revenue).toMatchObject({ originalAmount: 96.4, originalUnit: 'millions', rupees: null });
    expect(codes(text, 'S1042')).toEqual(['invalid-value']);
  });

  it('rejects a number written as text', () => {
    const text = variant((d) => (record(d, 'S1042').profit = '4.1'));
    expect(accountsFor(text, 'S1042').profit.rupees).toBeNull();
    expect(codes(text, 'S1042')).toContain('invalid-value');
  });

  it('flags an unreadable date and a bad financial year', () => {
    const text = variant((d) => Object.assign(record(d, 'S1042'), { filed: 'soon', financial_year: '2017-19' }));
    expect(codes(text, 'S1042').filter((c) => c === 'invalid-value')).toHaveLength(2);
  });

  it('keeps records that are unknown or not objects', () => {
    const story = buildStory(
      variant((d) => {
        record(d, 'S1077').form = 'Something new';
        d.filings.push(null as never);
      }),
    );
    expect(story.filings).toHaveLength(20);
    expect(story.issues.map((i) => i.code)).toEqual(expect.arrayContaining(['unknown-form', 'invalid-record']));
  });
});

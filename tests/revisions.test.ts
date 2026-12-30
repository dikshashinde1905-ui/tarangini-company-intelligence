import { describe, expect, it } from 'vitest';
import { buildStory } from '../src/processing/buildStory';
import { record, sourceText, variant } from './helpers';

const year2021 = (text: string) =>
  buildStory(text).financialYears.find((y) => y.financialYear.label === '2021-22')!;

describe('revised filings', () => {
  it('prefers S1171 and keeps S1166', () => {
    const year = year2021(sourceText);
    expect(year.status).toBe('revised');
    expect(year.preferred?.id).toBe('S1171');
    expect(year.others.map((f) => f.id)).toEqual(['S1166']);
    expect(year.others[0]?.revenue.rupees).toBe(40_290_000);
  });

  it('says the link is inferred', () => {
    expect(year2021(sourceText).revisionInferred).toBe(true);
    const issue = buildStory(sourceText).issues.find((i) => i.code === 'revised-statement')!;
    expect(issue.explanation).toContain('inferred');
    expect(issue.records.map((r) => r.id)).toEqual(['S1171', 'S1166']);
  });

  it('does not depend on the order in the file', () => {
    expect(year2021(variant((d) => d.filings.reverse())).preferred?.id).toBe('S1171');
  });

  it('does not choose between two statements when neither says revised', () => {
    const year = year2021(variant((d) => delete record(d, 'S1171').note));
    expect(year.status).toBe('conflict');
    expect(year.preferred).toBeNull();
    expect(year.others).toHaveLength(2);
  });

  it('flags a note it does not understand', () => {
    const story = buildStory(variant((d) => (record(d, 'S1171').note = 'Not revised')));
    expect(story.issues.map((i) => i.code)).toContain('unrecognised-note');
  });
});

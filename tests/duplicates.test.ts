import { describe, expect, it } from 'vitest';
import { buildStory } from '../src/processing/buildStory';
import { record, sourceText, variant } from './helpers';

const story = buildStory(sourceText);

describe('duplicates', () => {
  it('finds the repeated ID and the repeated content', () => {
    expect(story.duplicateGroups.map((g) => [g.kind, g.filings.map((f) => f.id)])).toEqual([
      ['same-id', ['S1081', 'S1081']],
      ['same-content', ['S1081', 'S1081']],
    ]);
  });

  it('keeps both records and explains the two date formats', () => {
    expect(story.filings.filter((f) => f.id === 'S1081')).toHaveLength(2);
    const issue = story.issues.find((i) => i.code === 'duplicate-record')!;
    expect(issue.explanation).toContain('"29/10/2019" and "2019-10-29"');
  });

  it('does not call records identical when a value is unreadable', () => {
    const changed = buildStory(
      variant((d) => {
        const copy = { ...record(d, 'S1015'), shareholders: null };
        d.filings.push({ ...copy, id: 'A' }, { ...copy, id: 'B' });
      }),
    );
    expect(changed.duplicateGroups.flatMap((g) => g.filings.map((f) => f.id))).not.toContain('A');
  });

  it('counts the year once', () => {
    const year = story.financialYears.find((y) => y.financialYear.label === '2018-19')!;
    expect(year.status).toBe('single');
    expect(year.duplicates).toHaveLength(1);
    expect(year.others).toHaveLength(0);
  });

  it('spots a copy filed under a different ID', () => {
    const changed = buildStory(variant((d) => d.filings.push({ ...record(d, 'S1042'), id: 'COPY' })));
    const issue = changed.issues.find((i) => i.records.some((r) => r.id === 'COPY'));
    expect(issue?.code).toBe('duplicate-record');
  });

  it('reports a shared ID with different details and does not pick one', () => {
    const changed = buildStory(variant((d) => d.filings.push({ ...record(d, 'S1042'), revenue: 1 })));
    expect(changed.issues.find((i) => i.code === 'duplicate-id' && i.records[0]?.id === 'S1042')?.severity).toBe('error');
    expect(changed.financialYears.find((y) => y.financialYear.label === '2017-18')?.status).toBe('conflict');
  });

  it('does not treat two different director changes on one day as duplicates', () => {
    const ids = story.duplicateGroups.flatMap((g) => g.filings.map((f) => f.id));
    expect(ids).not.toContain('S1130');
  });
});

import { describe, expect, it } from 'vitest';
import { buildBusinessStory } from '../src/processing/buildBusinessStory';
import { loadBusinessStory, loadStory } from '../src/processing/loadStory';
import { record, sourceText, variant } from './helpers';

const story = buildBusinessStory(sourceText);
const statements = story.journey.flatMap((s) => s.statements);
const text = (key: string, from = story) =>
  from.journey.find((s) => s.key === key)?.statements.map((s) => s.text).join(' ') ?? '';
const allIndexes = new Set(story.filings.map((f) => f.sourceIndex));

describe('company journey', () => {
  it('has the six stages in order', () => {
    expect(story.journey.map((s) => s.key)).toEqual(['beginnings', 'capital', 'financials', 'management', 'borrowing', 'recent']);
  });

  it('ties every statement to real records', () => {
    for (const s of statements) {
      expect(s.sources.length).toBeGreaterThan(0);
      for (const ref of s.sources) expect(allIndexes.has(ref.sourceIndex)).toBe(true);
    }
  });

  it('states the facts from the filings', () => {
    expect(text('beginnings')).toContain('11 July 2016');
    expect(text('beginnings')).toContain('Meera Joshi and Arvind Rao');
    expect(text('capital')).toContain('15,000 shares, raising ₹45,00,000');
    expect(text('capital')).toContain('2 for 2016-17, 2 for 2017-18 and 5 for 2022-23');
    expect(text('recent')).toContain('₹11,24,60,000');
    expect(text('recent')).toContain('9.1%');
  });

  it('marks connections the filings do not state as inferred', () => {
    const inferred = statements.filter((s) => s.basis === 'inferred').map((s) => s.text);
    expect(inferred).toHaveLength(2);
    expect(inferred[0]).toContain('Revised');
    expect(inferred[1]).toContain('Meera Joshi and Farah Khan');
  });

  it('follows the data when it changes', () => {
    const changed = buildBusinessStory(variant((d) => (record(d, 'S1131').name = 'Test Person')));
    expect(text('management', changed)).toContain('Test Person');
    expect(text('management', changed)).not.toContain('Farah Khan');
  });
});

describe('insights', () => {
  const insight = (kind: string) => story.insights.find((i) => i.kind === kind)!;

  it('produces one of each kind that the data supports', () => {
    const kinds = story.insights.map((i) => i.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
    expect(kinds).toEqual(['trend', 'losses', 'revenue-swings', 'management', 'capital', 'borrowing', 'gaps', 'open-points', 'record-handling']);
  });

  it('gives every insight a filing ID', () => {
    for (const i of story.insights) {
      expect(i.sources.length).toBeGreaterThan(0);
      expect(i.sources.every((s) => s.id !== null)).toBe(true);
    }
  });

  it('counts only true one-year changes in the trend', () => {
    expect(insight('trend').text).toContain('6 one-year comparisons, revenue rose 4 times and fell 2 times');
  });

  it('words large rises as a multiple and falls as a percentage', () => {
    expect(insight('revenue-swings').text).toContain('126.2 times the earlier figure');
    expect(insight('revenue-swings').text).toContain('-98.6%');
  });

  it('names the loss years and their filings', () => {
    expect(insight('losses').sources.map((s) => s.id)).toEqual(['S1014', 'S1129']);
  });

  it('does not repeat a warning in two insights', () => {
    const covered = story.insights.flatMap((i) => i.covers);
    expect(new Set(covered).size).toBe(covered.length);
  });

  it('covers every Phase 1 issue', () => {
    const covered = new Set(story.insights.flatMap((i) => i.covers));
    // The matching duplicate ID is explained by the duplicate-record issue.
    for (const issue of story.issues) if (issue.code !== 'duplicate-id') expect(covered).toContain(issue.code);
  });

  it('drops the loan warning when the dates are consistent', () => {
    const fixed = buildBusinessStory(variant((d) => (record(d, 'S1190').filed = '2021-06-30')));
    expect(fixed.insights.find((i) => i.kind === 'borrowing')?.severity).toBe('info');
  });
});

describe('loading', () => {
  it('extends loadStory without changing it', () => {
    expect(loadBusinessStory()).toMatchObject(loadStory());
    expect(loadStory()).not.toHaveProperty('timeline');
  });

  it('returns empty results for an unusable file', () => {
    expect(buildBusinessStory('not json')).toMatchObject({ financialSummary: [], timeline: [], journey: [], insights: [] });
  });
});

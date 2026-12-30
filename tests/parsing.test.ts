import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildStory } from '../src/processing/buildStory';
import { loadStory } from '../src/processing/loadStory';
import { SOURCE_PATH, sourceText } from './helpers';

const ORIGINAL_SHA256 = 'ba2e47f2f4185975d3f34483f1397baf8e0a6db06c57d84d1baddd862dadff1c';
const hash = () => createHash('sha256').update(readFileSync(SOURCE_PATH)).digest('hex');

describe('parsing the provided file', () => {
  const story = buildStory(sourceText);

  it('keeps the source file byte for byte', () => {
    loadStory();
    expect(hash()).toBe(ORIGINAL_SHA256);
  });

  it('loads through the app loader', () => {
    expect(loadStory()).toEqual(story);
  });

  it('keeps all 19 records and 18 distinct IDs', () => {
    expect(story.company).toBe('Tarangini Packaging Private Limited');
    expect(story.sourceNote).toBe('This company and every figure are made up.');
    expect(story.filings).toHaveLength(19);
    expect(new Set(story.filings.map((f) => f.id)).size).toBe(18);
  });

  it('keeps each raw record exactly and read-only', () => {
    const original = (JSON.parse(sourceText) as { filings: unknown[] }).filings;
    expect(story.filings.map((f) => f.raw)).toEqual(original);
    expect(story.filings.every((f) => Object.isFrozen(f.raw))).toBe(true);
  });

  it('recognises every filing type', () => {
    const counts: Record<string, number> = {};
    for (const f of story.filings) counts[f.form] = (counts[f.form] ?? 0) + 1;
    expect(counts).toEqual({
      Incorporation: 1,
      Accounts: 10,
      'Annual return': 3,
      'Share allotment': 1,
      'Loan registered': 1,
      'Director left': 1,
      'Director joined': 1,
      'Loan repaid': 1,
    });
  });

  it('finds no missing or invalid values', () => {
    const bad = story.issues.filter((i) =>
      ['invalid-file', 'invalid-record', 'missing-value', 'invalid-value', 'unknown-form'].includes(i.code),
    );
    expect(bad).toEqual([]);
  });

  it('explains every issue in words', () => {
    for (const issue of story.issues) {
      expect(issue.title).not.toBe('');
      expect(issue.explanation.length).toBeGreaterThan(20);
    }
  });
});

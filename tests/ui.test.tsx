// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { buildBusinessStory } from '../src/processing/buildBusinessStory';
import { App, PAGES } from '../src/ui/App';
import { compactINR } from '../src/ui/format';
import { directorTenures, isRevenueOutlier, loanRecords } from '../src/ui/selectors';
import { record, sourceText, variant } from './helpers';

const story = buildBusinessStory(sourceText);
const open = (hash: string, data = story) => {
  window.location.hash = hash;
  return render(<App story={data} />);
};
const page = () => document.querySelector('main')!.textContent!;

// jsdom has no scrolling.
window.scrollTo = () => {};

afterEach(() => {
  cleanup();
  window.location.hash = '';
});

describe('view helpers', () => {
  it('formats short Indian amounts', () => {
    expect([891_000, 112_460_000, -310_000, 77_000].map(compactINR)).toEqual(['₹8.91 L', '₹11.25 Cr', '−₹3.1 L', '₹77,000']);
  });

  it('separates current and former directors', () => {
    expect(directorTenures(story).map((t) => [t.name, t.current, t.start])).toEqual([
      ['Meera Joshi', true, 'initial'],
      ['Arvind Rao', false, 'initial'],
      ['Farah Khan', true, 'appointed'],
    ]);
  });

  it('records a departure even if the person was never listed', () => {
    const changed = buildBusinessStory(variant((d) => (record(d, 'S1130').name = 'Unlisted Person')));
    expect(directorTenures(changed).find((t) => t.name === 'Unlisted Person')).toMatchObject({ start: 'unrecorded', current: false });
  });

  it('picks only 2023-24 as an out-of-line revenue figure', () => {
    const rows = story.financialSummary;
    expect(rows.filter((r) => isRevenueOutlier(rows, r)).map((r) => r.financialYear.label)).toEqual(['2023-24']);
  });

  it('measures the loan date gap', () => {
    expect(loanRecords(story).sequences.map((s) => s.days)).toEqual([204]);
  });
});

describe('every section', () => {
  it.each(Object.keys(PAGES))('renders %s with no broken values', (name) => {
    open(`#/${name}`);
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(page()).not.toMatch(/undefined|NaN|\[object/);
  });

  it('switches section from the navigation', async () => {
    open('#/overview');
    await userEvent.click(screen.getByRole('link', { name: 'Directors' }));
    await act(() => new Promise((r) => setTimeout(r, 20)));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Directors');
  });

  it('shows a clear message for an unusable file', () => {
    open('#/financials', buildBusinessStory('not json'));
    expect(screen.getByRole('alert').textContent).toContain('not valid JSON');
  });
});

describe('overview', () => {
  it('shows the headline facts from the data', () => {
    open('#/overview');
    for (const text of ['11 July 2016', '18 distinct filing IDs', 'Meera Joshi and Farah Khan', '₹11.25 Cr', '₹1.02 Cr', '2023-24 revenue looks out of line', 'Inferred']) {
      expect(page()).toContain(text);
    }
  });

  it('hides no warning', () => {
    open('#/overview');
    for (const issue of story.issues.filter((i) => i.severity !== 'info')) expect(page()).toContain(issue.explanation);
  });
});

describe('financial performance', () => {
  const choose = (year: string) =>
    userEvent.selectOptions(screen.getByLabelText('Financial year'), year);
  const detail = () => document.querySelector('.year-detail')!.textContent!;

  it('starts on the latest year', () => {
    open('#/financials');
    expect(detail()).toContain('₹11,24,60,000');
    expect(detail()).toContain('1124.6 lakhs');
  });

  it('warns about 2023-24', async () => {
    open('#/financials');
    await choose('2023');
    expect(detail()).toContain('Unusual revenue figure');
    expect(detail()).toContain('₹8,91,000');
    expect(screen.getByText('Unusual figure: check the accounts')).toBeTruthy();
  });

  it('uses the revised 2021-22 filing and shows the original', async () => {
    open('#/financials');
    await choose('2021');
    expect(detail()).toContain('₹4,12,90,000');
    expect(detail()).toContain('Not used: S1166 reported revenue of ₹4,02,90,000');
  });

  it('shows the missing year without figures', async () => {
    open('#/financials');
    await choose('2020');
    expect(detail()).toContain('No accounts in file');
    expect(detail()).not.toContain('₹');
  });

  it('selects a year from a chart bar', async () => {
    open('#/financials');
    await userEvent.click(screen.getAllByRole('button', { name: /^2016-17/ })[0]!);
    expect(detail()).toContain('1840000 rupees');
  });
});

describe('timeline, loans and filings', () => {
  it('lists 18 events in order and can filter them', async () => {
    open('#/timeline');
    const items = () => document.querySelectorAll('.timeline > li');
    expect(items()).toHaveLength(18);
    expect(items()[0]!.textContent).toContain('S1001');
    await userEvent.click(screen.getByRole('button', { name: 'Loans' }));
    expect([...items()].map((li) => li.querySelector('h3')!.textContent)).toEqual(['Loan repayment filed', 'Loan registered']);
  });

  it('makes the loan sequence obvious', () => {
    open('#/loans');
    const steps = within(screen.getByRole('list', { name: 'Order of the two filings' })).getAllByRole('listitem');
    expect(steps.map((s) => s.textContent)).toEqual([
      expect.stringContaining('30 June 2019'),
      '204 days later',
      expect.stringContaining('20 January 2020'),
    ]);
  });

  it('lists all 19 records and every check', () => {
    open('#/filings');
    expect(document.querySelectorAll('.records > li')).toHaveLength(19);
    for (const issue of story.issues) expect(page()).toContain(issue.explanation);
  });

  it('opens the record named in a source link', () => {
    open('#/filings/6');
    const button = document.querySelector('#record-6 button')!;
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('#record-6 pre')!.textContent).toContain('29/10/2019');
  });

  it('tells apart two links with the same ID', () => {
    open('#/filings');
    expect(screen.getAllByRole('link', { name: 'S1081 (record 7)' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: 'S1081 (record 8)' }).length).toBeGreaterThan(0);
  });

  it('filters records and offers the original file', async () => {
    open('#/filings');
    await userEvent.selectOptions(screen.getByLabelText('Filing type'), 'Accounts');
    expect(document.querySelectorAll('.records > li')).toHaveLength(10);
    expect(screen.getByRole('link', { name: 'Download original JSON' }).getAttribute('download')).toBe('filings.json');
  });
});

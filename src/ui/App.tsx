import { useEffect, useState } from 'react';
import type { BusinessStory } from '../types/business';
import { Directors } from './views/Directors';
import { Filings } from './views/Filings';
import { Financials } from './views/Financials';
import { LoansCapital } from './views/LoansCapital';
import { Overview } from './views/Overview';
import { Timeline } from './views/Timeline';

export const PAGES = {
  overview: 'Overview',
  financials: 'Financial performance',
  timeline: 'Timeline',
  directors: 'Directors',
  loans: 'Loans and capital',
  filings: 'Filings and data quality',
} as const;

type Page = keyof typeof PAGES;

/** "#/filings/6" -> page "filings", record 6. */
function readHash(): { page: Page; record: number | null } {
  const [, name = '', record] = window.location.hash.split('/');
  const page = Object.hasOwn(PAGES, name) ? (name as Page) : 'overview';
  return { page, record: record && /^\d+$/.test(record) ? Number(record) : null };
}

export function App({ story }: { story: BusinessStory }) {
  const [route, setRoute] = useState(readHash);

  useEffect(() => {
    const change = () => {
      setRoute(readHash());
      window.scrollTo?.(0, 0);
    };
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);

  const company = story.company ?? 'Company name not on file';
  useEffect(() => {
    document.title = `${PAGES[route.page]} | ${company}`;
  }, [route.page, company]);

  const concerns = story.issues.filter((i) => i.severity !== 'info').length;
  const unusable = story.issues.find((i) => i.code === 'invalid-file');

  return (
    <div className="shell">
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById('main')?.focus(); }}>
        Skip to content
      </a>
      <header className="side">
        <p className="brand">{company}</p>
        <nav aria-label="Sections">
          {(Object.keys(PAGES) as Page[]).map((page) => (
            <a key={page} href={`#/${page}`} aria-current={route.page === page ? 'page' : undefined}>
              {PAGES[page]}
              {page === 'filings' && concerns > 0 && (
                <span className="badge">{concerns}<span className="sr-only"> warnings</span></span>
              )}
            </a>
          ))}
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <h1>{route.page === 'overview' ? company : PAGES[route.page]}</h1>
        {unusable ? (
          <p role="alert">{unusable.explanation}</p>
        ) : (
          <>
            {route.page === 'overview' && <Overview story={story} />}
            {route.page === 'financials' && <Financials story={story} />}
            {route.page === 'timeline' && <Timeline story={story} />}
            {route.page === 'directors' && <Directors story={story} />}
            {route.page === 'loans' && <LoansCapital story={story} />}
            {route.page === 'filings' && <Filings story={story} focus={route.record} />}
          </>
        )}
      </main>
    </div>
  );
}

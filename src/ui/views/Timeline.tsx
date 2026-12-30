import { useState } from 'react';
import type { BusinessStory, EventCategory } from '../../types/business';
import { Notice, Sources } from '../components/common';
import { dateOrUnknown } from '../format';

const CATEGORY: Record<EventCategory, string> = {
  incorporation: 'Incorporation',
  capital: 'Capital',
  borrowing: 'Loans',
  management: 'Directors',
  accounts: 'Accounts',
  'annual-return': 'Annual returns',
  other: 'Other',
};

export function Timeline({ story }: { story: BusinessStory }) {
  const [filter, setFilter] = useState<EventCategory | 'all'>('all');
  const present = [...new Set(story.timeline.map((e) => e.category))];
  const events = story.timeline.filter((e) => filter === 'all' || e.category === filter);

  return (
    <>
      <p className="section-note">
        In order of filing date. A filing date is not necessarily the day the event happened.
      </p>
      <div className="chips" role="group" aria-label="Show">
        {(['all', ...present] as const).map((c) => (
          <button key={c} type="button" aria-pressed={filter === c} onClick={() => setFilter(c)}>
            {c === 'all' ? 'Everything' : CATEGORY[c]}
          </button>
        ))}
      </div>
      <ol className="timeline">
        {events.map((event) => {
          const concerns = event.flags.filter((f) => f.severity !== 'info');
          return (
            <li key={event.sources[0]!.sourceIndex} className={concerns.length ? 'is-flagged' : undefined}>
              <time dateTime={event.date ?? undefined}>{dateOrUnknown(event.date)}</time>
              <div>
                <h3>{event.title}</h3>
                <p>{event.detail}</p>
                <Sources refs={event.sources.slice(0, 1)} />
                {event.sources.length > 1 && (
                  <span className="sub"> Filed {event.sources.length} times; dates written {event.originalDates.map(String).join(' and ')}.</span>
                )}
                {event.flags.map((flag, i) => (
                  <Notice key={i} severity={flag.severity}>{flag.explanation}</Notice>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}

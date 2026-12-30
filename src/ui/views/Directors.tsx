import type { BusinessStory } from '../../types/business';
import { Inferred, Section, Sources } from '../components/common';
import { dateOrUnknown } from '../format';
import { directorTenures, type Tenure } from '../selectors';

const START = { initial: 'Named at incorporation', appointed: 'Appointed', unrecorded: 'Start not on file' };

function People({ title, people }: { title: string; people: Tenure[] }) {
  return (
    <Section title={title}>
      {people.length === 0 && <p>None on the available records.</p>}
      <ul className="people">
        {people.map((t) => (
          <li key={`${t.name}-${t.startDate}-${t.endDate}`}>
            <h3>{t.name}</h3>
            <span className={`tag ${t.current ? 'tag-current' : ''}`}>{t.current ? 'Current' : 'Former'}</span>
            <p>
              {START[t.start]}{t.startSource && `, filed ${dateOrUnknown(t.startDate)}`} <Sources refs={[t.startSource]} />
            </p>
            {t.endSource && (
              <p>Left, filed {dateOrUnknown(t.endDate)} <Sources refs={[t.endSource]} /></p>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

export function Directors({ story }: { story: BusinessStory }) {
  const tenures = directorTenures(story);
  const initial = tenures.filter((t) => t.start === 'initial');
  const changes = story.timeline.filter((e) => e.category === 'management');
  return (
    <>
      <p className="section-note">
        <Inferred /> Who is current is worked out by applying the filed changes to the initial directors. The file may not include every change.
      </p>
      <People title="Current directors" people={tenures.filter((t) => t.current)} />
      <People title="Former directors" people={tenures.filter((t) => !t.current)} />
      <Section title="Initial directors">
        <ul className="plain">
          {initial.map((t) => (
            <li key={t.name}>{t.name} <Sources refs={[t.startSource]} /></li>
          ))}
          {initial.length === 0 && <li>No incorporation filing on record.</li>}
        </ul>
      </Section>
      <Section title="Appointments and departures">
        <ul className="plain">
          {changes.map((e) => (
            <li key={e.sources[0]!.sourceIndex}>
              {dateOrUnknown(e.date)}: {e.title.toLowerCase()}, {e.detail} <Sources refs={e.sources} />
            </li>
          ))}
          {changes.length === 0 && <li>No changes on file.</li>}
        </ul>
      </Section>
    </>
  );
}

import { ofForm } from '../../processing/distinctFilings';
import type { BusinessStory } from '../../types/business';
import { recordHref } from './common';

/** Which yearly filings are on file, year by year. */
export function Register({ story }: { story: BusinessStory }) {
  const forms = ['Accounts', 'Annual return'] as const;
  const years = story.financialSummary.map((r) => r.financialYear);
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable table">
      <table className="register">
        <caption className="sr-only">Yearly filings on record</caption>
        <thead>
          <tr>
            <th scope="col">Filing</th>
            {years.map((y) => (
              <th scope="col" key={y.startYear}>{y.label}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {forms.map((form) => (
            <tr key={form}>
              <th scope="row">{form === 'Accounts' ? 'Accounts' : 'Annual returns'}</th>
              {years.map((year) => {
                const found = ofForm(story.filings, form).filter(
                  (f) => f.financialYear?.startYear === year.startYear,
                );
                return (
                  <td key={year.startYear} className={found.length ? 'on-file' : 'absent'}>
                    {found.length ? (
                      found.map((f) => (
                        <a key={f.sourceIndex} href={recordHref(f)}>{f.id ?? 'No ID'}</a>
                      ))
                    ) : (
                      <span>Missing</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

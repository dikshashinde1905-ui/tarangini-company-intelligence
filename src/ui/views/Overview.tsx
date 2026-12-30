import type { BusinessStory } from '../../types/business';
import { ofForm } from '../../processing/distinctFilings';
import { joinList } from '../../utils/text';
import { Inferred, Notice, Section, Sources } from '../components/common';
import { Register } from '../components/Register';
import { asReported, compactINR, dateOrUnknown, rupeesOrUnknown } from '../format';
import { currentDirectors, isRevenueOutlier, latestReported } from '../selectors';

export function Overview({ story }: { story: BusinessStory }) {
  const incorporation = ofForm(story.filings, 'Incorporation')[0];
  const board = currentDirectors(story);
  const latest = latestReported(story);
  const ids = new Set(story.filings.map((f) => f.id)).size;
  const concerns = story.issues.filter((i) => i.severity !== 'info');
  const outliers = story.financialSummary.filter((r) => isRevenueOutlier(story.financialSummary, r));
  const count = (...codes: string[]) => story.issues.filter((i) => codes.includes(i.code)).length;
  const missingYears = story.financialSummary.filter((r) => r.status === 'missing');
  const repeats = story.duplicateGroups.filter((g) => g.kind === 'same-content');

  return (
    <>
      <dl className="facts">
        <div>
          <dt>Incorporation filed</dt>
          <dd>{incorporation ? dateOrUnknown(incorporation.filed.iso) : 'Not on file'}</dd>
          <dd className="sub"><Sources refs={[incorporation ?? null]} /></dd>
        </div>
        <div>
          <dt>Filing records</dt>
          <dd>{story.filings.length}</dd>
          <dd className="sub">{ids} distinct filing IDs</dd>
        </div>
        <div>
          <dt>Current directors <Inferred /></dt>
          <dd className="names">{joinList(board.names) || 'Cannot be determined'}</dd>
          <dd className="sub">Based on the filings available. <Sources refs={board.sources} /></dd>
        </div>
        <div>
          <dt>Latest revenue{latest ? `, ${latest.financialYear.label}` : ''}</dt>
          <dd title={rupeesOrUnknown(latest?.revenue ?? null)}>
            {latest?.revenue?.rupees != null ? compactINR(latest.revenue.rupees) : 'Not available'}
          </dd>
          <dd className="sub">
            {rupeesOrUnknown(latest?.revenue ?? null)}, filed as {asReported(latest?.revenue ?? null)}.{' '}
            <Sources refs={[latest?.source ?? null]} />
          </dd>
        </div>
        <div>
          <dt>Latest {latest?.result === 'loss' ? 'loss' : 'profit'}{latest ? `, ${latest.financialYear.label}` : ''}</dt>
          <dd>{latest?.profit?.rupees != null ? compactINR(Math.abs(latest.profit.rupees)) : 'Not available'}</dd>
          <dd className="sub">
            {rupeesOrUnknown(latest?.profit ?? null)}, filed as {asReported(latest?.profit ?? null)}.{' '}
            <Sources refs={[latest?.source ?? null]} />
          </dd>
        </div>
      </dl>

      <Section title="Check before relying on these figures">
        {outliers.map((row) => (
          <Notice key={row.financialYear.label} severity="warning" title={`${row.financialYear.label} revenue looks out of line`}>
            {rupeesOrUnknown(row.revenue)} (filed as {asReported(row.revenue)}) is far below the years on both sides.
            It is shown as filed. <Sources refs={[row.source]} />
          </Notice>
        ))}
        {concerns.map((issue, i) => (
          <Notice key={i} severity={issue.severity} title={issue.title}>
            {issue.explanation} <Sources refs={issue.records} />
          </Notice>
        ))}
        {concerns.length === 0 && <p>No warnings were raised by the checks.</p>}
      </Section>

      <Section title="Data quality">
        <ul className="indicators">
          <li><strong>{concerns.length}</strong> warnings and errors</li>
          <li><strong>{story.issues.length - concerns.length}</strong> notes</li>
          <li><strong>{repeats.length}</strong> duplicated {repeats.length === 1 ? 'record' : 'records'}</li>
          <li><strong>{missingYears.length}</strong> {missingYears.length === 1 ? 'year' : 'years'} without accounts</li>
          <li><strong>{count('missing-value', 'invalid-value', 'invalid-record', 'unknown-form')}</strong> missing or unreadable values</li>
        </ul>
        <p><a href="#/filings">Review all filings and checks</a></p>
        <Register story={story} />
      </Section>

      <Section title="Key insights">
        <ul className="insights">
          {story.insights.map((insight) => (
            <li key={insight.kind} className={`insight-${insight.severity}`}>
              <details open={insight.kind === 'trend' || insight.kind === 'losses'}>
                <summary>{insight.title}</summary>
                <p>{insight.text}</p>
                <Sources refs={insight.sources} />
              </details>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Company story" note="Built only from the filings. Dates are the dates of filing.">
        {story.journey.map((stage) => (
          <div key={stage.key} className="stage">
            <h3>{stage.title}</h3>
            <div>
              {stage.statements.map((statement, i) => (
                <p key={i}>
                  {statement.basis === 'inferred' && <Inferred />}{' '}
                  {statement.basis === 'calculated' && <span className="tag">Calculated</span>}{' '}
                  {statement.text} <Sources refs={statement.sources} />
                </p>
              ))}
            </div>
          </div>
        ))}
      </Section>
      {story.sourceNote && <p className="source-note">Note in the source file: {story.sourceNote}</p>}
    </>
  );
}

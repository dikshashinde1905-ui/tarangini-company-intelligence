import { useEffect, useState } from 'react';
// `no-inline` ships the source file itself, so the download is byte for byte.
import filingsUrl from '../../data/filings.json?url&no-inline';
import type { BusinessStory } from '../../types/business';
import type { Filing } from '../../types/filings';
import { Notice, Section, Sources } from '../components/common';
import { Register } from '../components/Register';
import { asReported, dateOrUnknown, rupeesOrUnknown } from '../format';
import { recordTags } from '../selectors';

function fields(f: Filing): [string, string][] {
  const money = (label: string, m: Parameters<typeof asReported>[0]): [string, string] => [
    label,
    `${rupeesOrUnknown(m)} (filed as ${asReported(m)})`,
  ];
  const text = (v: string | number | null) => String(v ?? 'Not readable');
  const base: [string, string][] = [
    ['Filing type', f.form],
    ['Filing date', `${dateOrUnknown(f.filed.iso)} (written as ${String(f.filed.original)})`],
    ['Financial year', f.financialYear?.label ?? 'None'],
  ];
  switch (f.form) {
    case 'Incorporation':
      return [...base, ['Directors', f.directors.join(', ')], money('Capital', f.capital)];
    case 'Accounts':
      return [...base, money('Revenue', f.revenue), money('Profit or loss', f.profit), ['Note', f.note ?? 'None']];
    case 'Annual return':
      return [...base, ['Shareholders', text(f.shareholders)]];
    case 'Share allotment':
      return [...base, ['Shares', f.shares?.toLocaleString('en-IN') ?? 'Not readable'], money('Amount raised', f.raised)];
    case 'Loan registered':
    case 'Loan repaid':
      return [...base, ['Lender', text(f.lender)], money('Amount', f.amount)];
    case 'Director joined':
    case 'Director left':
      return [...base, ['Name', text(f.name)]];
    case 'Unknown':
      return base;
  }
}

export function Filings({ story, focus }: { story: BusinessStory; focus: number | null }) {
  const [open, setOpen] = useState<number | null>(focus);
  const [type, setType] = useState('all');
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  // Following a source link opens that record and brings it into view.
  useEffect(() => {
    if (focus === null) return;
    setOpen(focus);
    setType('all');
    setFlaggedOnly(false);
    requestAnimationFrame(() => document.getElementById(`record-${focus}`)?.scrollIntoView?.({ block: 'center' }));
  }, [focus]);

  const types = [...new Set(story.filings.map((f) => f.form))];
  const shown = story.filings.filter(
    (f) => (type === 'all' || f.form === type) && (!flaggedOnly || recordTags(story, f).length > 0),
  );

  return (
    <>
      <p>
        <a className="button" href={filingsUrl} download="filings.json">Download original JSON</a>
      </p>

      <Section title={`All checks (${story.issues.length})`}>
        {(['error', 'warning', 'info'] as const).flatMap((severity) =>
          story.issues
            .filter((i) => i.severity === severity)
            .map((issue, i) => (
              <Notice key={`${severity}-${i}`} severity={severity} title={issue.title}>
                {issue.explanation} <Sources refs={issue.records} />
              </Notice>
            )),
        )}
      </Section>

      <Section title="Coverage by year">
        <Register story={story} />
      </Section>

      <Section title={`Filing records (${story.filings.length})`} note="In the order they appear in the source file. Select one to see its details.">
        <div className="picker">
          <label htmlFor="type">Filing type</label>
          <select id="type" value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All types</option>
            {types.map((t) => <option key={t}>{t}</option>)}
          </select>
          <label className="check">
            <input type="checkbox" checked={flaggedOnly} onChange={(e) => setFlaggedOnly(e.target.checked)} /> Only records with a label
          </label>
        </div>
        <p className="sub" role="status">Showing {shown.length} of {story.filings.length}</p>
        <ul className="records">
          {shown.map((f) => {
            const expanded = open === f.sourceIndex;
            return (
              <li key={f.sourceIndex} id={`record-${f.sourceIndex}`}>
                <button type="button" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : f.sourceIndex)}>
                  <span className="record-id">{f.id ?? 'No ID'}</span>
                  <span>{f.form}{f.financialYear ? ` ${f.financialYear.label}` : ''}</span>
                  <span className="record-date">{dateOrUnknown(f.filed.iso)}</span>
                  <span className="record-tags">
                    {recordTags(story, f).map((t) => <span key={t.label} className={`tag tag-${t.tone}`}>{t.label}</span>)}
                  </span>
                </button>
                {expanded && (
                  <div className="record-body">
                    <dl>
                      {fields(f).map(([label, value]) => (
                        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
                      ))}
                    </dl>
                    {story.issues
                      .filter((i) => i.records.some((r) => r.sourceIndex === f.sourceIndex))
                      .map((i, n) => <Notice key={n} severity={i.severity} title={i.title}>{i.explanation}</Notice>)}
                    <p className="sub">Source record {f.sourceIndex + 1}, exactly as supplied:</p>
                    <pre>{JSON.stringify(f.raw, null, 2)}</pre>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Section>
    </>
  );
}

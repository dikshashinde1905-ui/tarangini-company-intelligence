import type { ReactNode } from 'react';
import type { RecordRef, Severity } from '../../types/issues';

export const recordHref = (ref: RecordRef) => `#/filings/${ref.sourceIndex}`;

/** Filing IDs that link to the source record. */
export function Sources({ refs }: { refs: (RecordRef | null)[] }) {
  const list = refs.filter((r): r is RecordRef => r !== null);
  if (list.length === 0) return null;
  // Two records can share an ID, so say which record each link opens.
  const repeated = (id: string | null) => list.filter((r) => r.id === id).length > 1;
  return (
    <span className="sources">
      <span className="sources-word">Source</span>
      {list.map((ref) => (
        <a key={ref.sourceIndex} href={recordHref(ref)} className="source">
          {ref.id ?? `record ${ref.sourceIndex + 1}`}
          {ref.id !== null && repeated(ref.id) && ` (record ${ref.sourceIndex + 1})`}
        </a>
      ))}
    </span>
  );
}

const SEVERITY_LABEL: Record<Severity, string> = { error: 'Error', warning: 'Warning', info: 'Note' };

export function Notice({
  severity,
  title,
  children,
}: {
  severity: Severity;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div className={`notice notice-${severity}`}>
      <span className="notice-mark" aria-hidden="true">
        {severity === 'info' ? 'i' : '!'}
      </span>
      <div>
        <strong>
          {SEVERITY_LABEL[severity]}
          {title ? `: ${title}` : ''}
        </strong>
        <div>{children}</div>
      </div>
    </div>
  );
}

export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="section">
      <h2>{title}</h2>
      {note && <p className="section-note">{note}</p>}
      {children}
    </section>
  );
}

export function Inferred() {
  return <span className="tag tag-inferred">Inferred</span>;
}

import type { BusinessStory } from '../../types/business';
import { formatINR } from '../../utils/money';
import { Notice, Section, Sources } from '../components/common';
import { dateOrUnknown, rupeesOrUnknown } from '../format';
import { capitalRecords, loanRecords } from '../selectors';

export function LoansCapital({ story }: { story: BusinessStory }) {
  const loans = loanRecords(story);
  const capital = capitalRecords(story);
  const problems = story.issues.filter((i) => i.code === 'repayment-without-registration');

  return (
    <>
      <Section title="Loans">
        {loans.sequences.map((s) => (
          <div key={s.repaid.sourceIndex} className="sequence">
            <Notice severity="warning" title="Repayment is dated before the loan was registered">
              {s.explanation}
            </Notice>
            <ol aria-label="Order of the two filings">
              <li>
                <strong>1. Repayment filed</strong>
                <span>{dateOrUnknown(s.repaid.filed.iso)}</span>
                <Sources refs={[{ id: s.repaid.id, sourceIndex: s.repaid.sourceIndex }]} />
              </li>
              <li className="sequence-gap">{s.days} days later</li>
              <li>
                <strong>2. Registration filed</strong>
                <span>{dateOrUnknown(s.registered.filed.iso)}</span>
                <Sources refs={[{ id: s.registered.id, sourceIndex: s.registered.sourceIndex }]} />
              </li>
            </ol>
          </div>
        ))}
        {problems.map((p, i) => (
          <Notice key={i} severity="warning" title={p.title}>{p.explanation}</Notice>
        ))}
        {loans.all.length === 0 ? (
          <p>No loan filings on record.</p>
        ) : (
          <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable table">
            <table className="data">
              <thead>
                <tr><th scope="col">Filing</th><th scope="col">Lender</th><th scope="col">Amount</th><th scope="col">Filed</th><th scope="col">Source</th></tr>
              </thead>
              <tbody>
                {loans.all.map((f) => (
                  <tr key={f.sourceIndex}>
                    <th scope="row">{f.form}</th>
                    <td>{f.lender ?? 'Not readable'}</td>
                    <td>{rupeesOrUnknown(f.amount)}</td>
                    <td>{dateOrUnknown(f.filed.iso)}</td>
                    <td><Sources refs={[{ id: f.id, sourceIndex: f.sourceIndex }]} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      <Section title="Share capital">
        <dl className="detail-grid">
          {capital.incorporation.map((f) => (
            <div key={f.sourceIndex}>
              <dt>Capital at incorporation</dt>
              <dd>{rupeesOrUnknown(f.capital)}</dd>
              <dd className="sub">Filed {dateOrUnknown(f.filed.iso)} <Sources refs={[{ id: f.id, sourceIndex: f.sourceIndex }]} /></dd>
            </div>
          ))}
          <div>
            <dt>Raised through share allotments</dt>
            <dd>{formatINR(capital.totalRaised)}</dd>
            <dd className="sub">
              Total of the allotments on file
              {capital.unreadableAllotments > 0 && `, excluding ${capital.unreadableAllotments} with an unreadable amount`}
            </dd>
          </div>
        </dl>
        <h3>Share allotments</h3>
        <ul className="plain">
          {capital.allotments.map((f) => (
            <li key={f.sourceIndex}>
              {dateOrUnknown(f.filed.iso)}: {f.shares?.toLocaleString('en-IN') ?? 'Unreadable number of'} shares, raising {rupeesOrUnknown(f.raised)}{' '}
              <Sources refs={[{ id: f.id, sourceIndex: f.sourceIndex }]} />
            </li>
          ))}
          {capital.allotments.length === 0 && <li>No share allotments on file.</li>}
        </ul>
        <h3>Shareholders reported in annual returns</h3>
        <ul className="plain">
          {capital.returns.map((f) => (
            <li key={f.sourceIndex}>
              {f.financialYear?.label ?? 'Unknown year'}: {f.shareholders ?? 'not readable'} shareholders{' '}
              <Sources refs={[{ id: f.id, sourceIndex: f.sourceIndex }]} />
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}

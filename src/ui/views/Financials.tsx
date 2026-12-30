import { useState } from 'react';
import type { BusinessStory, FinancialSummaryRow } from '../../types/business';
import { describeChange, formatPercent } from '../../utils/text';
import { formatINR } from '../../utils/money';
import { BarRows, type Bar } from '../components/BarRows';
import { Notice, Section, Sources } from '../components/common';
import { asReported, compactINR, rupeesOrUnknown } from '../format';
import { isRevenueOutlier, latestReported } from '../selectors';

const absentText = (row: FinancialSummaryRow) =>
  row.status === 'missing' ? 'No accounts in file' : row.status === 'conflict' ? 'Conflicting accounts' : 'Not readable';

function growthText(row: FinancialSummaryRow): string {
  if (row.yearOverYear) return describeChange(row.yearOverYear.change);
  if (row.acrossGap) {
    return `Not a one-year figure. ${describeChange(row.acrossGap.change)} since ${row.acrossGap.from.label}, skipping ${row.acrossGap.skippedYears.join(', ')}`;
  }
  return row.growthNote ?? 'Not available';
}

function YearDetail({ story, row }: { story: BusinessStory; row: FinancialSummaryRow }) {
  const originals = story.filings.filter((f) =>
    row.otherSources.some((r) => r.sourceIndex === f.sourceIndex),
  );
  return (
    <div className="year-detail">
      {isRevenueOutlier(story.financialSummary, row) && (
        <Notice severity="warning" title="Unusual revenue figure">
          Revenue for {row.financialYear.label} is far below the years before and after. Check the original accounts.
          The figure is shown exactly as filed.
        </Notice>
      )}
      {row.status !== 'reported' ? (
        <p>{absentText(row)} for {row.financialYear.label}. Nothing has been estimated. <Sources refs={row.otherSources} /></p>
      ) : (
        <>
          <dl className="detail-grid">
            <div><dt>Revenue</dt><dd>{rupeesOrUnknown(row.revenue)}</dd><dd className="sub">Filed as {asReported(row.revenue)}</dd></div>
            <div><dt>{row.result === 'loss' ? 'Loss' : 'Profit'}</dt><dd>{rupeesOrUnknown(row.profit)}</dd><dd className="sub">Filed as {asReported(row.profit)}</dd></div>
            <div><dt>Profit margin</dt><dd>{row.profitMargin === null ? 'Not available' : formatPercent(row.profitMargin)}</dd></div>
            <div><dt>Revenue growth</dt><dd className="small">{growthText(row)}</dd></div>
          </dl>
          <p>
            {row.revised && <span className="tag">Revised filing used</span>} <Sources refs={[row.source]} />
          </p>
          {originals.map((f) =>
            f.form === 'Accounts' ? (
              <p key={f.sourceIndex} className="sub">
                Not used: {f.id} reported revenue of {rupeesOrUnknown(f.revenue)} and profit of {rupeesOrUnknown(f.profit)}.{' '}
                <Sources refs={[{ id: f.id, sourceIndex: f.sourceIndex }]} />
              </p>
            ) : null,
          )}
          {row.flags.map((flag, i) => (
            <Notice key={i} severity={flag.severity}>{flag.explanation}</Notice>
          ))}
        </>
      )}
    </div>
  );
}

export function Financials({ story }: { story: BusinessStory }) {
  const rows = story.financialSummary;
  const [selected, setSelected] = useState(
    () => latestReported(story)?.financialYear.startYear ?? rows[0]?.financialYear.startYear ?? 0,
  );
  const row = rows.find((r) => r.financialYear.startYear === selected);
  if (!row) return <p>No financial statements could be read from the file.</p>;

  const bars = (
    value: (r: FinancialSummaryRow) => number | null,
    display: (n: number) => string,
    flag: (r: FinancialSummaryRow) => string | null = () => null,
  ): Bar[] =>
    rows.map((r) => {
      const v = value(r);
      return {
        key: r.financialYear.startYear,
        label: r.financialYear.label,
        value: v,
        display: v === null ? '' : display(v),
        missingText: absentText(r),
        flag: flag(r),
      };
    });

  const revenueFlag = (r: FinancialSummaryRow) =>
    isRevenueOutlier(rows, r)
      ? 'Unusual figure: check the accounts'
      : r.yearOverYear?.unusual
        ? 'Large change from the year before'
        : null;

  return (
    <>
      <div className="picker">
        <label htmlFor="year">Financial year</label>
        <select id="year" value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
          {rows.map((r) => (
            <option key={r.financialYear.startYear} value={r.financialYear.startYear}>
              {r.financialYear.label}{r.status === 'reported' ? '' : ` (${r.status})`}
            </option>
          ))}
        </select>
      </div>
      <div aria-live="polite">
        <YearDetail story={story} row={row} />
      </div>

      <Section title="Trends" note="Select a bar to see that year above. L means lakh, Cr means crore.">
        <BarRows title="Revenue" selected={selected} onSelect={setSelected}
          bars={bars((r) => r.revenue?.rupees ?? null, compactINR, revenueFlag)} />
        <div className="chart-pair">
          <BarRows title="Profit and loss (loss in red)" selected={selected} onSelect={setSelected}
            bars={bars((r) => r.profit?.rupees ?? null, compactINR)} />
          <BarRows title="Profit margin" selected={selected} onSelect={setSelected}
            bars={bars((r) => r.profitMargin, formatPercent)} />
        </div>
      </Section>

      <Section title="All years">
        <div className="scroll" tabIndex={0} role="region" aria-label="Scrollable table">
          <table className="data">
            <thead>
              <tr>
                <th scope="col">Year</th><th scope="col">Revenue</th><th scope="col">Profit or loss</th>
                <th scope="col">Margin</th><th scope="col">One-year growth</th><th scope="col">Source</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.financialYear.startYear} className={isRevenueOutlier(rows, r) ? 'is-flagged' : undefined}>
                  <th scope="row">{r.financialYear.label}</th>
                  {r.status !== 'reported' ? (
                    <td colSpan={5}>{absentText(r)}</td>
                  ) : (
                    <>
                      <td>{rupeesOrUnknown(r.revenue)}<span className="sub">{asReported(r.revenue)}</span></td>
                      <td>{r.profit?.rupees != null ? formatINR(r.profit.rupees) : 'Not available'}<span className="sub">{asReported(r.profit)}</span></td>
                      <td>{r.profitMargin === null ? '—' : formatPercent(r.profitMargin)}</td>
                      <td>
                        {r.yearOverYear ? describeChange(r.yearOverYear.change) : '—'}
                        {!r.yearOverYear && <span className="sub">{r.growthNote}</span>}
                      </td>
                      <td>
                        <Sources refs={[r.source]} />
                        {r.revised && <span className="sub">Revised filing</span>}
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}

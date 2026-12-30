/** Horizontal bars, one row per year. Handles negative values and missing years. */
export interface Bar {
  key: number;
  label: string;
  value: number | null;
  display: string;
  missingText: string;
  flag: string | null;
}

export function BarRows({
  title,
  bars,
  selected,
  onSelect,
}: {
  title: string;
  bars: Bar[];
  selected: number;
  onSelect: (key: number) => void;
}) {
  const values = bars.map((b) => b.value ?? 0);
  const low = Math.min(0, ...values);
  const span = Math.max(0, ...values) - low || 1;
  const zero = (-low / span) * 100;

  return (
    <figure className="chart">
      <figcaption>{title}</figcaption>
      <ul>
        {bars.map((bar) => {
          const width = bar.value === null ? 0 : (Math.abs(bar.value) / span) * 100;
          const left = bar.value !== null && bar.value < 0 ? zero - width : zero;
          return (
            <li key={bar.key}>
              <button
                type="button"
                className={`bar-row${bar.flag ? ' is-flagged' : ''}`}
                aria-pressed={selected === bar.key}
                onClick={() => onSelect(bar.key)}
              >
                <span className="bar-year">{bar.label}</span>
                <span className="bar-track">
                  {bar.value === null ? (
                    <span className="bar-missing">{bar.missingText}</span>
                  ) : (
                    <>
                      {low < 0 && <span className="bar-zero" style={{ left: `${zero}%` }} />}
                      <span
                        className={`bar${bar.value < 0 ? ' bar-negative' : ''}`}
                        style={{ left: `${left}%`, width: `${width}%` }}
                      />
                    </>
                  )}
                </span>
                <span className="bar-value">{bar.value === null ? '—' : bar.display}</span>
                {bar.flag && <span className="bar-flag">{bar.flag}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

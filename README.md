# Tarangini Company Story

A company intelligence dashboard that turns a set of company filings into a
readable, traceable story: financial performance, timeline, directors, loans,
share capital and data quality checks.

Built for the FileSure internship assignment. **The company and every figure in
the data are made up**, as stated in the source file.

**LIVE DEMO**: https://tarangini-company-intelligence-pied.vercel.app/ 

![Overview page](docs/overview.png)

## Features

- **Overview:** headline facts, warnings, data quality counts, yearly filing
  coverage, insights and a short company story.
- **Financial performance:** revenue, profit and loss, and margin charts, a year
  selector, and amounts in Indian format beside the reported units.
- **Timeline:** events in filing-date order, filterable by type.
- **Directors:** current and former directors, with sources.
- **Loans and capital:** loan filings, the out-of-order loan dates, share
  allotments and shareholder counts.
- **Filings and data quality:** every record and check, labels for duplicates and
  revisions, record details, and a download of the original JSON.

Every figure links back to its filing ID. Inferences are labelled, unusual data is
flagged, and nothing is filled in or corrected.

## Technology

React, TypeScript, Vite, plain CSS, Vitest and Testing Library. Charts are built
with HTML and CSS. The IBM Plex Sans font is bundled, so no external requests are made.

## Run locally

Needs Node.js 22.12 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
```

```bash
npm run typecheck
npm test
npm run build      # output in dist/
npm run preview    # serve the built site
```

The built site must be served over HTTP. Opening `dist/index.html` directly from
disk will not work.

## Architecture

```
src/data/filings.json   source data, never written to
src/types/              shared types
src/utils/              date, money and text helpers
src/validation/         reading records and cross-record checks
src/processing/         duplicates, revisions, summary, timeline, story, insights
src/ui/                 React screens; reads BusinessStory, changes nothing
tests/                  processing and UI tests
```

Data flows one way: JSON, validation, processing, `loadBusinessStory()`, screens.
`loadStory()` returns the data foundation alone. `loadBusinessStory()` adds
`financialSummary`, `timeline`, `journey` and `insights`.

## Data rules

- Dates: YYYY-MM-DD or DD/MM/YYYY (day first). The original text is kept.
- Money: whole rupees, with the original amount and unit kept.
- Unreadable values become `null` with an issue.
- Duplicate: same normalised content, whatever the ID.
- Revision: note is exactly "Revised" (any letter case), matched by financial year.
- Revenue: flagged if it grows to more than 3 times or falls more than 50%.
- Missing years: within the first to last financial year seen in the file.
- Unit: flagged if only one statement uses it (needs at least 3 statements).
- Margin: profit divided by revenue, only when revenue is above zero.
- One-year growth needs two consecutive years with usable figures.
- Each story statement is marked `filed`, `calculated` or `inferred`.

## Limitations

- Dates are filing dates. The data does not say when an event happened.
- The current directors are inferred from the changes on file.
- The revision link and the loan records cannot be confirmed from the data.
- The data is bundled at build time; there is no upload or server.

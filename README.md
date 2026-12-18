# Pulse — service overview

With Node.js 22.12 or newer, run `node server.mjs` and open http://127.0.0.1:5000. No dependencies or build step. Run `node metrics.test.mjs` for tests.

Start with the highlighted service. Search went from 0.84% errors on October 17–23 to 2.70% on October 24–30. Click Inspect service to isolate its daily trend, then check changes around October 21, when the increase began. The data cannot establish a cause.

## Dashboard controls

Presets end on the latest dataset date. Cards compare against the preceding equal-length period when both periods have complete data for the metric and the change is defined. Error rate changes use percentage points calculated before rounding.

Choose a daily metric and hover, tap or focus the chart and use arrow keys, Home or End. Select a column heading to sort the breakdown. Select the filtered service again to return to all services.

Restart the server after editing frontend files. It reads them once at startup.

## How it works

The server reads the October 2026 snapshot at startup. GET /api/usage returns cleaned daily records. The browser filters this small dataset locally. Dates are inclusive. Search narrows only the breakdown table, ordered by error rate. Click a service name to filter the entire page.

- Error rate is total errors divided by total requests. The alert shows the biggest rise of at least 0.5 percentage points across two complete adjacent seven-day windows ending on the selected end date. Short selections use two equal windows of up to seven days, dropping the earliest day if necessary. This threshold is a triage heuristic.
- Cost sums known charges in cents. The negative search charge on October 9 could be a credit or a mistake. Exclude it pending confirmation, retaining traffic.
- Peak daily p95 is the highest reported daily p95. A true period percentile would require a latency distribution. Missing auth-api and media-resize readings stay null.
- Assume one row per date, normalized service and region. Collapse the October 12 payments duplicate. Prefer the canonical lowercase payments record on October 19. The conflicting Payments-API row resembles the missing web-gateway reading, but assigning it would be speculative. Excluding it likely understates traffic and spend. Partial labels open Data Notes and flag incomplete figures.

## What I would change

Add a reconciliation report with source record IDs so an operator can resolve ambiguous records with the producer and rerun the summary without editing the raw file.


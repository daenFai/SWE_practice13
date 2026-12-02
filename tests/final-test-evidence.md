# Final Room Checker Test Evidence

Executed: 2026-10-07

## Issue reproduction

- Existing booking: `600–660`
- Requested interval: `660–720`
- Observed: **Available** (`AVAILABLE`)
- Result: PASS — touching endpoints are allowed.

## Automated acceptance checks

The automated suite used a fixed current time of `540` minutes (09:00).

| Acceptance criterion | Checks | Result |
| --- | --- | --- |
| AC1: valid future start | Current time, `00:00`, and `24:00` boundary starts rejected | PASS |
| AC2: maximum duration | Exactly 120 minutes accepted; 121 minutes rejected | PASS |
| AC3: blocked room | Blocked room rejected | PASS |
| AC4: interval overlap | `660–720` after `600–660` accepted; `630–690` rejected | PASS |
| AC5: no data changes | Room data snapshot unchanged after every check | PASS |

Automated result: **9/9 checks passed** (10/10 including the separate issue-reproduction check).

## AC6 responsive and feedback review

- Room selection, time inputs, timeline, and result panel are present in the single-page flow.
- Responsive layout classes are present for single-column mobile and two-column wider layouts.
- Available results use a clear green status panel; unavailable and validation results use a clear red status panel.
- The final production preview was generated successfully in `dist/`.

AC6 review: **PASS**.

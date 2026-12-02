# AGENTS.md

## Project
Smart Campus room availability checker. The app checks whether a requested time slot is free in a room. It does not create bookings.

## Scope
- Fictional sample data only, defined in `src/data/rooms.js`. The current build ships five fictional rooms, selected in `src/App.jsx`; do not add real rooms or real bookings.
- No backend, login, or database. Do not add persistence unless the user explicitly asks for it.
- No real credentials, API keys, or external deployments. Never commit secrets or `.env` values.

## Constraints
- Preserve AC1–AC6 and the existing UI.
- Availability checks are read-only. Never mutate room or booking fixtures.

## Engineering rules
- `src/utils/availability.js` is the single source of booking rules. `booking.js` delegates to it; do not duplicate rules.
- Prefer pure functions and minimal changes. Use at most 2 justified patterns.
- Keep the responsive layout and the Available/Unavailable feedback.

## Commands
- Tests: `node tests/availability-scenarios.mjs`, `node tests/final-evidence.mjs`, `node tests/delegation-consistency.mjs`.
- Build: `npm run build`.
- `tests/booking.test.js` needs `vitest`, which is not installed. Do not count it as passing.
- Do not run dev servers.

## Verification
- Before proposing acceptance, run every test command and the build, and report the actual output.
- Add focused regression tests for every rule change.
- Report changed files, rationale, and test evidence. Do not hand-write results into `tests/*.md`; those files are historical and currently disagree with the scripts.

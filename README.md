# Smart Campus Room Availability Checker

A read-only web application for checking whether a requested campus room time slot is available. Users can select from sample campus rooms, pick a start time and duration, inspect a 24-hour visual schedule, verify deterministic availability rules, and optionally view a validated natural-language explanation of the decision.

> **Note:** This application uses fictional sample data (`src/data/rooms.js`) and performs read-only availability checks. It does not create, modify, or persist bookings, and does not require a backend, database, or login.

---

## Features

- **Interactive Room Availability Checker (`src/App.jsx`)**:
  - Choose among five fictional campus rooms across campus buildings, including open and blocked rooms.
  - Select a start time (`HH:MM`) and preset duration (`30m`, `60m`, `90m`, `120m`) with live reactive evaluation.
  - Enforces deterministic availability rules (AC1–AC5): valid future start time, maximum 120-minute duration, blocked-room rejection, half-open interval overlap checks (`[start, end)` allowing back-to-back touching slots), and strict immutability of room fixtures.
- **24-Hour Schedule Timeline (`src/components/Timeline.jsx`)**:
  - Displays existing bookings, the candidate slot (highlighted green when available or red when unavailable), and a live current-time marker across `00:00 – 24:00`.
- **Room B-204 Contract Checker (`src/components/RoomB204Checker.jsx`)**:
  - Dedicated deterministic checker for Seminar Room B-204 using a fixed reference timestamp, stored bookings, and a scheduled maintenance window.
- **Optional AI Explanation Adapter (`src/services/explain.js`)**:
  - Mock-first explanation service with strict input/output schema validation (`src/utils/explainValidation.js`) that summarizes the deterministic result in 1–2 sentences without ever overriding `available`.

---

## Local Setup

### Prerequisites

- **Node.js** `>= 18` (tested on Node.js 22)
- **npm** `>= 9`

### Installation & Running

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the development server:**
   ```bash
   npm run dev
   ```
   The Vite dev server starts on `http://localhost:3000` (bound to `0.0.0.0:3000`).

3. **Build for production:**
   ```bash
   npm run build
   ```

4. **Preview the production build locally:**
   ```bash
   npm run preview
   ```

---

## Test Execution

### Vitest Unit & Contract Suite

Run the full Vitest test suite (`tests/roomB204.test.js`, `tests/booking.test.js`, `tests/explain.test.js`):

```bash
npm test
```

### Standalone Node.js Verification Scripts

Run the standalone verification scripts directly with Node.js:

```bash
node tests/availability-scenarios.mjs
node tests/final-evidence.mjs
node tests/delegation-consistency.mjs
```

---

## Project Architecture

```text
.
├── booking.js                        # Legacy boolean adapter (canBook) delegating to availability.js
├── index.html                        # HTML entry point
├── package.json                      # Dependencies and npm scripts (dev, build, test, preview)
├── postcss.config.js                 # PostCSS configuration
├── tailwind.config.js                # Tailwind CSS theme and content paths
├── vite.config.js                    # Vite configuration (React plugin + port 3000 server settings)
├── src/
│   ├── main.jsx                      # React DOM entry point
│   ├── index.css                     # Tailwind CSS directives and base styles
│   ├── App.jsx                       # Main Smart Campus Room Availability UI and state
│   ├── components/
│   │   ├── Timeline.jsx              # 24-hour visual timeline for bookings, candidate slot, and "now"
│   │   └── RoomB204Checker.jsx       # Dedicated Room B-204 contract checker UI
│   ├── data/
│   │   └── rooms.js                  # Immutable fictional sample rooms and bookings (minutes-of-day)
│   ├── services/
│   │   └── explain.js                # Mock-first explanation adapter with prompt variants & timeout guard
│   └── utils/
│       ├── availability.js           # Canonical booking rules (checkAvailability, fmt, parseTime)
│       ├── roomB204.js               # Deterministic Room B-204 contract (checkRoomB204, parseB204Start)
│       └── explainValidation.js      # Input/output validation and contradiction checks for explanations
└── tests/
    ├── availability-scenarios.mjs    # Scenario checks for AC1–AC5
    ├── delegation-consistency.mjs    # Verifies booking.js delegates consistently to availability.js
    ├── final-evidence.mjs            # End-to-end automated acceptance criteria checks
    ├── booking.test.js               # Vitest suite for core booking/availability rules
    ├── roomB204.test.js              # Vitest suite for Room B-204 contract rules
    └── explain.test.js               # Vitest suite for explanation prompt building & validation
```

### Key Architectural Principles

1. **Single Source of Truth (`src/utils/availability.js`)**: All core room availability rules (`checkAvailability`) live in one pure module. The legacy `canBook` helper in `booking.js` delegates directly to `checkAvailability` without duplicating logic.
2. **Pure, Read-Only Evaluation**: Availability checks never mutate `src/data/rooms.js` or `STORED_BOOKINGS` in `src/utils/roomB204.js`.
3. **Deterministic Core + Validated Adapter**: The UI decision badge (`Available` / `Unavailable`) is always driven by deterministic logic. The optional explanation panel (`explainAvailability`) validates inputs and outputs against `validateExplainInput` and `validateExplainOutput` so explanations cannot contradict the deterministic decision.

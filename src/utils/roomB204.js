// Room B-204 (Seminar Room) availability contract.
// Pure functions only (AC5): no mutation of stored bookings, no system clock —
// the reference "now" is a fixed constant injected below.
// All times are campus wall-clock times handled as UTC epoch ms for determinism.

export const REFERENCE_NOW = Date.parse('2026-11-25T09:00:00Z')

export const STORED_BOOKINGS = Object.freeze([
  Object.freeze({ start: Date.parse('2026-11-26T10:00:00Z'), end: Date.parse('2026-11-26T11:00:00Z') }),
  Object.freeze({ start: Date.parse('2026-11-26T14:00:00Z'), end: Date.parse('2026-11-26T15:30:00Z') }),
])

export const MAINTENANCE_WINDOW = Object.freeze({
  start: Date.parse('2026-11-27T08:00:00Z'),
  end: Date.parse('2026-11-27T12:00:00Z'),
})

const MIN_DURATION = 1
const MAX_DURATION = 120
const MS_PER_MINUTE = 60000

// Half-open intervals [start, end): they overlap iff a.start < b.end && b.start < a.end.
function intervalsOverlap(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd
}

/**
 * Convert a datetime-local input value ("YYYY-MM-DDTHH:mm") to epoch ms,
 * interpreted as UTC campus time. Returns NaN for invalid input.
 */
export function parseB204Start(value) {
  if (typeof value !== 'string') return NaN
  const normalized = value.length === 16 ? `${value}:00Z` : `${value}Z`
  const parsed = Date.parse(normalized)
  return Number.isNaN(parsed) ? NaN : parsed
}

function fmt(epochMs) {
  return new Date(epochMs).toISOString().slice(0, 16).replace('T', ' ') + ' (campus time)'
}

/**
 * Check Room B-204 availability per the contract.
 * Check order: AC1 & AC2 (input validation) -> AC4 (blocked) -> AC3 (overlap).
 *
 * @param {{
 *   requestedStart: number,     // epoch ms
 *   durationMinutes: number,    // whole minutes
 * }} request
 * @returns {{
 *   decision: 'AVAILABLE'|'NOT_AVAILABLE',
 *   code: string,
 *   reason: string,
 *   message: string,
 *   field?: 'requestedStart'|'durationMinutes',
 *   requestedEnd?: number,
 * }}
 */
export function checkRoomB204({ requestedStart, durationMinutes }) {
  // AC1: requestedStart must be strictly after the reference now.
  if (
    typeof requestedStart !== 'number' ||
    Number.isNaN(requestedStart) ||
    requestedStart <= REFERENCE_NOW
  ) {
    return {
      decision: 'NOT_AVAILABLE',
      code: 'START_NOT_IN_FUTURE',
      reason: `Requested start must be strictly after ${fmt(REFERENCE_NOW)}.`,
      message: 'Please pick a start time after Wed 25 Nov 2026, 09:00 campus time.',
      field: 'requestedStart',
    }
  }

  // AC2: duration must be a whole number of minutes between 1 and 120.
  if (
    typeof durationMinutes !== 'number' ||
    !Number.isInteger(durationMinutes) ||
    durationMinutes < MIN_DURATION ||
    durationMinutes > MAX_DURATION
  ) {
    return {
      decision: 'NOT_AVAILABLE',
      code: 'DURATION_OUT_OF_RANGE',
      reason: `Duration must be a whole number between ${MIN_DURATION} and ${MAX_DURATION} minutes.`,
      message: 'Enter a whole-number duration from 1 to 120 minutes.',
      field: 'durationMinutes',
    }
  }

  const requestedEnd = requestedStart + durationMinutes * MS_PER_MINUTE

  // AC4: overlap with the maintenance window blocks the room (checked before AC3).
  if (intervalsOverlap(requestedStart, requestedEnd, MAINTENANCE_WINDOW.start, MAINTENANCE_WINDOW.end)) {
    return {
      decision: 'NOT_AVAILABLE',
      code: 'ROOM_BLOCKED',
      reason: `Room is blocked for maintenance ${fmt(MAINTENANCE_WINDOW.start)}–${fmt(MAINTENANCE_WINDOW.end)}.`,
      message: 'Room B-204 is closed for maintenance during that time. Please choose another slot.',
      requestedEnd,
    }
  }

  // AC3: overlap with an existing booking. Back-to-back is allowed (half-open intervals).
  const conflicting = STORED_BOOKINGS.find((b) =>
    intervalsOverlap(requestedStart, requestedEnd, b.start, b.end),
  )
  if (conflicting) {
    return {
      decision: 'NOT_AVAILABLE',
      code: 'OVERLAPS_BOOKING',
      reason: `Overlaps an existing booking ${fmt(conflicting.start)}–${fmt(conflicting.end)}.`,
      message: 'Room B-204 already has a booking that overlaps your request. Try a different time.',
      requestedEnd,
    }
  }

  return {
    decision: 'AVAILABLE',
    code: 'AVAILABLE',
    reason: 'The requested slot does not overlap any booking or maintenance window.',
    message: 'Room B-204 is available for the requested time.',
    requestedEnd,
  }
}

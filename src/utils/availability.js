// Availability logic implementing AC1–AC4.
// All times are minutes-of-day (0–1440).

export const MAX_DURATION_MINUTES = 120

/**
 * @param {object} params
 * @param {number} params.start      candidate start minute-of-day
 * @param {number} params.end        candidate end minute-of-day
 * @param {number} params.now        current minute-of-day
 * @param {{blocked: boolean, bookings: {start:number,end:number}[]}} params.room
 * @returns {{available:boolean, reason:string, code:string}}
 */
export function checkAvailability({ start, end, now, room }) {
  // AC1: 0 < start < 1440 and start must be after the current time
  if (!Number.isFinite(start) || !(start > 0 && start < 1440)) {
    return {
      available: false,
      code: 'INVALID_START',
      reason: 'Start time must be between 00:01 and 23:59.',
    }
  }
  if (start <= now) {
    return {
      available: false,
      code: 'START_IN_PAST',
      reason: 'Start time must be later than the current time.',
    }
  }
  if (!Number.isFinite(end)) {
    return {
      available: false,
      code: 'INVALID_END',
      reason: 'End time must be a valid time.',
    }
  }

  const duration = end - start

  if (duration <= 0) {
    return {
      available: false,
      code: 'INVALID_DURATION',
      reason: 'End time must be after the start time.',
    }
  }

  if (end > 1440) {
    return {
      available: false,
      code: 'END_BEYOND_DAY',
      reason: 'End time must not exceed 24:00.',
    }
  }

  // AC2: reject bookings longer than 120 minutes
  if (duration > MAX_DURATION_MINUTES) {
    return {
      available: false,
      code: 'TOO_LONG',
      reason: 'Bookings cannot be longer than 120 minutes.',
    }
  }

  // AC3: reject when the selected room is blocked
  if (room?.blocked) {
    return {
      available: false,
      code: 'ROOM_BLOCKED',
      reason: 'This room is currently blocked and cannot be booked.',
    }
  }

  // AC4: reject overlapping intervals (touching endpoints allowed)
  const bookings = Array.isArray(room?.bookings) ? room.bookings : []
  const overlap = bookings.find((bk) => {
    // overlap when start < bk.end AND end > bk.start; touching (==) is allowed
    return start < bk.end && end > bk.start
  })

  if (overlap) {
    return {
      available: false,
      code: 'OVERLAP',
      reason: `Overlaps an existing booking (${fmt(overlap.start)}–${fmt(overlap.end)}${overlap.label ? ', ' + overlap.label : ''}).`,
    }
  }

  return {
    available: true,
    code: 'AVAILABLE',
    reason: 'This time slot is available for booking.',
  }
}

/** Convert minutes-of-day to HH:MM label. */
export function fmt(min) {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

/** Convert an HH:MM string to minutes-of-day. Returns NaN on bad input. */
export function parseTime(str) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(str?.trim() ?? '')
  if (!m) return NaN
  const h = Number(m[1])
  const min = Number(m[2])
  if (h > 23 || min > 59) return NaN
  return h * 60 + min
}

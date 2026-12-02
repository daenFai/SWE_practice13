import { describe, it, expect } from 'vitest'
import { checkRoomB204, REFERENCE_NOW, STORED_BOOKINGS, MAINTENANCE_WINDOW } from '../src/utils/roomB204.js'

const T = (iso) => Date.parse(iso)
const min = (n) => n * 60000

function check(startIso, durationMinutes) {
  return checkRoomB204({ requestedStart: T(startIso), durationMinutes })
}

describe('Room B-204 contract: input validation (AC1, AC2)', () => {
  it('AC1 start exactly at reference now is rejected (must be strictly after)', () => {
    expect(check('2026-11-25T09:00:00Z', 60).code).toBe('START_NOT_IN_FUTURE')
  })
  it('AC1 start before reference now is rejected', () => {
    expect(check('2026-11-25T08:59:00Z', 60).code).toBe('START_NOT_IN_FUTURE')
  })
  it('AC1 start one minute after now passes validation', () => {
    expect(check('2026-11-25T09:01:00Z', 60).code).toBe('AVAILABLE')
  })
  it('AC1 invalid start (NaN) is rejected, not thrown', () => {
    expect(checkRoomB204({ requestedStart: NaN, durationMinutes: 60 }).code).toBe('START_NOT_IN_FUTURE')
  })
  it('AC2 duration 0 is rejected', () => {
    expect(check('2026-11-25T10:00:00Z', 0).code).toBe('DURATION_OUT_OF_RANGE')
  })
  it('AC2 duration 121 is rejected', () => {
    expect(check('2026-11-25T10:00:00Z', 121).code).toBe('DURATION_OUT_OF_RANGE')
  })
  it('AC2 non-integer duration is rejected', () => {
    expect(check('2026-11-25T10:00:00Z', 30.5).code).toBe('DURATION_OUT_OF_RANGE')
  })
  it('AC2 durations 1 and 120 pass validation', () => {
    expect(check('2026-11-25T10:00:00Z', 1).code).toBe('AVAILABLE')
    expect(check('2026-11-25T09:30:00Z', 120).code).toBe('AVAILABLE')
  })
})

describe('Room B-204 contract: blocked window (AC4, checked before AC3)', () => {
  it('AC4 slot inside maintenance window is ROOM_BLOCKED', () => {
    expect(check('2026-11-27T09:00:00Z', 60).code).toBe('ROOM_BLOCKED')
  })
  it('AC4 slot touching maintenance start (back-to-back) is AVAILABLE (half-open)', () => {
    expect(check('2026-11-27T12:00:00Z', 60).code).toBe('AVAILABLE')
  })
  it('AC4 slot ending exactly at maintenance start is AVAILABLE (back-to-back)', () => {
    expect(check('2026-11-27T07:00:00Z', 60).code).toBe('AVAILABLE')
  })
  it('check order: a slot overlapping BOTH maintenance and a booking reports ROOM_BLOCKED first', () => {
    // 10:00–11:00 overlaps booking 1; maintenance 08:00–12:00 also covers it.
    const result = check('2026-11-27T10:00:00Z', 60)
    expect(result.code).toBe('ROOM_BLOCKED')
    expect(result.code).not.toBe('OVERLAPS_BOOKING')
  })
})

describe('Room B-204 contract: overlap (AC3, half-open intervals)', () => {
  it('AC3 slot fully inside booking 1 (10:00–11:00) is NOT_AVAILABLE/OVERLAPS_BOOKING', () => {
    const r = check('2026-11-26T10:15:00Z', 30)
    expect(r.decision).toBe('NOT_AVAILABLE')
    expect(r.code).toBe('OVERLAPS_BOOKING')
  })
  it('AC3 partial overlap at the start edge is rejected', () => {
    expect(check('2026-11-26T09:30:00Z', 45).code).toBe('OVERLAPS_BOOKING')
  })
  it('AC3 partial overlap at the end edge is rejected', () => {
    expect(check('2026-11-26T10:45:00Z', 30).code).toBe('OVERLAPS_BOOKING')
  })
  it('AC3 back-to-back after booking 1 is AVAILABLE (half-open)', () => {
    expect(check('2026-11-26T11:00:00Z', 60).code).toBe('AVAILABLE')
  })
  it('AC3 back-to-back before booking 1 is AVAILABLE', () => {
    expect(check('2026-11-26T09:00:00Z', 60).code).toBe('AVAILABLE')
  })
  it('AC3 gap between the two bookings is AVAILABLE (within max duration)', () => {
    // Gap is 11:00–14:00 (180 min), but max duration is 120, so use 120.
    expect(check('2026-11-26T11:00:00Z', 120).code).toBe('AVAILABLE')
  })
  it('AC3 slot overlapping booking 2 (14:00–15:30) is rejected', () => {
    expect(check('2026-11-26T15:00:00Z', 60).code).toBe('OVERLAPS_BOOKING')
  })
  it('AC3 back-to-back after booking 2 (15:30) is AVAILABLE', () => {
    expect(check('2026-11-26T15:30:00Z', 30).code).toBe('AVAILABLE')
  })
})

describe('Room B-204 contract: purity and shape (AC5)', () => {
  it('AC5 stored bookings and maintenance window are not mutated', () => {
    const before = JSON.stringify({ STORED_BOOKINGS, MAINTENANCE_WINDOW })
    check('2026-11-26T10:15:00Z', 30)
    check('2026-11-25T10:00:00Z', 60)
    expect(JSON.stringify({ STORED_BOOKINGS, MAINTENANCE_WINDOW })).toBe(before)
  })
  it('result includes decision, code, reason, message, and field for validation errors', () => {
    const r = check('2026-11-25T09:00:00Z', 0)
    expect(r).toHaveProperty('decision')
    expect(r).toHaveProperty('code')
    expect(r).toHaveProperty('reason')
    expect(r).toHaveProperty('message')
    expect(r).toHaveProperty('field')
    expect(r.decision).toBe('NOT_AVAILABLE')
  })
  it('available result includes requestedEnd', () => {
    const r = check('2026-11-25T10:00:00Z', 90)
    expect(r.requestedEnd).toBe(T('2026-11-25T10:00:00Z') + min(90))
  })
})

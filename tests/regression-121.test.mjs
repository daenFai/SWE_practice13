import assert from 'node:assert/strict'
import { checkAvailability } from '../src/utils/availability.js'
import { canBook } from '../booking.js'
import { rooms } from '../src/data/rooms.js'

const room = { id: 'test-room', blocked: false, bookings: [] }
const now = 600

// 1. Valid upper bound: exactly 120 minutes
const valid120 = checkAvailability({ start: 720, end: 840, now, room })
assert.equal(valid120.available, true)
assert.equal(valid120.code, 'AVAILABLE')
assert.equal(canBook({ start: 720, end: 840, now, room }), true)

// 2. Regression case: 121 minutes rejected with clear reason
const invalid121 = checkAvailability({ start: 720, end: 841, now, room })
assert.equal(invalid121.available, false)
assert.equal(invalid121.code, 'TOO_LONG')
assert.equal(invalid121.reason, 'Bookings cannot be longer than 120 minutes.')
assert.equal(canBook({ start: 720, end: 841, now, room }), false)

// 3. Ensure sample rooms data remains frozen/unmodified
assert.equal(Object.isFrozen(rooms), true)

console.log('regression-121.test.mjs: ALL PASS')
